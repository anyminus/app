import SwiftUI
import UniformTypeIdentifiers
import AuthenticationServices
import CryptoKit
import Security
import UIKit
import PhotosUI
import ImageIO

@MainActor final class Library: ObservableObject {
    @Published private(set) var data = LibraryData()
    @Published var error: String?
    private var file: URL? {
        guard let directory = try? FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true) else { return nil }
        return directory.appendingPathComponent("AnyMinusLibrary.json")
    }
    init() { if let file, let bytes = try? Data(contentsOf: file), let value = try? JSONDecoder().decode(LibraryData.self, from: bytes) { data = value } }
    func contains(_ track: Track) -> Bool { data.favorites.contains { $0.id == track.id } }
    func toggle(_ track: Track) { guard track.valid else { return }; if contains(track) { data.favorites.removeAll { $0.id == track.id } } else { data.favorites.append(track) }; save() }
    func create(_ name: String) { let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines); guard !trimmed.isEmpty, trimmed.count <= 100 else { return }; data.playlists.append(Playlist(name: trimmed)); save() }
    func delete(_ id: UUID) { data.deletePlaylist(id); save() }
    func toggleFavoritePlaylist(_ id: UUID) { data.toggleFavoritePlaylist(id); save() }
    func add(_ track: Track, to id: UUID) { guard track.valid, let i = data.playlists.firstIndex(where: { $0.id == id }), !data.playlists[i].tracks.contains(where: { $0.id == track.id }) else { return }; data.playlists[i].tracks.append(track); save() }
    func remove(_ track: Track, from id: UUID) { guard let i = data.playlists.firstIndex(where: { $0.id == id }) else { return }; data.playlists[i].tracks.removeAll { $0.id == track.id }; save() }
    func record(_ event: NativePerformance) { data.record(event); save() }
    func clear() { data = LibraryData(); save() }
    private func save() { do { guard let file else { throw AppError.configuration }; try JSONEncoder().encode(data).write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication]); error = nil } catch { self.error = "Не удалось сохранить медиатеку." } }
}

private final class LoginCompletion: @unchecked Sendable {
    private let lock = NSLock()
    private var continuation: CheckedContinuation<URL, Error>?
    init(_ continuation: CheckedContinuation<URL, Error>) { self.continuation = continuation }
    func finish(_ result: Result<URL, Error>) {
        lock.lock(); let target = continuation; continuation = nil; lock.unlock()
        target?.resume(with: result)
    }
}

// Keychain is device-local and available only while unlocked. Access bearer is never persisted.
private enum NativeDeviceKeychain {
    static let query: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "com.anyminus.app.native-session", kSecAttrAccount as String: "telegram-device-v1"]
    static func load() throws -> NativeDeviceRecord? {
        var request = query; request[kSecReturnData as String] = true; request[kSecMatchLimit as String] = kSecMatchLimitOne
        var result: CFTypeRef?; let status = SecItemCopyMatching(request as CFDictionary, &result)
        if status == errSecItemNotFound { return nil }
        guard status == errSecSuccess, let bytes = result as? Data, bytes.count <= 16_384 else { throw AppError.configuration }
        return try JSONDecoder().decode(NativeDeviceRecord.self, from: bytes)
    }
    static func save(_ value: NativeDeviceRecord) throws {
        let bytes = try JSONEncoder().encode(value); guard bytes.count <= 16_384 else { throw AppError.tooLarge }
        var item = query; item[kSecValueData as String] = bytes; item[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
        let status = SecItemAdd(item as CFDictionary, nil)
        if status == errSecDuplicateItem {
            let updated = SecItemUpdate(query as CFDictionary, [kSecValueData as String: bytes, kSecAttrAccessible as String: kSecAttrAccessibleWhenUnlockedThisDeviceOnly] as CFDictionary)
            guard updated == errSecSuccess else { throw AppError.configuration }
        } else if status != errSecSuccess { throw AppError.configuration }
    }
    static func remove() throws {
        let status = SecItemDelete(query as CFDictionary)
        guard status == errSecSuccess || status == errSecItemNotFound else { throw AppError.configuration }
    }
}

/// Opt-in remembered session; remote revocation is attempted only for server-issued revocable grants.
@MainActor final class NativeSession: NSObject, ObservableObject, ASWebAuthenticationPresentationContextProviding {
    @Published private(set) var access: NativeAccess?
    @Published private(set) var busy = false
    @Published private(set) var version = UUID()
    @Published private(set) var remembered = false
    @Published var rememberOnLogin = false
    @Published var error: String?
    private var deadline = Date.distantPast
    private var expiryTask: Task<Void, Never>?
    private var browser: ASWebAuthenticationSession?
    private var anchor: ASPresentationAnchor?
    private var attemptedRestore = false
    private var record: NativeDeviceRecord?
    private var operation = UUID()
    var bearer: String? { deadline > Date() ? access?.accessToken : nil }
    private func encode(_ data: Data) -> String { data.base64EncodedString().replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "") }
    func signIn(api: API) async {
        guard !busy, bearer == nil else { return }
        guard let window = UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene }).filter({ $0.activationState == .foregroundActive }).flatMap(\.windows).first(where: { $0.isKeyWindow }) else { error = "Откройте приложение и повторите вход."; return }
        // Explicit new login cannot accidentally restore credentials from an older account.
        do { try NativeDeviceKeychain.remove() } catch { self.error = "Не удалось очистить предыдущую сохранённую сессию."; return }
        record = nil; remembered = false; attemptedRestore = true
        let keep = rememberOnLogin, op = UUID(); operation = op
        busy = true; error = nil; anchor = window
        defer { if operation == op { busy = false; browser = nil; anchor = nil } }
        do {
            var bytes = [UInt8](repeating: 0, count: 32)
            guard bytes.withUnsafeMutableBytes({ SecRandomCopyBytes(kSecRandomDefault, $0.count, $0.baseAddress!) }) == errSecSuccess else { throw AppError.configuration }
            let verifier = encode(Data(bytes)), challenge = encode(Data(SHA256.hash(data: Data(verifier.utf8))))
            let start = try await api.startLogin(challenge: challenge)
            let url = try start.authorizationURL(challenge: challenge, origin: api.origin)
            let began = Date()
            let callback = try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<URL, Error>) in
                let completion = LoginCompletion(continuation)
                let session = ASWebAuthenticationSession(url: url, callbackURLScheme: "anyminus-native") { callback, _ in
                    if let callback { completion.finish(.success(callback)) }
                    else { completion.finish(.failure(AppError.loginCancelled)) }
                }
                session.presentationContextProvider = self; session.prefersEphemeralWebBrowserSession = true; browser = session
                if !session.start() { completion.finish(.failure(AppError.configuration)) }
            }
            guard Date().timeIntervalSince(began) <= Double(start.expiresIn) else { throw AppError.sessionExpired }
            let code = try Contract.loginCode(callback, state: start.state)
            let result = try await api.exchangeLogin(code: code, state: start.state, verifier: verifier)
            try Task.checkCancellation(); guard operation == op else { return }
            activate(result, api: api, newAccount: true)
            if keep {
                do {
                    let key = P256.Signing.PrivateKey()
                    let grant = try await api.enrollDevice(publicKey: encode(key.publicKey.x963Representation), bearer: result.accessToken)
                    guard operation == op, !Task.isCancelled, bearer != nil else { return }
                    let value = NativeDeviceRecord(origin: api.origin.absoluteString, name: result.name, renewalToken: grant.renewalToken, privateKey: key.rawRepresentation, expiresAt: Date().timeIntervalSince1970 + Double(grant.expiresIn), revocable: grant.revocable)
                    guard value.valid(for: api.origin, now: Date()) else { throw AppError.invalidResponse }
                    try NativeDeviceKeychain.save(value); record = value; remembered = true
                } catch { if operation == op { self.error = "Вход выполнен, но сохранение сессии не удалось. Повторный вход потребуется после её истечения." } }
            }
        } catch { if operation == op, !Task.isCancelled { self.error = (error as? AppError)?.localizedDescription ?? "Не удалось завершить вход. Повторите попытку." } }
    }
    private func activate(_ value: NativeAccess, api: API, newAccount: Bool) {
        deadline = Date().addingTimeInterval(Double(value.expiresIn)); access = value
        if newAccount { version = UUID() }
        expiryTask?.cancel()
        let wait = max(1, value.expiresIn > 60 ? value.expiresIn - 45 : value.expiresIn)
        expiryTask = Task { [weak self] in
            do { try await Task.sleep(nanoseconds: UInt64(wait) * 1_000_000_000) } catch { return }
            guard let self, !Task.isCancelled else { return }
            if value.expiresIn > 60, self.remembered, UIApplication.shared.applicationState == .active { await self.restore(api: api) }
            let remaining = max(0, self.deadline.timeIntervalSinceNow)
            if remaining > 0 { do { try await Task.sleep(nanoseconds: UInt64(remaining * 1_000_000_000)) } catch { return } }
            if self.bearer == nil { self.expireAccess() }
        }
    }
    private func expireAccess() {
        guard access != nil else { return }
        access = nil; deadline = .distantPast; version = UUID()
    }
    func restore(api: API, explicit: Bool = false) async {
        guard !busy, UIApplication.shared.applicationState == .active else { return }
        if bearer != nil && deadline.timeIntervalSinceNow > 60 { return }
        if !attemptedRestore || explicit {
            attemptedRestore = true
            do { record = try NativeDeviceKeychain.load(); remembered = record != nil }
            catch { self.error = "Сохранённая сессия недоступна. Разблокируйте устройство и повторите вход."; return }
        }
        guard let stored = record else { if bearer == nil { expireAccess() }; return }
        guard stored.valid(for: api.origin, now: Date()) else { signOut(); error = "Срок сохранённой сессии истёк. Войдите снова."; return }
        if bearer != nil && stored.expiresAt - Date().timeIntervalSince1970 <= 60 { return }
        let op = UUID(); operation = op; busy = true; error = nil
        defer { if operation == op { busy = false } }
        do {
            let key = try P256.Signing.PrivateKey(rawRepresentation: stored.privateKey), at = Int(Date().timeIntervalSince1970)
            let message = try Contract.nativeRenewProofMessage(token: stored.renewalToken, at: at)
            let proof = encode(try key.signature(for: message).rawRepresentation)
            let renewed = try await api.renewDevice(token: stored.renewalToken, proof: proof, at: at, name: stored.name)
            guard operation == op, !Task.isCancelled else { return }
            activate(renewed, api: api, newAccount: access == nil)
        } catch {
            guard operation == op, !Task.isCancelled else { return }
            if let e = error as? AppError, case .http(401) = e { signOut(); self.error = AppError.sessionExpired.localizedDescription }
            else { if bearer == nil { expireAccess() }; self.error = "Не удалось восстановить сессию. Сохранённый ключ не удалён; повторите после восстановления связи." }
        }
    }
    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor { anchor ?? ASPresentationAnchor() }
    func signOut() {
        operation = UUID(); browser?.cancel(); browser = nil; anchor = nil; busy = false
        expiryTask?.cancel(); expiryTask = nil; deadline = .distantPast; access = nil; version = UUID(); record = nil; attemptedRestore = true
        do { try NativeDeviceKeychain.remove(); remembered = false; error = nil }
        catch { remembered = true; self.error = "Не удалось удалить сохранённую сессию. Повторите выход после разблокировки iPhone." }
    }
    func signOut(api: API) async {
        guard !busy else { return }
        let stored: NativeDeviceRecord?
        do { if let record { stored = record } else { stored = try NativeDeviceKeychain.load() } }
        catch { signOut(); if self.error == nil { self.error = "Локальный выход выполнен. Не удалось подтвердить отзыв сохранённого ключа." }; return }
        signOut()
        guard error == nil, let stored, stored.valid(for: api.origin, now: Date()) else { return }
        guard stored.revocable == true else {
            error = "Выход на iPhone выполнен. Этот старый ключ не поддерживает серверный отзыв."
            return
        }
        let op = UUID(); operation = op; busy = true
        defer { if operation == op { busy = false } }
        do {
            let key = try P256.Signing.PrivateKey(rawRepresentation: stored.privateKey)
            let at = Int(Date().timeIntervalSince1970)
            let message = try Contract.nativeRevokeProofMessage(token: stored.renewalToken, at: at)
            let proof = encode(try key.signature(for: message).rawRepresentation)
            try await api.revokeDevice(token: stored.renewalToken, proof: proof, at: at)
            guard operation == op else { return }
            error = nil
        } catch {
            if operation == op { self.error = "Выход на iPhone выполнен. Серверный отзыв ключа не подтверждён." }
        }
    }
    func invalidateIfUnauthorized(_ failure: Error) {
        if let e = failure as? AppError, case .http(401) = e { expireAccess(); error = AppError.sessionExpired.localizedDescription }
    }
}

// Foreground, account-scoped status polling. No Telegram acknowledgement is
// sent: this client cannot prove that the external bot fallback was delivered.
@MainActor final class NativeOrders: ObservableObject {
    @Published private(set) var book = NativeOrderBook()
    @Published private(set) var readyInbox = NativeReadyInbox()
    @Published private(set) var persistenceError: String?
    private var offset = 0
    private var archiveAccount: UUID?
    private var archiveReadable = false
    private var savedArchiveBytes: Data?
    private var recoveryDisabled = false
    func reset(_ session: NativeSession) {
        let scope = session.bearer == nil ? nil : session.version
        guard book.scope != scope else { return }
        book.bind(scope); refreshReadyInbox(); offset = 0; archiveAccount = nil; archiveReadable = false; savedArchiveBytes = nil; recoveryDisabled = false; persistenceError = nil
    }
    private func archiveURL(_ account: UUID) throws -> URL {
        let base = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
        let directory = base.appendingPathComponent("AnyMinusOrderRecovery", isDirectory: true)
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        var excluded = directory; var flags = URLResourceValues(); flags.isExcludedFromBackup = true
        try excluded.setResourceValues(flags)
        return directory.appendingPathComponent(account.uuidString.lowercased() + ".json")
    }
    // The account UUID must come from the validated authenticated cloud GET,
    // never from a display name, an unverified JWT or a previous session.
    func bindAccount(_ session: NativeSession, verifiedAccount: String?) {
        reset(session)
        guard session.bearer != nil, book.scope == session.version, let verifiedAccount,
              let account = UUID(uuidString: verifiedAccount), archiveAccount == nil, !recoveryDisabled else { return }
        archiveAccount = account
        do {
            let url = try archiveURL(account)
            if FileManager.default.fileExists(atPath: url.path) {
                let size = try url.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? Int.max
                guard size <= NativeOrderArchive.maxBytes else { throw AppError.tooLarge }
                let recovered = try NativeOrderArchive.decode(Data(contentsOf: url), account: account)
                book.restore(recovered, scope: session.version); refreshReadyInbox()
            }
            archiveReadable = true; persist(session)
        } catch { persistenceError = "Не удалось восстановить локальные заказы. Новые заказы доступны в текущей сессии." }
    }
    private func persist(_ session: NativeSession) {
        guard session.bearer != nil, book.scope == session.version, archiveReadable, let account = archiveAccount else { return }
        do {
            let encoder = JSONEncoder(); encoder.outputFormatting = [.sortedKeys]
            let bytes = try encoder.encode(NativeOrderArchive(accountID: account, orders: book.entries))
            guard bytes != savedArchiveBytes else { return }
            guard bytes.count <= NativeOrderArchive.maxBytes else { throw AppError.tooLarge }
            try bytes.write(to: archiveURL(account), options: [.atomic, .completeFileProtection])
            savedArchiveBytes = bytes; persistenceError = nil
        } catch { persistenceError = "Не удалось сохранить заказы на устройстве." }
    }
    func clearRecovery() {
        do {
            let base = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
            let directory = base.appendingPathComponent("AnyMinusOrderRecovery", isDirectory: true)
            if FileManager.default.fileExists(atPath: directory.path) { try FileManager.default.removeItem(at: directory) }
            // Preserve in-flight requests in memory, but do not immediately
            // recreate an archive after the user's explicit deletion.
            archiveReadable = false; savedArchiveBytes = nil; recoveryDisabled = true
            persistenceError = "Локальный архив заказов удалён. Сохранение возобновится после следующего входа."
        } catch { persistenceError = "Не удалось удалить локальный архив заказов." }
    }
    func entries(_ session: NativeSession) -> [NativeOrder] {
        guard session.bearer != nil, book.scope == session.version else { return [] }; return book.entries
    }
    func entry(_ track: Track, session: NativeSession) -> NativeOrder? { entries(session).first { $0.id == track.id } }
    func remove(_ order: NativeOrder, session: NativeSession) {
        guard session.bearer != nil else { return }
        book.remove(id: order.id, scope: session.version); refreshReadyInbox(); persist(session)
    }
    private func refreshReadyInbox() {
        var next = readyInbox
        next.reconcile(scope: book.scope, ready: Set(book.entries.filter { $0.phase == .ready }.map(\.requestID)))
        if next != readyInbox { readyInbox = next }
    }
    func unreadReady(_ session: NativeSession) -> Int {
        readyInbox.unread(scope: session.bearer == nil ? nil : session.version)
    }
    func acknowledgeReady(_ session: NativeSession) {
        guard session.bearer != nil, book.scope == session.version, UIApplication.shared.applicationState == .active else { return }
        var next = readyInbox; next.acknowledge(scope: session.version)
        if next != readyInbox { readyInbox = next }
    }
    private func live(_ session: NativeSession, scope: UUID) -> Bool { session.version == scope && session.bearer != nil && book.scope == scope }
    func submit(_ track: Track, api: API, session: NativeSession) async {
        guard let bearer = session.bearer, UIApplication.shared.applicationState == .active else { return }
        reset(session); let scope = session.version
        guard let requestID = book.begin(track, scope: scope) else { return }
        refreshReadyInbox(); persist(session)
        do {
            let current = try await api.job(track, bearer: bearer)
            guard live(session, scope: scope), !Task.isCancelled, UIApplication.shared.applicationState == .active else { throw CancellationError() }
            let job: NativeJob
            if current.state == .none || current.retryID != nil {
                // A failed/ambiguous POST is not automatically repeated. Poll the
                // authoritative status before the user can request another retry.
                job = try await api.create(track, bearer: bearer, retry: current.retryID)
            } else { job = current }
            guard live(session, scope: scope) else { return }
            try await accept(track, job: job, requestID: requestID, scope: scope, api: api, session: session)
        } catch {
            guard live(session, scope: scope) else { return }
            if session.bearer == bearer { session.invalidateIfUnauthorized(error) }
            book.uncertain(id: track.id, scope: scope, requestID: requestID, message: error.localizedDescription); persist(session)
        }
    }
    private func accept(_ track: Track, job: NativeJob, requestID: UUID, scope: UUID, api: API, session: NativeSession) async throws {
        // Record non-playable states immediately, including a ready audio receipt
        // that is still awaiting alignment. Require an exact catalog lookup for LRC.
        let receipt = job.state == .ready && job.lyricsFormat == "LRC" && job.karaokeAvailable != false ? try await api.lookupReady(track) : nil
        try Task.checkCancellation()
        guard live(session, scope: scope) else { return }
        book.apply(id: track.id, scope: scope, requestID: requestID, job: job, receipt: receipt); refreshReadyInbox(); persist(session)
    }
    func poll(api: API, session: NativeSession) async {
        guard let bearer = session.bearer, UIApplication.shared.applicationState == .active else { return }
        reset(session); let scope = session.version
        let batch = book.batch(scope: scope, offset: offset); offset = (offset + batch.count) % max(1, book.entries.filter(\.pollable).count)
        for order in batch {
            guard live(session, scope: scope), !Task.isCancelled, UIApplication.shared.applicationState == .active else { return }
            do {
                let job = try await api.job(order.track, bearer: bearer)
                guard live(session, scope: scope), !Task.isCancelled, UIApplication.shared.applicationState == .active else { return }
                try await accept(order.track, job: job, requestID: order.requestID, scope: scope, api: api, session: session)
            } catch {
                guard live(session, scope: scope), !Task.isCancelled else { return }
                if session.bearer == bearer { session.invalidateIfUnauthorized(error) }
                book.uncertain(id: order.id, scope: scope, requestID: order.requestID, message: error.localizedDescription); persist(session)
            }
        }
    }
}

// All signed-in surfaces use the same revision and writer. Guest Library stays
// on disk and is imported only by an explicit first-profile bootstrap action.
@MainActor final class NativeCloudLibrary: ObservableObject {
    @Published private(set) var state = NativeCloudState()
    @Published var failure: String?
    @Published private(set) var historyMessage: String?
    private var pendingHistory: [CloudPerformance] = []
    private var pendingAppearance: NativeAppearanceDelta?
    private var pendingAppearanceAccount: String?
    @Published private(set) var appearanceSyncPending = false
    @Published private(set) var appearanceSyncInFlight = false
    @Published private(set) var appearanceMessage: String?
    var busy: Bool { state.operation != nil }
    func bind(_ session: NativeSession) {
        let next = session.bearer == nil ? nil : session.version
        if state.scope != next {
            state.bind(next); failure = nil; pendingHistory = []; historyMessage = nil
            pendingAppearance = nil; pendingAppearanceAccount = nil
            appearanceSyncPending = false; appearanceSyncInFlight = false; appearanceMessage = nil
        }
    }
    func snapshot(_ session: NativeSession) -> CloudLibrarySnapshot? {
        guard session.bearer != nil, state.scope == session.version else { return nil }; return state.snapshot
    }
    func editable(_ session: NativeSession) -> Bool { snapshot(session)?.exists == true && !busy }
    private func live(_ session: NativeSession, scope: UUID, operation: UUID) -> Bool {
        session.bearer != nil && session.version == scope && state.matches(scope: scope, operation: operation)
    }
    func reload(api: API, session: NativeSession) async {
        bind(session)
        guard let bearer = session.bearer, UIApplication.shared.applicationState == .active,
              let op = state.begin(scope: session.version) else { return }
        let scope = session.version; failure = nil
        defer { state.finish(scope: scope, operation: op) }
        do {
            let value = try await api.cloudLibrary(bearer: bearer)
            guard live(session, scope: scope, operation: op), !Task.isCancelled else { return }
            try state.accept(value, scope: scope, operation: op)
        } catch {
            guard live(session, scope: scope, operation: op), !Task.isCancelled else { return }
            // Fail closed rather than edit from a stale or unverified revision.
            state.invalidate(scope: scope, operation: op)
            if session.bearer == bearer { session.invalidateIfUnauthorized(error) }
            failure = error.localizedDescription
        }
    }
    func save(_ draft: CloudLibraryDraft, base: CloudLibrarySnapshot, api: API, session: NativeSession) async throws -> Bool {
        bind(session)
        guard let bearer = session.bearer, UIApplication.shared.applicationState == .active else { throw AppError.sessionExpired }
        guard snapshot(session) == base, !busy else { return false }
        let mutation = try CloudLibraryMutation(base: base, draft: draft)
        if mutation.values.isEmpty { return true }
        let scope = session.version
        guard let op = state.begin(scope: scope) else { return false }
        failure = nil
        defer { state.finish(scope: scope, operation: op) }
        do {
            let result = try await api.saveCloudLibrary(mutation, bearer: bearer)
            guard live(session, scope: scope, operation: op) else { throw AppError.sessionExpired }
            let accepted = try mutation.accepted(result, base: base)
            // A successful POST receipt is not a read snapshot. Always refresh
            // before enabling another writer, even after a conflict.
            try state.noteReceipt(result, scope: scope, operation: op)
            let current = try await api.cloudLibrary(bearer: bearer)
            guard live(session, scope: scope, operation: op), !Task.isCancelled else { throw AppError.sessionExpired }
            guard current.accountId == result.accountId, current.revision >= result.revision else { throw AppError.invalidResponse }
            try state.accept(current, scope: scope, operation: op)
            if !accepted { failure = "Медиатека изменена на другом устройстве. Загружена актуальная версия; повторите действие." }
            return accepted
        } catch {
            if live(session, scope: scope, operation: op) {
                state.invalidate(scope: scope, operation: op)
                if session.bearer == bearer { session.invalidateIfUnauthorized(error) }
                failure = "Не удалось подтвердить сохранение. Обновите медиатеку перед повтором. " + error.localizedDescription
            }
            throw error
        }
    }
    // Only new occurrences observed while this verified account is active.
    // Never import device history or replay a rejected/ambiguous batch.
    func queuePerformance(_ event: NativePerformance, session: NativeSession) {
        bind(session)
        guard session.bearer != nil else { return }
        guard let current = snapshot(session), current.supportsExtendedWrites, current.history != nil,
              pendingHistory.count < 50, let entry = try? CloudPerformance(event) else {
            historyMessage = "Облачная запись нового исполнения недоступна. Проверьте историю на устройстве."; return
        }
        pendingHistory.append(entry); historyMessage = "История ожидает синхронизации."
    }
    func flushHistory(api: API, session: NativeSession, expectedScope: UUID) async {
        guard session.version == expectedScope, session.bearer != nil, UIApplication.shared.applicationState == .active,
              state.scope == expectedScope, !pendingHistory.isEmpty, !busy,
              let base = snapshot(session), base.supportsExtendedWrites, base.history != nil else { return }
        let batch = pendingHistory; pendingHistory = []
        do {
            var draft = CloudLibraryDraft(base); try draft.appendPerformances(batch)
            let accepted = try await save(draft, base: base, api: api, session: session)
            guard session.version == expectedScope, state.scope == expectedScope else { return }
            historyMessage = accepted ? (pendingHistory.isEmpty ? nil : "История ожидает синхронизации.") : "История изменилась на другом устройстве. Проверьте эти исполнения в истории на устройстве."
        } catch {
            guard session.version == expectedScope, state.scope == expectedScope else { return }
            historyMessage = "Облачное сохранение истории не подтверждено. Проверьте историю на устройстве; повторной отправки нет."
        }
    }
    private func appearanceWriteAllowed(_ base: CloudLibrarySnapshot) -> Bool {
        let defaults = UserDefaults.standard
        guard base.supportsExtendedWrites, let account = UUID(uuidString: base.accountId),
              let read = defaults.string(forKey: "anyminus.native.autoAppearanceAccount"),
              let write = defaults.string(forKey: "anyminus.native.autoAppearanceWriteAccount") else { return false }
        return UUID(uuidString: read) == account && UUID(uuidString: write) == account
    }
    // Called only by deliberate user edits, never by applying remote settings.
    func queueAppearance(_ change: CloudAppearance, session: NativeSession) {
        bind(session)
        guard session.bearer != nil, let base = snapshot(session), appearanceWriteAllowed(base), let current = base.appearance else { return }
        guard !appearanceSyncInFlight else { appearanceMessage = "Изменение осталось локальным: идёт сохранение настроек."; return }
        var delta = pendingAppearanceAccount == base.accountId ? pendingAppearance ?? NativeAppearanceDelta(baseline: current) : NativeAppearanceDelta(baseline: current)
        guard delta.record(change, current: current) else { return }
        pendingAppearance = delta; pendingAppearanceAccount = base.accountId
        appearanceSyncPending = true; appearanceMessage = "Настройки ожидают синхронизации."
    }
    func cancelAppearance(_ session: NativeSession) {
        guard state.scope == session.version, !appearanceSyncInFlight else { return }
        pendingAppearance = nil; pendingAppearanceAccount = nil
        appearanceSyncPending = false; appearanceMessage = nil
    }
    func flushAppearance(api: API, session: NativeSession, expectedScope: UUID) async {
        guard session.version == expectedScope, session.bearer != nil, state.scope == expectedScope,
              UIApplication.shared.applicationState == .active, !busy, !appearanceSyncInFlight,
              let delta = pendingAppearance, let base = snapshot(session), let current = base.appearance else { return }
        guard pendingAppearanceAccount == base.accountId, appearanceWriteAllowed(base) else { cancelAppearance(session); return }
        // Never replay an ambiguous POST. The existing save method verifies
        // the receipt and refreshes the authoritative revision before another writer.
        pendingAppearance = nil; pendingAppearanceAccount = nil
        guard let desired = delta.merged(with: current) else {
            appearanceSyncPending = false; appearanceMessage = "Настройки изменились на другом устройстве. Проверьте текущие значения; автоматической перезаписи нет."; return
        }
        if desired == current { appearanceSyncPending = false; appearanceMessage = nil; return }
        appearanceSyncInFlight = true
        defer {
            if state.scope == expectedScope {
                appearanceSyncInFlight = false; appearanceSyncPending = false
            }
        }
        do {
            var draft = CloudLibraryDraft(base); draft.appearance = desired
            let accepted = try await save(draft, base: base, api: api, session: session)
            guard session.version == expectedScope, state.scope == expectedScope else { return }
            appearanceMessage = accepted ? "Настройки синхронизированы." : "Настройки изменились. Проверьте актуальные значения; автоматического повтора нет."
        } catch {
            guard session.version == expectedScope, state.scope == expectedScope else { return }
            appearanceMessage = "Синхронизация не подтверждена. Обновите настройки; автоматического повтора нет."
        }
    }

    func change(api: API, session: NativeSession, expectedScope: UUID, edit: (inout CloudLibraryDraft) -> Void) async -> Bool {
        guard session.version == expectedScope, let base = snapshot(session), base.exists, !busy else { return false }
        var draft = CloudLibraryDraft(base); edit(&draft)
        do {
            let accepted = try await save(draft, base: base, api: api, session: session)
            guard session.version == expectedScope else { return false }
            if !accepted && failure == nil { failure = "Медиатека изменилась. Повторите действие." }
            return accepted
        } catch {
            if session.version == expectedScope && failure == nil { failure = error.localizedDescription }
            return false
        }
    }
}

@main struct AnyMinusApp: App {
    @StateObject private var player = Player()
    @StateObject private var library = Library()
    @StateObject private var session = NativeSession()
    @StateObject private var orders = NativeOrders()
    @StateObject private var cloud = NativeCloudLibrary()
    @AppStorage("anyminus.native.theme") private var theme = "dark"
    private let api = API(origin: (Bundle.main.object(forInfoDictionaryKey: "AnyMinusAPIOrigin") as? String).flatMap { URL(string: $0) } ?? URL(string: "https://anyminus-demo-search-dev.demo-search.workers.dev")!)
    var body: some Scene { WindowGroup { RootView(api: api).environmentObject(player).environmentObject(library).environmentObject(session).environmentObject(orders).environmentObject(cloud).tint(AMPalette.accent).preferredColorScheme(theme == "light" ? .light : .dark) } }
}

struct RootView: View {
    let api: API
    @EnvironmentObject private var player: Player
    @EnvironmentObject private var library: Library
    @EnvironmentObject private var session: NativeSession
    @EnvironmentObject private var orders: NativeOrders
    @EnvironmentObject private var cloud: NativeCloudLibrary
    @Environment(\.scenePhase) private var phase
    @State private var showPlayer = false
    @State private var selected: AMTab = .home
    @State private var paths: [AMTab: NavigationPath] = [:]
    @State private var searchFocus: UUID?
    @State private var showSharedLink = false
    @State private var pendingShared: NativeSharedSelection?
    @AppStorage("anyminus.native.autoAppearanceAccount") private var autoAppearanceAccount = ""
    @State private var appearanceAuto = NativeAppearanceAutoApply()
    private var appearanceInput: NativeAppearanceAutoInput {
        let snapshot = cloud.snapshot(session)
        return .init(scope: session.bearer == nil ? nil : session.version, preference: autoAppearanceAccount,
                     account: snapshot?.exists == true ? snapshot?.accountId : nil, appearance: snapshot?.appearance,
                     active: phase == .active && !showPlayer && !player.recording && !cloud.appearanceSyncPending)
    }
    var body: some View {
        ZStack {
            page(.home) { stack(.home) { CatalogScreen(api: api, mode: .home, open: open, findSong: { selectTab(.search) }, showProfile: { selectTab(.profile) }, tabActive: selected == .home && (paths[.home]?.isEmpty ?? true)) } }
            page(.search) { stack(.search) { CatalogScreen(api: api, mode: .search, open: open, searchFocus: searchFocus, openLink: { showSharedLink = true }) } }
            page(.favorites) { stack(.favorites) { LibraryScreen(api: api, open: open) } }
            page(.profile) { stack(.profile) { ProfileScreen(api: api, openLocal: { showPlayer = true }, open: open, showFavorites: { selectTab(.favorites) }) } }
        }.amScreen()
        .safeAreaInset(edge: .bottom, spacing: 0) {
            VStack(spacing: 6) {
                if player.isOriginal, let track = player.track { AMMiniPlayer(api: api, track: track, player: player) { openSong(track) } }
                AMTabBar(selected: $selected, select: selectTab, profileUnread: orders.unreadReady(session))
            }.padding(.horizontal, 8).padding(.top, 6).padding(.bottom, 4)
                .background(AMPalette.base)
        }
        .task(id: phase) { if phase == .active { await session.restore(api: api) } }
        .onChange(of: session.version, initial: true) { previous, next in
            orders.reset(session); cloud.bind(session)
            if previous != next { paths = [:] }
        }
        .onChange(of: cloud.snapshot(session)?.accountId, initial: true) { _, account in
            orders.bindAccount(session, verifiedAccount: account)
        }
        .onChange(of: appearanceInput, initial: true) { _, input in
            // Only a new, verified remote appearance is applied; unchanged
            // library revisions cannot override a local adjustment.
            if let value = appearanceAuto.next(input) {
                let storage = UserDefaults.standard
                if let theme = value.theme { storage.set(theme, forKey: "anyminus.native.theme") }
                if let font = value.font { storage.set(font, forKey: "anyminus.native.lyricSize") }
                if let scroll = value.autoScroll { storage.set(scroll, forKey: "anyminus.native.autoScroll") }
                if let background = value.brightBackground { storage.set(background, forKey: "anyminus.native.coverBackground") }
            }
        }
        .task(id: "cloud-\(session.version)-\(phase)") {
            guard phase == .active, session.bearer != nil else { return }
            while !Task.isCancelled {
                let scope = session.version
                await cloud.reload(api: api, session: session)
                guard !Task.isCancelled, session.version == scope else { return }
                await cloud.flushHistory(api: api, session: session, expectedScope: scope)
                do { try await Task.sleep(nanoseconds: 60_000_000_000) } catch { return }
            }
        }
        .task(id: "\(session.version)-\(phase)") {
            guard phase == .active else { return }
            while !Task.isCancelled {
                if !showPlayer && !player.recording { await cloud.flushAppearance(api: api, session: session, expectedScope: session.version) }
                await orders.poll(api: api, session: session)
                do { try await Task.sleep(nanoseconds: 10_000_000_000) } catch { return }
            }
        }
        .onChange(of: player.performanceEvent) { _, event in
            if let event {
                library.record(event)
                cloud.queuePerformance(event, session: session)
                let scope = session.version
                Task { await cloud.flushHistory(api: api, session: session, expectedScope: scope) }
            }
        }
        .sheet(isPresented: $showSharedLink, onDismiss: applySharedSelection) {
            AMOpenSharedLink(api: api) { pendingShared = $0; showSharedLink = false }
        }
        .fullScreenCover(isPresented: $showPlayer, onDismiss: { if !player.isOriginal { player.close() } }) {
            PlayerScreen(api: api, openArtist: { name in
                showPlayer = false; push(.artist(name))
            }, openSearch: { showPlayer = false; paths[.search] = NavigationPath(); selectTab(.search) })
            .environmentObject(player).environmentObject(library).environmentObject(session).environmentObject(cloud)
        }
        .alert("Медиатека", isPresented: Binding(get: { library.error != nil }, set: { if !$0 { library.error = nil } })) { Button("OK") { library.error = nil } } message: { Text(library.error ?? "") }
    }
    private func stack<Content: View>(_ tab: AMTab, @ViewBuilder content: () -> Content) -> some View {
        NavigationStack(path: Binding(get: { paths[tab] ?? NavigationPath() }, set: { paths[tab] = $0 })) {
            content().navigationDestination(for: AMRoute.self) { route in
                switch route {
                case .track(let track): TrackDetail(api: api, track: track, open: open)
                case .artist(let name): CatalogScreen(api: api, mode: .artist(name), open: open)
                case .artistCredit(let credit): CatalogScreen(api: api, mode: .artist(credit.name), open: open, artistCredit: credit)
                case .playlist(let id): PlaylistScreen(api: api, id: id, open: open)
                case .cloudPlaylist(let id, let scope): CloudPlaylistScreen(api: api, playlistID: id, sessionVersion: scope, open: open)
                case .sharedPlaylist(let ids): AMSharedPlaylist(api: api, ids: ids, open: open)
                }
            }
        }
    }
    private func page<Content: View>(_ tab: AMTab, @ViewBuilder content: () -> Content) -> some View {
        content().environment(\.amTabActive, selected == tab && !showPlayer).opacity(selected == tab ? 1 : 0).allowsHitTesting(selected == tab)
            .accessibilityHidden(selected != tab).zIndex(selected == tab ? 1 : 0)
    }
    private func selectTab(_ tab: AMTab) {
        UIApplication.shared.sendAction(#selector(UIResponder.resignFirstResponder), to: nil, from: nil, for: nil)
        if selected == tab { paths[tab] = NavigationPath() }
        selected = tab
        if tab == .search { searchFocus = UUID() } else { searchFocus = nil }
    }
    private func push(_ route: AMRoute) {
        var path = paths[selected] ?? NavigationPath(); path.append(route); paths[selected] = path
    }
    private func applySharedSelection() {
        guard let choice = pendingShared else { return }
        pendingShared = nil
        guard phase == .active, !showPlayer, !player.recording else { return }
        switch choice {
        case .home: paths[.home] = NavigationPath(); selectTab(.home)
        case .track(let track, let playback, let time):
            player.open(track, api: api, sharedPlayback: playback, sharedTime: time); showPlayer = true
        case .artist(let name, let id):
            push(id.map { .artistCredit(ArtistCredit(author_id: $0, name: name)) } ?? .artist(name))
        case .playlist(let ids): push(.sharedPlaylist(ids))
        }
    }
    private func openSong(_ track: Track) {
        if NativePlayerParity.songOpensPlayer(track) { open(track, original: false) }
        else { push(.track(track)) }
    }
    private func open(_ track: Track, original: Bool) {
        guard !player.recording else { return }
        player.open(track, api: api, original: original)
        if !original { showPlayer = true }
    }
}

private enum NativeSharedSelection {
    case home
    case track(Track, NativeSharePlayback?, Int?)
    case artist(String, String?)
    case playlist([String])
}
private struct AMOpenSharedLink: View {
    let api: API
    let selected: (NativeSharedSelection) -> Void
    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var phase
    @State private var input = ""
    @State private var task: Task<Void, Never>?
    @State private var operation = UUID()
    @State private var error: String?
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text("Вставьте ссылку на AnyMinus, песню, исполнителя или подборку. Ссылки-приглашения открываются без передачи кода приглашения.").foregroundStyle(AMPalette.muted)
                    TextField("https://t.me/anyminusbot?startapp=…", text: $input, axis: .vertical)
                        .lineLimit(2...5).textInputAutocapitalization(.never).autocorrectionDisabled().amCard().disabled(task != nil)
                    if let error { Text(error).font(.subheadline).foregroundStyle(AMPalette.muted) }
                    Button(action: resolve) {
                        if task != nil { ProgressView("Загрузка…").frame(maxWidth: .infinity) }
                        else { Text("Открыть").frame(maxWidth: .infinity) }
                    }.buttonStyle(AMActionStyle()).disabled(task != nil || input.isEmpty || phase != .active)
                }.padding(16)
            }.amScreen().navigationTitle("Открыть ссылку").navigationBarTitleDisplayMode(.inline)
                .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Закрыть") { cancel(); dismiss() } } }
        }
        .onDisappear { cancel() }
        .onChange(of: phase) { _, value in if value != .active { cancel() } }
    }
    private func cancel() { operation = UUID(); task?.cancel(); task = nil }
    private func resolve() {
        guard task == nil, phase == .active else { return }
        guard let target = NativeSharedDestination.parse(input) else { error = "Некорректная или неподдерживаемая ссылка AnyMinus."; return }
        error = nil
        switch target {
        case .home: selected(.home)
        case .artist(let name, let id): selected(.artist(name, id))
        case .playlist(let ids): selected(.playlist(ids))
        case .track(let id, let playback, let time):
            let token = UUID(); operation = token
            task = Task {
                defer { if operation == token { task = nil } }
                do {
                    let track = try await api.publicReadyTrack(id: id)
                    guard !Task.isCancelled, operation == token, phase == .active else { return }
                    guard let track else { error = "Готовое караоке по этой ссылке недоступно."; return }
                    selected(.track(track, playback, time))
                } catch {
                    if !Task.isCancelled, operation == token { self.error = "Не удалось открыть песню. Повторите попытку." }
                }
            }
        }
    }
}
private struct AMSharedPlaylist: View {
    let api: API
    let ids: [String]
    let open: (Track, Bool) -> Void
    @State private var tracks: [String: Track] = [:]
    @State private var failures: Set<String> = []
    @State private var loading = false
    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 10) {
                Text("Общая подборка").font(.title2.bold())
                ForEach(ids, id: \.self) { id in
                    if let track = tracks[id] { AMTrackCard(api: api, track: track, open: open) }
                    else if failures.contains(id) { Text("Караоке недоступно · \(id)").foregroundStyle(AMPalette.muted) }
                    else { ProgressView().frame(maxWidth: .infinity).padding(6) }
                }
                if !failures.isEmpty { Button("Повторить загрузку") { Task { await load() } }.buttonStyle(AMActionStyle(kind: .secondary)).disabled(loading) }
            }.padding(16)
        }.amScreen().navigationTitle("Подборка").navigationBarTitleDisplayMode(.inline)
            .task { await load() }
    }
    @MainActor private func load() async {
        guard !loading else { return }; loading = true
        defer { loading = false }
        for id in ids where tracks[id] == nil {
            if Task.isCancelled { return }
            do {
                let item = try await api.publicReadyTrack(id: id)
                if Task.isCancelled { return }
                if let item { tracks[id] = item; failures.remove(id) } else { failures.insert(id) }
            } catch { if !Task.isCancelled { failures.insert(id) } }
        }
    }
}

struct Artwork: View {
    let api: API; let track: Track; let size: CGFloat
    @Environment(\.displayScale) private var displayScale
    @State private var bitmap: UIImage?
    var body: some View {
        Group {
            if let bitmap { Image(uiImage: bitmap).resizable().scaledToFill() }
            else { ZStack { AMPalette.raised; Image(systemName: "music.note").foregroundStyle(AMPalette.muted) } }
        }.frame(width: size, height: size).clipped().clipShape(RoundedRectangle(cornerRadius: size * 0.17)).accessibilityHidden(true)
            .task(id: "\(api.artwork(track)?.absoluteString ?? "")|\(Int(size * displayScale))") {
                bitmap = nil
                do {
                    let image = try await AMArtworkCache.shared.thumbnail(api: api, track: track, pixels: Int(ceil(size * displayScale)))
                    if !Task.isCancelled { bitmap = image }
                } catch { }
            }
    }
}

struct TrackRow: View {
    let api: API; let track: Track
    var showFavorite = true
    var body: some View {
        HStack(spacing: 12) {
            Artwork(api: api, track: track, size: 52)
            VStack(alignment: .leading, spacing: 3) {
                Text(track.title).font(.body.weight(.semibold)).foregroundStyle(AMPalette.text).lineLimit(2)
                Text(track.artist).font(.subheadline).foregroundStyle(AMPalette.muted).lineLimit(2)
                if track.pair != nil { Label("Караоке готово", systemImage: "checkmark.circle.fill").font(.caption2.weight(.medium)).foregroundStyle(AMPalette.success) }
            }
            Spacer(minLength: 0)
            if showFavorite && track.valid { AMFavoriteButton(api: api, track: track) }
        }.frame(minHeight: 52).contentShape(Rectangle())
    }
}

struct AMTrackCard: View {
    let api: API; private let sourceTrack: Track; let open: (Track, Bool) -> Void
    var onOpen: () -> Void = {}
    init(api: API, track: Track, open: @escaping (Track, Bool) -> Void, onOpen: @escaping () -> Void = {}) { self.api = api; sourceTrack = track; self.open = open; self.onOpen = onOpen }
    @EnvironmentObject private var session: NativeSession
    @EnvironmentObject private var orders: NativeOrders
    @State private var loginRequired = false
    private var notice: NativeOrder? { orders.entry(sourceTrack, session: session) }
    private var track: Track { notice?.phase == .ready ? notice?.track ?? sourceTrack : sourceTrack }
    private var inlineCreation: Bool { ["LRC", "TEXT"].contains(track.providerLyricsFormat ?? "") && (try? NativeCreateRequest(track: track)) != nil }

    @EnvironmentObject private var player: Player
    private var originalPlaying: Bool { player.isOriginal && player.track?.id == track.id && player.playingOrWaiting }
    @ViewBuilder private var cover: some View {
        if NativePlayerParity.coverPlaysOriginal(track) {
            Button { open(track, true) } label: {
                Artwork(api: api, track: track, size: 48)
                    .overlay { Image(systemName: originalPlaying ? "pause.fill" : "play.fill").font(.system(size: 14, weight: .semibold)).foregroundStyle(.white).frame(width: 30, height: 30).background(Color.black.opacity(0.7), in: Circle()).allowsHitTesting(false) }
            }.buttonStyle(.plain).disabled(player.recording).accessibilityLabel((originalPlaying ? "Пауза оригинала: " : "Слушать оригинал: ") + track.title)
        } else if NativePlayerParity.songOpensPlayer(track) {
            Button { onOpen(); open(track, false) } label: { Artwork(api: api, track: track, size: 48) }.buttonStyle(.plain).disabled(player.recording).accessibilityLabel("Открыть \(track.title)")
        } else {
            NavigationLink(value: AMRoute.track(track)) { Artwork(api: api, track: track, size: 48) }.buttonStyle(.plain).accessibilityLabel("Открыть \(track.title)")
        }
    }
    var body: some View {
        HStack(spacing: 8) {
            cover
            VStack(alignment: .leading, spacing: 3) {
                if NativePlayerParity.songOpensPlayer(track) {
                    Button { onOpen(); open(track, false) } label: { title }.buttonStyle(.plain).disabled(player.recording)
                } else {
                    NavigationLink(value: AMRoute.track(track)) { title }.buttonStyle(.plain).simultaneousGesture(TapGesture().onEnded { _ in onOpen() })
                }
                AMArtistLinks(track: track)
                if let notice, notice.phase != .ready {
                    Text(notice.text).font(.caption2).foregroundStyle(AMPalette.muted)
                    if let message = notice.message { Text(message).font(.caption2).foregroundStyle(AMPalette.muted) }
                    if notice.phase == .failed { NavigationLink(value: AMRoute.track(track)) { Text("Открыть заказ").font(.caption.weight(.medium)).foregroundStyle(AMPalette.accent) }.buttonStyle(.plain) }
                } else if let reason = track.unavailableReason {
                    Text(reason == "lyrics_generation_pending" ? "Подготавливаем текст песни" : reason == "lyrics_quality_blocked" ? "Текст требует доработки" : "Текст на проверке").font(.caption2).foregroundStyle(AMPalette.muted)
                } else if track.pair == nil {
                    if track.providerLyricsFormat != "NONE" || track.externalLyricsAllowed {
                        if inlineCreation {
                            Button { if session.bearer == nil { loginRequired = true } else { Task { await orders.submit(track, api: api, session: session) } } } label: { Text("Создать караоке").font(.caption.weight(.medium)).foregroundStyle(AMPalette.accent) }.buttonStyle(.plain).disabled(session.busy)
                        } else { NavigationLink(value: AMRoute.track(track)) { Text("Создать караоке").font(.caption.weight(.medium)).foregroundStyle(AMPalette.accent) }.buttonStyle(.plain) }
                    } else { Text("Нет текста песни").font(.caption2).foregroundStyle(AMPalette.muted) }
                } else if track.lyricsFormat == "TEXT" || track.lyricsFormat == "NONE" || track.lyricsFormat == nil {
                    Text(track.lyricsFormat == "NONE" ? "Караоке без текста" : "Синхронизация текста").font(.caption2).foregroundStyle(AMPalette.muted)
                }
            }.frame(maxWidth: .infinity, alignment: .leading)
            AMFavoriteButton(api: api, track: track)
            if track.valid {
                AMShareButton(api: api, payload: { AMSharePayload(subject: .song(track), playback: .defaults) }) { Image(systemName: "square.and.arrow.up").font(.system(size: 18, weight: .medium)).frame(width: 44, height: 44) }.buttonStyle(.plain).accessibilityLabel("Поделиться \(track.title)")
            }
        }.padding(.vertical, 6).frame(minHeight: 60)
            .overlay(alignment: .bottom) { Rectangle().fill(AMPalette.border).frame(height: 1).allowsHitTesting(false) }
            .alert("Войдите через Telegram", isPresented: $loginRequired) { Button("Войти") { Task { await session.signIn(api: api) } }; Button("Отмена", role: .cancel) {} } message: { Text("Для создания караоке требуется вход. После входа повторите запрос.") }
    }
    private var title: some View { Text(track.title).font(.subheadline.weight(.semibold)).foregroundStyle(AMPalette.text).lineLimit(2).frame(maxWidth: .infinity, alignment: .leading).contentShape(Rectangle()) }
}

struct AMArtistLinks: View {
    let track: Track
    var accent = false
    var body: some View {
        if track.credits.isEmpty {
            NavigationLink(value: AMRoute.artist(track.artist)) { Text(track.artist).lineLimit(2) }
                .buttonStyle(.plain).font(.subheadline).foregroundStyle(accent ? AMPalette.accent : AMPalette.muted)
        } else {
            // Preserve provider IDs for each independently actionable credit.
            VStack(alignment: .leading, spacing: 2) {
                ForEach(track.credits) { credit in
                    NavigationLink(value: AMRoute.artistCredit(credit)) { Text(credit.name).lineLimit(2) }.buttonStyle(.plain)
                        .accessibilityLabel("Открыть артиста: \(credit.name)")
                }
            }.font(.subheadline).foregroundStyle(accent ? AMPalette.accent : AMPalette.muted)
        }
    }
}
struct AMArtistPortrait: View {
    let api: API
    let artist: ArtistCredit?
    let size: CGFloat
    @Environment(\.displayScale) private var displayScale
    @State private var bitmap: UIImage?
    var body: some View {
        Group {
            if let bitmap { Image(uiImage: bitmap).resizable().scaledToFill() }
            else { ZStack { AMPalette.raised; Image(systemName: "person.crop.circle").font(.largeTitle).foregroundStyle(AMPalette.accent) } }
        }.frame(width: size, height: size).clipped().clipShape(Circle()).accessibilityHidden(true)
            .task(id: "\(artist?.id ?? "")|\(Int(size * displayScale))") {
                bitmap = nil
                guard let artist else { return }
                let image = try? await AMArtworkCache.shared.thumbnail(api: api, artist: artist, pixels: Int(ceil(size * displayScale)))
                if !Task.isCancelled { bitmap = image }
            }
    }
}
struct CatalogScreen: View {
    enum Mode: Equatable { case home, search, artist(String) }
    let api: API; let mode: Mode; let open: (Track, Bool) -> Void
    var findSong: () -> Void = {}
    var showProfile: () -> Void = {}
    var searchFocus: UUID? = nil
    var artistCredit: ArtistCredit? = nil
    var openLink: (() -> Void)? = nil
    var tabActive = true
    @Environment(\.scenePhase) private var phase
    @EnvironmentObject private var library: Library
    @EnvironmentObject private var session: NativeSession
    @EnvironmentObject private var cloud: NativeCloudLibrary
    @AppStorage("anyminus.native.searchHistory") private var historyData = Data()
    private var history: [String] {
        get { (try? JSONDecoder().decode([String].self, from: historyData)) ?? [] }
        nonmutating set { historyData = (try? JSONEncoder().encode(Array(newValue.prefix(12)))) ?? Data() }
    }
    @State private var searchArtists: [ArtistCredit] = []
    @State private var popular: [Track] = []
    @State private var popularCursor: String?
    @State private var resolvedArtistID: String?
    @State private var popularLoading = false
    @State private var popularError: String?
    @State private var popularEpoch = UUID()
    @State private var artistPopularTab = true
    @State private var query = ""
    @State private var displayedQuery = ""
    @State private var seed = UUID().uuidString.lowercased()
    @State private var items: [Track] = []
    @State private var cursor: String?
    @State private var error: String?
    @State private var usedCursors = Set<String>()
    @State private var loading = false
    @State private var catalogOnly = false
    @State private var generation = UUID()
    @State private var homePages = 0
    @State private var prefetchStopped = false
    private var search: Bool { mode == .search }
    private var artistName: String? { if case .artist(let name) = mode { return name }; return nil }
    private var trimmed: String { query.trimmingCharacters(in: .whitespacesAndNewlines) }
    private var title: String { switch mode { case .home: return "AnyMinus"; case .search: return "Поиск"; case .artist(let name): return name } }
    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 10) {
                if mode == .home { homeHeader; collections }
                else if search {
                    Text("Поиск").font(.largeTitle.bold()).accessibilityAddTraits(.isHeader)
                    AMSearchField(text: $query, submitted: rememberQuery, focusRequest: searchFocus)
                    if let openLink { Button(action: openLink) { Label("Открыть ссылку AnyMinus", systemImage: "link") }.buttonStyle(AMActionStyle(kind: .plain)) }
                }
                if let name = artistName {
                    artistHeader(name)
                    if artistPopularTab { popularSection }
                }
                if artistName != nil && artistPopularTab { EmptyView() }
                else if search && !(2...200).contains(trimmed.utf16.count) {
                    if history.isEmpty { ContentUnavailableView("Найдите песню", systemImage: "magnifyingglass", description: Text("Введите от 2 до 200 символов.")) }
                    else { historySection }
                } else if search && displayedQuery != trimmed { ProgressView("Поиск…").frame(maxWidth: .infinity).padding() }
                else {
                    if catalogOnly { Text("Показаны только готовые караоке").font(.footnote).foregroundStyle(AMPalette.muted) }
                    if loading && items.isEmpty { ProgressView("Загрузка…").frame(maxWidth: .infinity).padding() }
                    if let error { VStack(alignment: .leading, spacing: 8) { Text(error).foregroundStyle(AMPalette.muted); Button("Повторить") { Task { await load(reset: items.isEmpty) } }.buttonStyle(AMActionStyle(kind: .secondary)).disabled(loading) }.amCard() }
                    if !loading && error == nil && items.isEmpty { ContentUnavailableView("Песни не найдены", systemImage: "music.note") }
                    if search && !searchArtists.isEmpty { artistRail }
                    if !items.isEmpty { Text(mode == .home ? "Готовые караоке" : "Песни").font(.title2.bold()).accessibilityAddTraits(.isHeader).padding(.top, 8) }
                    ForEach(items) { track in AMTrackCard(api: api, track: track, open: open, onOpen: rememberQuery) }
                    if mode == .home, let cursor, error == nil {
                        Button { Task { await load(reset: false) } } label: {
                            if loading { ProgressView().frame(maxWidth: .infinity) }
                            else { Text("Загрузить ещё").frame(maxWidth: .infinity) }
                        }.buttonStyle(AMActionStyle(kind: .plain)).disabled(loading)
                            .task(id: "\(cursor)|\(tabActive)|\(phase == .active)") {
                                guard tabActive, phase == .active else { return }
                                while loading && !Task.isCancelled { do { try await Task.sleep(nanoseconds: 100_000_000) } catch { return } }
                                guard !Task.isCancelled, self.cursor == cursor else { return }
                                await load(reset: false)
                            }
                    }
                }
            }.padding(16).frame(maxWidth: 540)
                .frame(maxWidth: .infinity)
        }.amScreen().navigationTitle(mode == .home || search ? "" : title).navigationBarTitleDisplayMode(.inline)
            .toolbar(mode == .home || search ? .hidden : .visible, for: .navigationBar)
            .refreshable { await load(reset: true) }
            .task(id: search ? trimmed : "") { if search { do { try await Task.sleep(nanoseconds: 650_000_000) } catch { return } }; await load(reset: true) }
            .task(id: artistName) { if artistName != nil { await loadPopular(reset: true) } }
    }
    private var homeHeader: some View {
        VStack(alignment: .leading, spacing: 12) {
            AMBrandHeader(profile: showProfile)
            Text("ТВОЯ МУЗЫКА. ТВОЙ ГОЛОС.").font(.caption.weight(.semibold)).tracking(1).foregroundStyle(AMPalette.muted)
            Text("Что споём сегодня?").font(.largeTitle.weight(.bold)).fixedSize(horizontal: false, vertical: true).accessibilityAddTraits(.isHeader)
            Button(action: findSong) { Label("Найти песню", systemImage: "magnifyingglass").frame(maxWidth: .infinity, alignment: .leading) }.buttonStyle(AMActionStyle(kind: .secondary))
        }.padding(.bottom, 8)
    }
    @ViewBuilder private var collections: some View {
        // Match the web home: real playlists in the current account/guest scope,
        // not curated or fabricated service metadata, and never guest fallback.
        if session.bearer == nil {
            if !library.data.playlists.isEmpty {
                VStack(alignment: .leading, spacing: 6) {
                    Text("Подборки").font(.title2.bold()).accessibilityAddTraits(.isHeader)
                    ForEach(library.data.playlists) { list in
                        AMCollectionRow(name: list.name, count: list.tracks.count, saved: library.data.favoritePlaylists.contains(list.id), enabled: true, route: .playlist(list.id)) { library.toggleFavoritePlaylist(list.id) }
                    }
                }
            }
        } else if let value = cloud.snapshot(session), !value.playlists.isEmpty {
            let scope = session.version
            LazyVStack(alignment: .leading, spacing: 6) {
                Text("Подборки").font(.title2.bold()).accessibilityAddTraits(.isHeader)
                ForEach(value.playlists) { list in
                    AMCollectionRow(name: list.name, count: list.trackIds.count, saved: value.isFavoritePlaylist(list.id), enabled: cloud.editable(session), route: .cloudPlaylist(list.id, scope)) {
                        Task { _ = await cloud.change(api: api, session: session, expectedScope: scope) { $0.toggleFavoritePlaylist(list.id) } }
                    }
                }
            }
        }
    }
    private var historySection: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack { Text("История поиска").font(.headline); Spacer(); Button("Очистить") { history = [] }.buttonStyle(AMActionStyle(kind: .plain)) }
            ForEach(history, id: \.self) { value in
                HStack {
                    Button { query = value } label: { Label(value, systemImage: "clock.arrow.circlepath").frame(maxWidth: .infinity, alignment: .leading) }.buttonStyle(.plain)
                    AMIconButton(symbol: "xmark", title: "Удалить запрос: \(value)") { history.removeAll { $0 == value } }
                }.amCard(padding: 6)
            }
        }
    }
    private var artistRail: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Артисты").font(.title2.bold()).accessibilityAddTraits(.isHeader)
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 10) {
                    ForEach(searchArtists) { credit in
                        NavigationLink(value: AMRoute.artistCredit(credit)) {
                            VStack(spacing: 8) {
                                AMArtistPortrait(api: api, artist: credit, size: 76)
                                Text(credit.name).font(.caption.weight(.semibold)).lineLimit(2).multilineTextAlignment(.center)
                            }.frame(width: 112).padding(.vertical, 8).amCard(padding: 6)
                        }.buttonStyle(.plain).accessibilityLabel("Открыть артиста: \(credit.name)")
                    }
                }
            }
        }
    }
    private func artistHeader(_ name: String) -> some View {
        let credit = artistCredit ?? resolvedArtistID.map { ArtistCredit(author_id: $0, name: name) }
        return VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .center, spacing: 16) {
                AMArtistPortrait(api: api, artist: credit, size: 104)
                VStack(alignment: .leading, spacing: 6) {
                    Text("АРТИСТ · ANYMINUS").font(.caption.weight(.semibold)).foregroundStyle(AMPalette.muted)
                    Text(name).font(.largeTitle.bold()).fixedSize(horizontal: false, vertical: true)
                    Text(items.isEmpty ? (loading ? "Ищем готовые караоке…" : "Песни и караоке") : "\(items.count) готовых караоке").font(.caption).foregroundStyle(AMPalette.muted)
                }
            }.frame(maxWidth: .infinity, alignment: .leading).amCard()
            if let first = items.first(where: NativePlayerParity.songOpensPlayer) {
                Button { open(first, false) } label: { Label("Спеть", systemImage: "waveform").frame(maxWidth: .infinity) }.buttonStyle(AMActionStyle())
            } else { Button {} label: { Label("Спеть", systemImage: "waveform").frame(maxWidth: .infinity) }.buttonStyle(AMActionStyle()).disabled(true) }
            AMShareButton(api: api, payload: { AMSharePayload(subject: .artist(name, credit?.id)) }) { Label("Поделиться артистом", systemImage: "square.and.arrow.up").frame(maxWidth: .infinity) }.buttonStyle(AMActionStyle(kind: .secondary))
            HStack(spacing: 8) {
                Button { artistPopularTab = true } label: { Text("Популярные песни").frame(maxWidth: .infinity) }.buttonStyle(AMActionStyle(kind: artistPopularTab ? .primary : .secondary))
                Button { artistPopularTab = false } label: { Text("Готовые караоке").frame(maxWidth: .infinity) }.buttonStyle(AMActionStyle(kind: artistPopularTab ? .secondary : .primary))
            }
        }
    }
    private var popularSection: some View {
        VStack(alignment: .leading, spacing: 8) {
            ForEach(popular) { track in AMTrackCard(api: api, track: track, open: open) }
            if popularLoading { ProgressView("Загружаем популярные песни…").frame(maxWidth: .infinity).padding() }
            if let popularError {
                Text(popularError).font(.footnote).foregroundStyle(AMPalette.muted)
                Button("Повторить запрос") { Task { await loadPopular(reset: popular.isEmpty) } }.buttonStyle(AMActionStyle(kind: .secondary)).disabled(popularLoading)
            } else if let _ = popularCursor {
                Button("Загрузить ещё") { Task { await loadPopular(reset: false) } }.buttonStyle(AMActionStyle(kind: .secondary)).disabled(popularLoading)
            } else if !popularLoading && popular.isEmpty { Text("Популярные песни не найдены.").foregroundStyle(AMPalette.muted) }
        }
    }
    @MainActor private func loadPopular(reset: Bool) async {
        guard let name = artistName, !popularLoading || reset else { return }
        let epoch = UUID(); popularEpoch = epoch; popularLoading = true; popularError = nil
        if reset { popular = []; popularCursor = nil; resolvedArtistID = nil }
        defer { if popularEpoch == epoch { popularLoading = false } }
        do {
            let page = try await api.artistPopular(name: name, artistID: resolvedArtistID ?? artistCredit?.id, cursor: popularCursor)
            guard !Task.isCancelled, popularEpoch == epoch else { return }
            resolvedArtistID = page.artistId
            var seen = Set(popular.map(\.id)); popular += page.validItems.filter { seen.insert($0.id).inserted }; popularCursor = page.nextCursor
        } catch { if !Task.isCancelled && popularEpoch == epoch { popularError = error.localizedDescription } }
    }
    private func rememberQuery() {
        guard search, (2...200).contains(trimmed.utf16.count) else { return }
        history.removeAll { $0.caseInsensitiveCompare(trimmed) == .orderedSame }; history.insert(trimmed, at: 0)
        if history.count > 12 { history.removeLast(history.count - 12) }
    }
    @MainActor private func load(reset: Bool) async {
        if !reset && (loading || cursor == nil) { return }
        let token = UUID(); generation = token; let requested = trimmed; let previous = reset ? nil : cursor
        if reset { displayedQuery = requested; items = []; searchArtists = []; cursor = nil; usedCursors = []; catalogOnly = false; seed = UUID().uuidString.lowercased(); homePages = 0; prefetchStopped = false }
        error = nil
        guard !search || (2...200).contains(requested.utf16.count) else { loading = false; return }
        loading = true; defer { if generation == token { loading = false } }
        do {
            if let artist = artistName {
                // Match the web's complete sequential traversal and verify artist
                // identity for homonyms using the real provider credit endpoint.
                var next = previous
                repeat {
                    try Task.checkCancellation()
                    let page = try await api.catalog(cursor: next, seed: seed, artist: artist)
                    guard !Task.isCancelled, generation == token else { return }
                    var found = page.validItems.filter { $0.pair != nil && NativePlayerParity.matchesArtist($0.artist, artist) }
                    if let id = artistCredit?.id {
                        found = page.validItems.filter { $0.pair != nil && ($0.credits.isEmpty ? NativePlayerParity.matchesArtist($0.artist, artist) : $0.credits.contains(where: { $0.id == id })) }
                        let missing = found.filter { $0.credits.isEmpty }.map(\.id)
                        var resolved: [String: [ArtistCredit]] = [:]
                        for start in stride(from: 0, to: missing.count, by: 20) {
                            let batch = Array(missing[start..<min(start + 20, missing.count)])
                            let credits = try await api.trackArtists(batch)
                            resolved.merge(credits) { old, _ in old }
                        }
                        found = found.compactMap { track in
                            var item = track
                            if item.credits.isEmpty { item.artistCredits = resolved[item.id] }
                            return item.credits.contains(where: { $0.id == id }) ? item : nil
                        }
                    }
                    guard !Task.isCancelled, generation == token else { return }
                    var seen = Set(items.map(\.id)); items += found.filter { seen.insert($0.id).inserted }
                    if let next { usedCursors.insert(next) }
                    if let candidate = page.nextCursor {
                        guard Contract.validID(candidate), candidate != next, !usedCursors.contains(candidate) else { throw AppError.invalidResponse }
                    }
                    cursor = page.nextCursor; next = cursor
                } while next != nil
                return
            }
            let page: CatalogPage
            if search { rememberQuery(); page = try await api.search(requested) }
            else { page = try await api.catalog(cursor: previous, seed: seed) }
            guard !Task.isCancelled, generation == token, !search || requested == trimmed else { return }
            var seen = Set(items.map(\.id)); items += page.validItems.filter { seen.insert($0.id).inserted }
            if search { searchArtists = page.validArtists }
            if let previous { usedCursors.insert(previous) }
            cursor = page.nextCursor.flatMap { Contract.validID($0) && !usedCursors.contains($0) ? $0 : nil }; catalogOnly = page.catalogOnly == true
            if mode == .home {
                homePages += 1
                // Initial warmup is capped at three total 20-item pages. It
                // never changes the server seed or silently retries failures.
                while reset && homePages < 3 && !prefetchStopped && tabActive && phase == .active, let next = cursor {
                    do {
                        try await Task.sleep(nanoseconds: 120_000_000)
                        let more = try await api.catalog(cursor: next, seed: seed)
                        guard !Task.isCancelled, generation == token else { return }
                        var known = Set(items.map(\.id)); items += more.validItems.filter { known.insert($0.id).inserted }
                        usedCursors.insert(next)
                        cursor = more.nextCursor.flatMap { Contract.validID($0) && !usedCursors.contains($0) ? $0 : nil }
                        homePages += 1
                    } catch { if Task.isCancelled { return }; prefetchStopped = true }
                }
            }
        } catch { guard !Task.isCancelled, generation == token, !search || requested == trimmed else { return }; self.error = error.localizedDescription }
    }
}


struct TrackDetail: View {
    let api: API; let track: Track; let open: (Track, Bool) -> Void
    @EnvironmentObject private var library: Library
    @EnvironmentObject private var player: Player
    @EnvironmentObject private var session: NativeSession
    @EnvironmentObject private var cloud: NativeCloudLibrary
    @EnvironmentObject private var orders: NativeOrders
    @Environment(\.scenePhase) private var scenePhase
    @State private var listPicker = false
    @State private var ready: Track?
    @State private var checked = false
    @State private var job: NativeJob?
    @State private var refreshing = false
    @State private var refreshID = UUID()
    @State private var submitting = false
    @State private var jobError: String?
    @State private var askCreate = false
    private var playable: Track? { let item = checked ? ready : track; return item.flatMap { NativePlayerParity.songOpensPlayer($0) ? $0 : nil } }
    private var canCreate: Bool { (try? NativeCreateRequest(track: track)) != nil }
    private var notice: NativeOrder? { orders.entry(track, session: session) }
    private var shouldPoll: Bool { scenePhase == .active && notice == nil && job?.active == true && session.bearer != nil }
    private var orderBusy: Bool { notice.map { $0.phase != .failed && $0.phase != .ready } ?? false }
    var body: some View {
        ScrollView {
            VStack(spacing: 18) {
                Button { open(track, true) } label: {
                    Artwork(api: api, track: track, size: 220).overlay { Image(systemName: player.isOriginal && player.track?.id == track.id && player.playingOrWaiting ? "pause.fill" : "play.fill").font(.system(size: 28, weight: .semibold)).foregroundStyle(.white).frame(width: 64, height: 64).background(Color.black.opacity(0.7), in: Circle()) }
                }.buttonStyle(.plain).disabled(player.recording).accessibilityLabel("Слушать оригинал: \(track.title)")
                HStack(alignment: .top) {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(track.title).font(.largeTitle.bold())
                        AMArtistLinks(track: track, accent: true)
                    }.frame(maxWidth: .infinity, alignment: .leading)
                    AMFavoriteButton(api: api, track: track)
                }
                if let playable {
                    Button { open(playable, false) } label: { Label("Спеть караоке", systemImage: "music.mic").frame(maxWidth: .infinity) }.buttonStyle(AMActionStyle()).disabled(player.recording)
                } else {
                    if let notice { Text(notice.text).font(.subheadline).foregroundStyle(AMPalette.muted); if orderBusy { Label("Не обязательно ждать здесь", systemImage: "bell").font(.subheadline.weight(.semibold)); Text("Вы можете выбрать другую песню. Готовое караоке появится в профиле в открытом приложении.").font(.caption).foregroundStyle(AMPalette.muted) }; if let message = notice.message { Text(message).font(.caption).foregroundStyle(AMPalette.muted) } }
                    else if let job { Text(job.text).font(.subheadline).foregroundStyle(.secondary); if job.active { ProgressView() } }
                    else { Text(refreshing ? "Проверяем готовность…" : ((ready ?? track).pair != nil ? "Подготавливаем текст песни" : "Караоке пока не готово")).font(.footnote).foregroundStyle(.secondary) }
                    if session.bearer != nil {
                        if (job?.state == NativeJob.State.none && canCreate) || job?.retryID != nil {
                            Button { askCreate = true } label: { Label(job?.retryID == nil ? "Создать караоке" : "Повторить создание", systemImage: "sparkles").frame(maxWidth: .infinity) }.buttonStyle(AMActionStyle(kind: .plain)).disabled(submitting || refreshing || orderBusy)
                        }
                    } else {
                        Button { Task { await session.signIn(api: api) } } label: { if session.busy { ProgressView("Вход…") } else { Label("Войти через Telegram", systemImage: "person.crop.circle") } }.disabled(session.busy)
                    }
                    if notice == nil { Button("Обновить статус") { Task { await refresh() } }.disabled(refreshing || submitting) }
                    if let jobError { Text(jobError).font(.footnote).foregroundStyle(.secondary).multilineTextAlignment(.center) }
                    if let error = session.error { Text(error).font(.footnote).foregroundStyle(.secondary) }
                }
                Button { listPicker = true } label: { Label("Плейлист", systemImage: "text.badge.plus") }.buttonStyle(AMActionStyle(kind: .secondary)).disabled(session.bearer != nil && !cloud.editable(session))
                if session.bearer != nil, let failure = cloud.failure {
                    Text(failure).font(.footnote).foregroundStyle(AMPalette.muted)
                    Button("Обновить медиатеку") { Task { await cloud.reload(api: api, session: session) } }.disabled(cloud.busy)
                }
                if track.valid { AMShareButton(api: api, payload: { AMSharePayload(subject: .song(track), playback: .defaults) }) { Label("Поделиться песней", systemImage: "square.and.arrow.up") }.buttonStyle(AMActionStyle(kind: .secondary)) }
            }.padding(16).frame(maxWidth: 540).frame(maxWidth: .infinity)
        }.amScreen().navigationTitle("Песня").navigationBarTitleDisplayMode(.inline).toolbar(.visible, for: .navigationBar)
        .task(id: session.version) { job = nil; ready = nil; checked = false; if notice == nil { await refresh(force: true) } }
        .onChange(of: notice, initial: true) { previous, entry in
            guard let entry else { if previous != nil { Task { await refresh(force: true) } }; return }; job = entry.job
            if entry.phase == .ready { ready = entry.track; checked = true }
        }
        .task(id: shouldPoll) {
            guard shouldPoll else { return }
            while !Task.isCancelled && shouldPoll {
                do { try await Task.sleep(nanoseconds: 15_000_000_000) } catch { return }
                await refresh()
            }
        }
        .refreshable { await refresh() }
        .alert("Создать караоке?", isPresented: $askCreate) {
            Button("Подтвердить") { Task { await create() } }; Button("Отмена", role: .cancel) {}
        } message: { Text("Песня будет отправлена в существующую очередь AnyMinus.") }
        .confirmationDialog("Добавить в плейлист", isPresented: $listPicker, titleVisibility: .visible) {
            if session.bearer != nil {
                ForEach(cloud.snapshot(session)?.playlists ?? []) { playlist in
                    Button(playlist.name) {
                        let scope = session.version
                        Task { _ = await cloud.change(api: api, session: session, expectedScope: scope) { $0.add(track.id, to: playlist.id) } }
                    }
                }
            } else {
                ForEach(library.data.playlists) { playlist in Button(playlist.name) { library.add(track, to: playlist.id) } }
            }
            Button("Отмена", role: .cancel) {}
        } message: { Text("Выберите плейлист текущей медиатеки.") }
        .onChange(of: session.version) { _, _ in listPicker = false }
    }
    @MainActor private func refresh(force: Bool = false) async {
        guard (force || !refreshing), !submitting, notice == nil else { return }
        let requestID = UUID(); refreshID = requestID; refreshing = true
        defer { if refreshID == requestID { refreshing = false } }; let version = session.version
        do {
            let current = try await api.lookupReady(track)
            guard !Task.isCancelled, session.version == version, refreshID == requestID, notice == nil else { return }
            ready = current; checked = true; jobError = nil
            if current == nil, let bearer = session.bearer {
                let result = try await api.job(track, bearer: bearer)
                guard !Task.isCancelled, session.version == version, refreshID == requestID, notice == nil else { return }
                job = result
                if result.state == .ready {
                    let item = try await api.lookupReady(track)
                    guard !Task.isCancelled, session.version == version, refreshID == requestID, notice == nil else { return }; ready = item
                }
            } else { job = nil }
        } catch { guard !Task.isCancelled, session.version == version, refreshID == requestID, notice == nil else { return }; session.invalidateIfUnauthorized(error); jobError = error.localizedDescription }
    }
    @MainActor private func create() async {
        guard !submitting, !refreshing, !orderBusy, session.bearer != nil else { return }
        submitting = true; defer { submitting = false }
        await orders.submit(track, api: api, session: session)
    }
}

struct LibraryScreen: View {
    let api: API; let open: (Track, Bool) -> Void
    @EnvironmentObject private var library: Library
    @EnvironmentObject private var session: NativeSession
    @State private var newName = ""
    @State private var creating = false
    @State private var songs = true
    var body: some View {
        Group {
            if session.bearer != nil { CloudLibraryScreen(api: api, open: open, sessionVersion: session.version).id(session.version) }
            else { guestLibrary }
        }
    }
    private var guestLibrary: some View {
        List {
            Picker("Раздел", selection: $songs) {
                Text("Песни · \(library.data.favorites.count)").tag(true)
                Text("Плейлисты · \(library.data.savedPlaylists.count)").tag(false)
            }.pickerStyle(.segmented)
            if songs {
                if library.data.favorites.isEmpty { Text("Добавьте любимые песни.").foregroundStyle(AMPalette.muted) }
                ForEach(library.data.favorites) { track in AMTrackCard(api: api, track: track, open: open) }
            } else {
                if library.data.savedPlaylists.isEmpty { Text("Добавьте подборки в любимое.").foregroundStyle(AMPalette.muted) }
                ForEach(library.data.savedPlaylists) { list in
                    AMCollectionRow(name: list.name, count: list.tracks.count, saved: true, enabled: true, route: .playlist(list.id)) { library.toggleFavoritePlaylist(list.id) }
                }
            }
            Section("Мои плейлисты") {
                Button { newName = ""; creating = true } label: { Label("Создать плейлист", systemImage: "plus") }
                ForEach(library.data.playlists) { list in
                    AMCollectionRow(name: list.name, count: list.tracks.count, saved: library.data.favoritePlaylists.contains(list.id), enabled: true, route: .playlist(list.id)) { library.toggleFavoritePlaylist(list.id) }
                        .swipeActions { Button(role: .destructive) { library.delete(list.id) } label: { Label("Удалить", systemImage: "trash") } }
                }
            }
            Text("Войдите в профиле, чтобы открыть облачную медиатеку.").font(.caption).foregroundStyle(AMPalette.muted)
        }.amList().navigationTitle("Любимое").alert("Новый плейлист", isPresented: $creating) { TextField("Название", text: $newName); Button("Создать") { library.create(newName) }; Button("Отмена", role: .cancel) {} }
    }
}
struct AMCollectionRow: View {
    let name: String
    let count: Int
    let saved: Bool
    let enabled: Bool
    let route: AMRoute
    let toggle: () -> Void
    var body: some View {
        HStack(spacing: 8) {
            NavigationLink(value: route) {
                HStack(spacing: 10) {
                    Image(systemName: "music.note.list").font(.system(size: 24)).foregroundStyle(AMPalette.accent).frame(width: 48, height: 48).background(AMPalette.raised, in: RoundedRectangle(cornerRadius: 10))
                    VStack(alignment: .leading, spacing: 4) { Text(name).font(.subheadline.weight(.semibold)).lineLimit(2); Text("Треков: \(count)").font(.caption).foregroundStyle(AMPalette.muted) }
                    Spacer(minLength: 4); Image(systemName: "chevron.right").font(.caption).foregroundStyle(AMPalette.muted)
                }.frame(maxWidth: .infinity, minHeight: 48, alignment: .leading).contentShape(Rectangle())
            }.buttonStyle(.plain).accessibilityLabel("Открыть подборку: \(name)")
            AMIconButton(symbol: saved ? "heart.fill" : "heart", title: saved ? "Убрать подборку из любимого" : "Добавить подборку в любимое", selected: saved, action: toggle).disabled(!enabled)
        }.padding(.vertical, 4)
    }
}
struct AMCollectionHeader: View {
    let api: API; let name: String; let ids: [String]; let saved: Bool; let enabled: Bool; let toggle: () -> Void
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(spacing: 12) {
                Image(systemName: "music.note.list").font(.system(size: 40)).foregroundStyle(AMPalette.accent).frame(width: 90, height: 90).background(AMPalette.raised, in: RoundedRectangle(cornerRadius: 16))
                VStack(alignment: .leading, spacing: 4) { Text(name).font(.title2.bold()); Text("Треков: \(ids.count)").font(.caption).foregroundStyle(AMPalette.muted) }
                Spacer(minLength: 0)
            }
            HStack {
                AMIconButton(symbol: saved ? "heart.fill" : "heart", title: saved ? "Убрать из любимого" : "В любимое", selected: saved, action: toggle).disabled(!enabled)
                AMShareButton(api: api, payload: { .init(subject: .playlist(name, ids)) }) { Label("Поделиться подборкой", systemImage: "square.and.arrow.up").frame(minHeight: 44) }.buttonStyle(.plain).disabled(ids.isEmpty)
            }
        }.amCard()
    }
}
struct PlaylistScreen: View {
    let api: API; let id: UUID; let open: (Track, Bool) -> Void
    @EnvironmentObject private var library: Library
    @EnvironmentObject private var session: NativeSession
    var body: some View {
        List {
            if session.bearer == nil, let list = library.data.playlists.first(where: { $0.id == id }) {
                AMCollectionHeader(api: api, name: list.name, ids: list.tracks.map(\.id), saved: library.data.favoritePlaylists.contains(id), enabled: true) { library.toggleFavoritePlaylist(id) }
                if list.tracks.isEmpty { Text("В подборке пока нет песен.").foregroundStyle(AMPalette.muted) }
                ForEach(list.tracks) { track in AMTrackCard(api: api, track: track, open: open).swipeActions { Button(role: .destructive) { library.remove(track, from: id) } label: { Label("Удалить", systemImage: "trash") } } }
            } else { Text("Подборка недоступна.") }
        }.amList().navigationTitle("Подборка").toolbar(.visible, for: .navigationBar)
    }
}

struct ProfileScreen: View {
    let api: API
    let openLocal: () -> Void
    let open: (Track, Bool) -> Void
    let showFavorites: () -> Void
    @EnvironmentObject private var library: Library
    @EnvironmentObject private var session: NativeSession
    @EnvironmentObject private var orders: NativeOrders
    @EnvironmentObject private var cloud: NativeCloudLibrary
    @State private var logoutConfirm = false
    @State private var supportLogin = false
    @Environment(\.scenePhase) private var phase
    @Environment(\.amTabActive) private var tabActive
    @State private var identity: NativeAccountIdentity?
    @State private var identityScope: UUID?
    @State private var identityError: String?
    @State private var identityRefresh = UUID()
    @State private var editingIdentity: NativeIdentityEditorContext?
    @Environment(\.openURL) private var openURL
    private var account: NativeAccess? { session.bearer != nil ? session.access : nil }
    private var currentIdentity: NativeAccountIdentity? { account != nil && identityScope == session.version ? identity : nil }
    private var profileName: String {
        if let account {
            if let name = cloud.snapshot(session)?.displayName, !name.isEmpty { return name }
            return account.name
        }
        return "Гость"
    }
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                HStack {
                    Text("Профиль").font(.largeTitle.bold()).accessibilityAddTraits(.isHeader)
                    Spacer(minLength: 0)
                    NavigationLink { AMAppearanceSettings(api: api) } label: { Image(systemName: "gearshape").font(.system(size: 22)).frame(width: 44, height: 44) }.buttonStyle(.plain).accessibilityLabel("Настройки")
                    if account != nil { AMIconButton(symbol: "rectangle.portrait.and.arrow.right", title: "Выйти из аккаунта") { logoutConfirm = true }.disabled(session.busy) }
                }
                VStack(alignment: .leading, spacing: 12) {
                    HStack(spacing: 12) {
                        if let bytes = currentIdentity?.avatar, let image = UIImage(data: bytes) {
                            Image(uiImage: image).resizable().scaledToFill().frame(width: 58, height: 58).clipShape(Circle()).accessibilityHidden(true)
                        } else {
                            Image(systemName: "person.crop.circle.fill").font(.system(size: 58, weight: .light)).foregroundStyle(AMPalette.muted).accessibilityHidden(true)
                        }
                        VStack(alignment: .leading, spacing: 4) {
                            Text(profileName).font(.title2.bold())
                            if let username = currentIdentity?.username { Text("@\(username)").font(.subheadline).foregroundStyle(AMPalette.muted) }
                            Text(account != nil ? "Telegram · вход подтверждён" : "Гостевой режим · на этом устройстве").font(.caption).foregroundStyle(AMPalette.muted)
                        }
                    }
                    HStack(spacing: 8) {
                        Button(action: showFavorites) { stat("Любимое", count: account == nil ? library.data.favorites.count + library.data.savedPlaylists.count : cloud.snapshot(session).map { $0.favorites.count + $0.savedPlaylists.count }, symbol: "heart") }.buttonStyle(.plain)
                        if account != nil {
                            NavigationLink { AMCloudPerformanceHistory(api: api, sessionVersion: session.version, open: open) } label: { stat("Спето · аккаунт", count: cloud.snapshot(session)?.history?.count, symbol: "clock.arrow.circlepath") }.buttonStyle(.plain)
                        } else {
                            NavigationLink { AMPerformanceHistory(api: api, open: open) } label: { stat("Спето · локально", count: library.data.performances.count, symbol: "clock.arrow.circlepath") }.buttonStyle(.plain)
                        }
                    }
                    if account != nil {
                        if let currentIdentity {
                            Button { editingIdentity = .init(baseline: currentIdentity, scope: session.version) } label: { Label("Редактировать профиль", systemImage: "pencil").frame(maxWidth: .infinity) }.buttonStyle(AMActionStyle(kind: .secondary))
                        }
                        if let base = cloud.snapshot(session), base.supportsNameWrites, base.displayName != nil {
                            NavigationLink { AMDisplayNameEditor(api: api, base: base, scope: session.version) } label: {
                                Label("Изменить имя", systemImage: "person.text.rectangle").frame(maxWidth: .infinity)
                            }.buttonStyle(AMActionStyle(kind: .secondary)).disabled(cloud.busy)
                        }
                        if identityScope == session.version, let identityError {
                            HStack {
                                Text(identityError).font(.caption).foregroundStyle(AMPalette.muted)
                                Button("Повторить") { identityRefresh = UUID() }.buttonStyle(AMActionStyle(kind: .plain))
                            }
                        }
                        Text(cloud.snapshot(session)?.supportsExtendedWrites == true ? "Новые исполнения синхронизируются при подтверждённом аккаунте и доступной облачной медиатеке." : "Облачная история доступна для чтения; новые исполнения сохраняются локально.").font(.caption).foregroundStyle(AMPalette.muted)
                        if let message = cloud.historyMessage { Text(message).font(.caption).foregroundStyle(AMPalette.muted) }
                        NavigationLink { AMPerformanceHistory(api: api, open: open) } label: { Label("История на этом устройстве", systemImage: "clock.arrow.circlepath").frame(maxWidth: .infinity) }.buttonStyle(AMActionStyle(kind: .secondary))
                        if let failure = orders.persistenceError { Text(failure).font(.caption).foregroundStyle(AMPalette.muted) }
                        NavigationLink { CloudLibraryScreen(api: api, open: open, sessionVersion: session.version) } label: { Label("Облачная медиатека", systemImage: "icloud").frame(maxWidth: .infinity) }.buttonStyle(AMActionStyle(kind: .secondary))
                    } else {
                        if session.remembered {
                            Button("Восстановить сохранённую сессию") { Task { await session.restore(api: api, explicit: true) } }.buttonStyle(AMActionStyle(kind: .secondary)).disabled(session.busy)
                            Button("Забыть сохранённую сессию", role: .destructive) { Task { await session.signOut(api: api) } }.disabled(session.busy)
                        }
                        Toggle("Запомнить вход на этом iPhone", isOn: $session.rememberOnLogin).font(.subheadline).disabled(session.busy)
                        Button { Task { await session.signIn(api: api) } } label: { if session.busy { ProgressView("Вход…").frame(maxWidth: .infinity) } else { Label("Войти через Telegram", systemImage: "paperplane.fill").frame(maxWidth: .infinity) } }.buttonStyle(AMActionStyle()).disabled(session.busy)
                        Text("Для создания караоке войдите через Telegram.").font(.caption).foregroundStyle(AMPalette.muted)
                    }
                    if let error = session.error { Text(error).font(.footnote).foregroundStyle(AMPalette.muted) }
                }.amCard()
                VStack(spacing: 0) {
                    if let url = URL(string: "https://t.me/anyminusbot") {
                        ShareLink(item: url) { menuRow("Поделиться приложением", symbol: "square.and.arrow.up") }.buttonStyle(.plain)
                        Divider()
                    }
                    if orders.entries(session).contains(where: { $0.phase != .ready }) {
                        NavigationLink { AMOrderInbox(api: api, open: open, readyOnly: false) } label: { menuRow("Мои заказы", symbol: "bell") }.buttonStyle(.plain)
                        Divider()
                    }
                    if orders.entries(session).contains(where: { $0.phase == .ready }) {
                        NavigationLink { AMOrderInbox(api: api, open: open, readyOnly: true) } label: {
                            let count = orders.unreadReady(session)
                            menuRow(count > 0 ? "Новые караоке · \(count)" : "Новые караоке", symbol: "bell.badge")
                        }.buttonStyle(.plain)
                        Divider()
                    }
                    NavigationLink { AMPrivacyNotice() } label: { menuRow("Конфиденциальность", symbol: "hand.raised") }.buttonStyle(.plain)
                    Divider()
                    Button { if session.bearer != nil { if let url = URL(string: "https://t.me/anyminusbot?start=support") { openURL(url) } } else { supportLogin = true } } label: { menuRow("Написать в поддержку", symbol: "headphones") }.buttonStyle(.plain)
                    Divider()
                    NavigationLink { AMNativeTools(api: api, openLocal: openLocal) } label: { menuRow("Локальные инструменты", symbol: "wrench.and.screwdriver") }.buttonStyle(.plain)
                }.amCard(padding: 12)
                Text("ANYMINUS \(Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "")").font(.caption).foregroundStyle(AMPalette.muted).frame(maxWidth: .infinity)
            }.padding(16).frame(maxWidth: 540).frame(maxWidth: .infinity)
        }.amScreen().navigationTitle("").toolbar(.hidden, for: .navigationBar)
            .confirmationDialog("Выйти из текущего аккаунта?", isPresented: $logoutConfirm, titleVisibility: .visible) { Button("Выйти", role: .destructive) { Task { await session.signOut(api: api) } }; Button("Отмена", role: .cancel) {} }
            .alert("Войдите через Telegram", isPresented: $supportLogin) { Button("Войти") { Task { await session.signIn(api: api) } }; Button("Отмена", role: .cancel) {} } message: { Text("Для обращения в поддержку требуется вход.") }
            .sheet(item: $editingIdentity, onDismiss: { identityRefresh = UUID() }) { context in
                AMIdentityEditor(api: api, baseline: context.baseline, scope: context.scope)
            }
            .onChange(of: session.version) { _, _ in editingIdentity = nil }
            .task(id: "\(session.version)-\(phase)-\(tabActive)-\(identityRefresh)") { await reloadIdentity() }
    }
    @MainActor private func reloadIdentity() async {
        guard !Task.isCancelled else { return }
        identity = nil; identityError = nil; identityScope = nil
        guard phase == .active, tabActive, let bearer = session.bearer else { return }
        let scope = session.version, refresh = identityRefresh
        do {
            let value = try await api.accountIdentity(bearer: bearer)
            guard !Task.isCancelled, session.version == scope, session.bearer != nil, identityRefresh == refresh, phase == .active, tabActive else { return }
            identity = value; identityScope = scope
        } catch {
            guard !Task.isCancelled, session.version == scope, session.bearer != nil, identityRefresh == refresh, phase == .active, tabActive else { return }
            identityError = "Данные профиля недоступны."; identityScope = scope
        }
    }
    private func stat(_ title: String, count: Int?, symbol: String) -> some View {
        VStack(alignment: .leading, spacing: 5) { Label(title, systemImage: symbol).font(.caption).foregroundStyle(AMPalette.muted); Text(count.map { String($0) } ?? "—").font(.title2.bold()).monospacedDigit() }.frame(maxWidth: .infinity, alignment: .leading).amCard(padding: 10)
    }
    private func menuRow(_ title: String, symbol: String) -> some View {
        HStack { Label(title, systemImage: symbol); Spacer(minLength: 4); Image(systemName: "chevron.right").font(.caption).foregroundStyle(AMPalette.muted) }.frame(maxWidth: .infinity, minHeight: 44).contentShape(Rectangle())
    }
}


private struct NativeIdentityEditorContext: Identifiable {
    let id = UUID()
    let baseline: NativeAccountIdentity
    let scope: UUID
}
private struct AMIdentityEditor: View {
    let api: API
    let baseline: NativeAccountIdentity
    let scope: UUID
    @EnvironmentObject private var session: NativeSession
    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var phase
    @State private var username: String
    @State private var avatar: Data?
    @State private var selection: PhotosPickerItem?
    @State private var photoTask: Task<Void, Never>?
    @State private var saving: Task<Void, Never>?
    @State private var operation = UUID()
    @State private var photoOperation = UUID()
    @State private var failure: String?
    @State private var uncertain = false
    init(api: API, baseline: NativeAccountIdentity, scope: UUID) {
        self.api = api; self.baseline = baseline; self.scope = scope
        _username = State(initialValue: baseline.username ?? "")
        _avatar = State(initialValue: baseline.avatar)
    }
    private var active: Bool { session.version == scope && session.bearer != nil && phase == .active }
    private var patch: NativeIdentityEdit? {
        try? NativeIdentityEdit(baseline: baseline, username: username.isEmpty ? nil : username, avatar: avatar)
    }
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    HStack {
                        if let avatar, let image = UIImage(data: avatar) {
                            Image(uiImage: image).resizable().scaledToFill().frame(width: 84, height: 84).clipShape(Circle())
                        } else { Image(systemName: "person.crop.circle.fill").font(.system(size: 84)).foregroundStyle(AMPalette.muted) }
                        VStack(alignment: .leading, spacing: 8) {
                            PhotosPicker(selection: $selection, matching: .images) { Label("Выбрать фото", systemImage: "photo") }.buttonStyle(AMActionStyle(kind: .secondary))
                            Button("Удалить аватар", role: .destructive) { cancelPhoto(); selection = nil; avatar = nil }.disabled(avatar == nil && photoTask == nil)
                        }
                    }
                    if photoTask != nil { ProgressView("Подготовка фото…") }
                    Text("Имя пользователя").font(.headline)
                    TextField("username", text: $username).textInputAutocapitalization(.never).autocorrectionDisabled().amCard()
                    Text("5–32 латинских буквы, цифры или подчёркивания. Пустое поле удаляет имя пользователя.").font(.caption).foregroundStyle(AMPalette.muted)
                    if let failure { Text(failure).font(.subheadline).foregroundStyle(AMPalette.muted) }
                    Button(action: save) {
                        if saving != nil { ProgressView("Сохранение…").frame(maxWidth: .infinity) }
                        else { Text("Сохранить").frame(maxWidth: .infinity) }
                    }.buttonStyle(AMActionStyle()).disabled(!active || saving != nil || photoTask != nil || uncertain || patch?.changed != true)
                    Text("Изменения сохраняются в вашем аккаунте AnyMinus. Выбранное фото отправляется только после нажатия «Сохранить».").font(.caption).foregroundStyle(AMPalette.muted)
                }.padding(16).disabled(saving != nil || uncertain || !active)
            }.amScreen().navigationTitle("Редактировать профиль").navigationBarTitleDisplayMode(.inline)
                .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Закрыть") { dismiss() }.disabled(saving != nil) } }
        }
        .interactiveDismissDisabled(saving != nil)
        .onChange(of: selection) { _, item in if let item { prepare(item) } }
        .onChange(of: session.version) { _, _ in cancelAll(); dismiss() }
        .onChange(of: phase) { _, phase in
            if phase != .active && saving != nil {
                operation = UUID(); saving?.cancel(); saving = nil; uncertain = true
                failure = "Результат сохранения не подтверждён. Закройте редактор и обновите профиль."
            }
        }
        .onDisappear { cancelAll() }
    }
    private func cancelPhoto() { photoOperation = UUID(); photoTask?.cancel(); photoTask = nil }
    private func cancelAll() { cancelPhoto(); operation = UUID(); saving?.cancel(); saving = nil }
    private func prepare(_ item: PhotosPickerItem) {
        cancelPhoto(); failure = nil
        let token = UUID(); photoOperation = token
        photoTask = Task {
            defer { if photoOperation == token { photoTask = nil } }
            do {
                guard let data = try await item.loadTransferable(type: Data.self), data.count <= 16_000_000 else { throw AppError.tooLarge }
                let result = try Self.prepareAvatar(data)
                guard !Task.isCancelled, photoOperation == token, session.version == scope, session.bearer != nil else { return }
                avatar = result
            } catch {
                if !Task.isCancelled, photoOperation == token, session.version == scope { failure = "Не удалось подготовить фото. Выберите другое изображение." }
            }
        }
    }
    @MainActor private static func prepareAvatar(_ data: Data) throws -> Data {
        guard data.count <= 16_000_000, let source = CGImageSourceCreateWithData(data as CFData, [kCGImageSourceShouldCache: false] as CFDictionary),
              let properties = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any],
              let w = properties[kCGImagePropertyPixelWidth] as? NSNumber, let h = properties[kCGImagePropertyPixelHeight] as? NSNumber,
              w.doubleValue.isFinite, h.doubleValue.isFinite, w.doubleValue > 0, h.doubleValue > 0,
              w.doubleValue <= 12000, h.doubleValue <= 12000, w.doubleValue * h.doubleValue <= 60_000_000,
              let thumbnail = CGImageSourceCreateThumbnailAtIndex(source, 0, [
                kCGImageSourceCreateThumbnailFromImageAlways: true,
                kCGImageSourceCreateThumbnailWithTransform: true,
                kCGImageSourceThumbnailMaxPixelSize: 512,
                kCGImageSourceShouldCacheImmediately: true
              ] as CFDictionary) else { throw AppError.invalidResponse }
        let image = UIImage(cgImage: thumbnail)
        let size = CGSize(width: 512, height: 512), format = UIGraphicsImageRendererFormat()
        format.scale = 1; format.opaque = true
        let factor = max(size.width / image.size.width, size.height / image.size.height)
        let width = image.size.width * factor, height = image.size.height * factor
        let rendered = UIGraphicsImageRenderer(size: size, format: format).image { context in
            UIColor.black.setFill(); context.fill(CGRect(origin: .zero, size: size))
            image.draw(in: CGRect(x: (size.width - width) / 2, y: (size.height - height) / 2, width: width, height: height))
        }
        for quality: CGFloat in [0.85, 0.7, 0.5, 0.35] {
            if let jpeg = rendered.jpegData(compressionQuality: quality), jpeg.count <= 131072,
               NativeAccountIdentity.avatarBytes("data:image/jpeg;base64," + jpeg.base64EncodedString()) == jpeg { return jpeg }
        }
        throw AppError.invalidResponse
    }
    private func save() {
        guard active, saving == nil, !uncertain, photoTask == nil, let patch, patch.changed, let bearer = session.bearer else { return }
        let token = UUID(); operation = token; failure = nil
        saving = Task {
            defer { if operation == token { saving = nil } }
            do {
                _ = try await api.editAccountIdentity(patch, bearer: bearer)
                guard !Task.isCancelled, operation == token, active else { return }
                dismiss()
            } catch AppError.usernameTaken {
                if !Task.isCancelled, operation == token, active { failure = "Имя пользователя уже занято. Выберите другое." }
            } catch {
                if !Task.isCancelled, operation == token, active {
                    uncertain = true; failure = "Результат сохранения не подтверждён. Закройте редактор и обновите профиль."
                }
            }
        }
    }
}

struct AMOrderInbox: View {
    let api: API; let open: (Track, Bool) -> Void; let readyOnly: Bool
    @EnvironmentObject private var orders: NativeOrders
    @EnvironmentObject private var session: NativeSession
    @Environment(\.scenePhase) private var phase
    @Environment(\.amTabActive) private var tabActive
    @State private var visible = false
    private var entries: [NativeOrder] { orders.entries(session).filter { ($0.phase == .ready) == readyOnly } }
    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 8) {
                if entries.isEmpty { ContentUnavailableView("Пока пусто", systemImage: "bell") }
                ForEach(entries) { order in
                    HStack(spacing: 4) {
                        if readyOnly { AMTrackCard(api: api, track: order.track, open: open) }
                        else {
                            Image(systemName: "bell").foregroundStyle(AMPalette.muted)
                            VStack(alignment: .leading, spacing: 4) {
                                NavigationLink(value: AMRoute.track(order.track)) { Text(order.track.title).font(.subheadline.weight(.semibold)) }.buttonStyle(.plain)
                                Text(order.text).font(.caption).foregroundStyle(AMPalette.muted)
                                if let message = order.message { Text(message).font(.caption).foregroundStyle(AMPalette.muted) }
                            }.frame(maxWidth: .infinity, alignment: .leading)
                        }
                        AMIconButton(symbol: "xmark", title: "Удалить уведомление: \(order.track.title)") { orders.remove(order, session: session) }.disabled(!order.dismissible)
                    }.padding(.vertical, 4)
                }
            }.padding(16).frame(maxWidth: 540).frame(maxWidth: .infinity)
        }.amScreen().navigationTitle(readyOnly ? "Новые караоке" : "Мои заказы").navigationBarTitleDisplayMode(.inline).toolbar(.visible, for: .navigationBar)
            .onAppear { visible = true; acknowledgeIfVisible() }
            .onDisappear { visible = false }
            .onChange(of: entries.map(\.requestID)) { _, _ in acknowledgeIfVisible() }
            .onChange(of: phase) { _, _ in acknowledgeIfVisible() }
            .onChange(of: tabActive) { _, _ in acknowledgeIfVisible() }
    }
    private func acknowledgeIfVisible() {
        if readyOnly && visible && tabActive && phase == .active { orders.acknowledgeReady(session) }
    }
}

struct AMPerformanceHistory: View {
    let api: API
    let open: (Track, Bool) -> Void
    @EnvironmentObject private var library: Library
    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 4) {
                Text("История на этом устройстве").font(.caption).foregroundStyle(AMPalette.muted)
                if library.data.performances.isEmpty { ContentUnavailableView("Спетых песен пока нет", systemImage: "clock.arrow.circlepath") }
                ForEach(library.data.performances) { event in
                    VStack(alignment: .leading, spacing: 0) {
                        AMTrackCard(api: api, track: event.track, open: open)
                        Text(event.startedAt.formatted(date: .numeric, time: .shortened)).font(.caption).foregroundStyle(AMPalette.muted).padding(.leading, 56).padding(.bottom, 4)
                    }
                }
            }.padding(16).frame(maxWidth: 540).frame(maxWidth: .infinity)
        }.amScreen().navigationTitle("Спето").navigationBarTitleDisplayMode(.inline).toolbar(.visible, for: .navigationBar)
    }
}

struct AMPrivacyNotice: View {
    var body: some View {
        ScrollView { Text("Клиент использует запросы к AnyMinus и Telegram для подтверждения аккаунта. Access token хранится только в памяти приложения. При явном выборе сохранения входа ключ и ограниченная сессия хранятся в Keychain этого устройства. Локальный выход удаляет эти данные; для поддерживаемой сохранённой сессии запрашивается отзыв ключа на сервере. Это не удаление аккаунта и не отзыв токенов на других устройствах. Имя пользователя и выбранный аватар сохраняются в аккаунте только после явного сохранения профиля. Облачные избранное и плейлисты загружаются в активной сессии и изменяются только по вашему действию. Гостевые данные не объединяются автоматически. Новые исполнения при подтверждённом аккаунте могут сохраняться в облачной истории, если сервер поддерживает запись; прежняя локальная история не отправляется. Оформление можно явно загрузить из аккаунта или сохранить в нём; по отдельным настройкам одного подтверждённого аккаунта возможны автоматическое применение и отправка только новых изменений. При конфликте или неопределённом результате повторной записи нет. Для этого локально хранятся идентификаторы выбранного аккаунта. Локальная медиатека и история воспроизведения хранятся на устройстве; запись и экспорт осуществляются по вашему выбору. Для восстановления заказов на этом устройстве сохраняются идентификатор подтверждённого аккаунта, публичные названия песен и даты запросов; статус готовности проверяется заново после входа. Архив остаётся на устройстве после выхода и доступен только при повторном подтверждении того же аккаунта. Архив заказов, локальную медиатеку и историю можно удалить в локальных инструментах. Это описание клиента, не утверждённая политика сервиса.").frame(maxWidth: .infinity, alignment: .leading).padding(16) }.amScreen().navigationTitle("Конфиденциальность").toolbar(.visible, for: .navigationBar)
    }
}

struct AMNativeTools: View {
    let api: API
    let openLocal: () -> Void
    @EnvironmentObject private var player: Player
    @EnvironmentObject private var library: Library
    @EnvironmentObject private var orders: NativeOrders
    @State private var importing = false
    @State private var clearConfirm = false
    @State private var clearOrdersConfirm = false
    @State private var checkingServer = false
    @State private var connectionStatus: String?
    var body: some View {
        List {
            Section("Сервер AnyMinus") {
                Button {
                    Task { @MainActor in
                        checkingServer = true; defer { checkingServer = false }
                        do { let count = try await api.checkConnection(); connectionStatus = "Сервер отвечает. Получено песен в первой странице: \(count)." }
                        catch { connectionStatus = error.localizedDescription }
                    }
                } label: { if checkingServer { ProgressView("Проверка…") } else { Label("Проверить подключение", systemImage: "network") } }.disabled(checkingServer)
                if let connectionStatus { Text(connectionStatus).font(.footnote).foregroundStyle(.secondary) }
            }
            Section("Локальное караоке") { Button { importing = true } label: { Label("Импорт фонограммы, вокала и LRC", systemImage: "folder") }.disabled(player.recording) }
            Section("Данные") {
                Button("Очистить локальную медиатеку и историю", role: .destructive) { clearConfirm = true }
                Button("Удалить локальный архив заказов", role: .destructive) { clearOrdersConfirm = true }
                if let failure = orders.persistenceError { Text(failure).font(.caption).foregroundStyle(AMPalette.muted) }
            }
        }.amList().navigationTitle("Локальные инструменты").toolbar(.visible, for: .navigationBar)
            .confirmationDialog("Очистить медиатеку и историю?", isPresented: $clearConfirm, titleVisibility: .visible) { Button("Очистить", role: .destructive) { library.clear() } }
            .confirmationDialog("Удалить сохранённые заказы с устройства?", isPresented: $clearOrdersConfirm, titleVisibility: .visible) {
                Button("Удалить архив", role: .destructive) { orders.clearRecovery() }
            } message: { Text("Серверные заказы и текущая очередь не отменяются. Локальное восстановление выключится до следующего входа.") }
            .sheet(isPresented: $importing) { ImportScreen { importing = false; DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) { openLocal() } }.environmentObject(player) }
    }
}

struct AMDisplayNameEditor: View {
    let api: API
    let base: CloudLibrarySnapshot
    let scope: UUID
    @EnvironmentObject private var session: NativeSession
    @EnvironmentObject private var cloud: NativeCloudLibrary
    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var phase
    @State private var name: String
    @State private var saving = false
    @State private var attempted = false
    @State private var message: String?
    init(api: API, base: CloudLibrarySnapshot, scope: UUID) {
        self.api = api; self.base = base; self.scope = scope
        _name = State(initialValue: base.displayName ?? "")
    }
    private var current: Bool {
        session.version == scope && session.bearer != nil && cloud.snapshot(session) == base
    }
    private var clean: String? { CloudDisplayName.normalize(name) }
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                TextField("Имя", text: $name).textInputAutocapitalization(.words).amCard()
                    .disabled(saving || attempted || !current)
                Text("Имя будет видно в профиле. Оставьте поле пустым, чтобы использовать подтверждённое имя Telegram. До 100 символов UTF-16.").font(.footnote).foregroundStyle(AMPalette.muted)
                if clean == nil { Text("Проверьте длину и символы имени.").font(.caption).foregroundStyle(AMPalette.muted) }
                if !current && !saving && message == nil { Text("Профиль обновился. Откройте редактирование заново.").font(.footnote).foregroundStyle(AMPalette.muted) }
                if let message { Text(message).font(.footnote).foregroundStyle(AMPalette.muted) }
                Button {
                    guard current, !saving, !attempted, phase == .active, let value = clean, value != base.displayName else { return }
                    saving = true; attempted = true
                    Task { @MainActor in
                        defer { saving = false }
                        guard session.version == scope, session.bearer != nil else { return }
                        var draft = CloudLibraryDraft(base); draft.displayName = value
                        do {
                            let accepted = try await cloud.save(draft, base: base, api: api, session: session)
                            guard session.version == scope, session.bearer != nil else { return }
                            if accepted && cloud.snapshot(session)?.displayName == value {
                                message = "Имя сохранено."; if phase == .active { dismiss() }
                            } else { message = "Профиль изменился. Откройте редактирование заново." }
                        } catch {
                            if session.version == scope { message = "Сохранение не подтверждено. Обновите профиль перед повтором." }
                        }
                    }
                } label: {
                    if saving { ProgressView("Сохранение…").frame(maxWidth: .infinity) }
                    else { Text("Сохранить").frame(maxWidth: .infinity) }
                }.buttonStyle(AMActionStyle()).disabled(!current || saving || attempted || cloud.busy || clean == nil || clean == base.displayName || phase != .active)
            }.padding(16).frame(maxWidth: 540).frame(maxWidth: .infinity)
        }.amScreen().navigationTitle("Имя профиля").navigationBarTitleDisplayMode(.inline).toolbar(.visible, for: .navigationBar)
            .onChange(of: session.version) { _, value in if value != scope { dismiss() } }
    }
}

struct AMAppearanceSettings: View {
    let api: API
    @EnvironmentObject private var session: NativeSession
    @EnvironmentObject private var cloud: NativeCloudLibrary
    @State private var syncMessage: String?
    @AppStorage("anyminus.native.autoAppearanceWriteAccount") private var autoAppearanceWriteAccount = ""
    @AppStorage("anyminus.native.autoAppearanceAccount") private var autoAppearanceAccount = ""
    @AppStorage("anyminus.native.theme") private var theme = "dark"
    @AppStorage("anyminus.native.lyricSize") private var lyricSize = 32.0
    @AppStorage("anyminus.native.autoScroll") private var autoScroll = true
    @AppStorage("anyminus.native.coverBackground") private var coverBackground = true
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Text("Оформление").font(.headline).accessibilityAddTraits(.isHeader)
                VStack(spacing: 10) {
                    Toggle("Яркий фон в плеере", isOn: Binding(get: { coverBackground }, set: { value in
                        coverBackground = value; cloud.queueAppearance(.init(brightBackground: value), session: session)
                    }))
                    Divider()
                    Button { theme = theme == "dark" ? "light" : "dark"; cloud.queueAppearance(.init(theme: theme), session: session) } label: {
                        HStack { Label("Сменить тему", systemImage: theme == "dark" ? "sun.max" : "moon"); Spacer(); Text(theme == "dark" ? "Тёмная" : "Светлая").foregroundStyle(AMPalette.muted) }.frame(minHeight: 44)
                    }.buttonStyle(.plain)
                }.amCard().disabled(cloud.appearanceSyncInFlight)
                Text("Текст песни").font(.headline).accessibilityAddTraits(.isHeader)
                VStack(spacing: 10) {
                    HStack { Text("Размер текста"); Spacer(); Text("\(Int(lyricSize)) px").monospacedDigit().foregroundStyle(AMPalette.muted) }
                    Slider(value: Binding(get: { lyricSize }, set: { value in
                        lyricSize = value; cloud.queueAppearance(.init(font: value), session: session)
                    }), in: 24...40, step: 1).accessibilityLabel("Размер текста")
                    Divider()
                    Toggle("Автопрокрутка", isOn: Binding(get: { autoScroll }, set: { value in
                        autoScroll = value; cloud.queueAppearance(.init(autoScroll: value), session: session)
                    }))
                }.amCard().disabled(cloud.appearanceSyncInFlight)
                if session.bearer != nil {
                    Text("Облачные настройки").font(.headline).accessibilityAddTraits(.isHeader)
                    VStack(alignment: .leading, spacing: 10) {
                        if let base = cloud.snapshot(session), base.exists, let appearance = base.appearance {
                            Text("Загрузите оформление аккаунта на это устройство или явно сохраните текущие настройки в аккаунт.").font(.footnote).foregroundStyle(AMPalette.muted)
                            Toggle("Применять оформление аккаунта автоматически", isOn: Binding(get: {
                                UUID(uuidString: autoAppearanceAccount) == UUID(uuidString: base.accountId)
                            }, set: { enabled in
                                guard cloud.snapshot(session) == base, session.bearer != nil else { syncMessage = "Обновите настройки аккаунта."; return }
                                autoAppearanceAccount = enabled ? base.accountId.lowercased() : ""
                                if !enabled && UUID(uuidString: autoAppearanceWriteAccount) == UUID(uuidString: base.accountId) {
                                    autoAppearanceWriteAccount = ""; cloud.cancelAppearance(session)
                                }
                                syncMessage = enabled ? "Автоматическое применение включено." : "Автоматическое применение отключено."
                            })).disabled(cloud.busy)
                            if base.supportsExtendedWrites && UUID(uuidString: autoAppearanceAccount) == UUID(uuidString: base.accountId) {
                                Toggle("Синхронизировать мои изменения автоматически", isOn: Binding(get: {
                                    UUID(uuidString: autoAppearanceWriteAccount) == UUID(uuidString: base.accountId)
                                }, set: { enabled in
                                    guard cloud.snapshot(session) == base, session.bearer != nil else { return }
                                    autoAppearanceWriteAccount = enabled ? base.accountId.lowercased() : ""
                                    if !enabled { cloud.cancelAppearance(session) }
                                    syncMessage = enabled ? "Будут сохраняться только новые изменения." : "Автоматическая отправка отключена."
                                })).disabled(cloud.busy)
                            }
                            Text("При включении автоматической отправки сохраняются только новые изменения, не все настройки устройства. Конфликтующие изменения не перезаписываются. Синхронизация работает вне полноэкранного плеера.").font(.caption).foregroundStyle(AMPalette.muted)
                            if let message = cloud.appearanceMessage { Text(message).font(.caption).foregroundStyle(AMPalette.muted) }
                            Button("Применить из аккаунта") {
                                guard cloud.snapshot(session) == base else { syncMessage = "Обновите настройки аккаунта."; return }
                                if let value = appearance.theme { theme = value }
                                if let value = appearance.font { lyricSize = value }
                                if let value = appearance.autoScroll { autoScroll = value }
                                if let value = appearance.brightBackground { coverBackground = value }
                                syncMessage = "Настройки аккаунта применены на этом устройстве."
                            }.buttonStyle(AMActionStyle(kind: .secondary)).disabled(!appearance.hasValues || cloud.busy || cloud.appearanceSyncPending)
                            Button("Сохранить в аккаунт") {
                                let local = CloudAppearance(theme: theme, font: lyricSize, autoScroll: autoScroll, brightBackground: coverBackground)
                                let scope = session.version
                                var draft = CloudLibraryDraft(base); draft.appearance = local
                                Task { @MainActor in
                                    guard session.version == scope else { return }
                                    do {
                                        let accepted = try await cloud.save(draft, base: base, api: api, session: session)
                                        if session.version == scope { syncMessage = accepted ? "Настройки сохранены в аккаунте." : "Настройки изменились. Обновите и повторите действие." }
                                    } catch { if session.version == scope { syncMessage = "Сохранение не подтверждено. Обновите настройки перед повтором." } }
                                }
                            }.buttonStyle(AMActionStyle()).disabled(!base.supportsExtendedWrites || cloud.busy || cloud.appearanceSyncPending)
                            if !base.supportsExtendedWrites { Text("Сервер пока разрешает только чтение этих настроек.").font(.caption).foregroundStyle(AMPalette.muted) }
                        } else { Text("Нет подтверждённых облачных настроек.").font(.footnote).foregroundStyle(AMPalette.muted) }
                        Button("Обновить из облака") { Task { await cloud.reload(api: api, session: session) } }.buttonStyle(AMActionStyle(kind: .secondary)).disabled(cloud.busy)
                        if let syncMessage { Text(syncMessage).font(.caption).foregroundStyle(AMPalette.muted) }
                        if let failure = cloud.failure { Text(failure).font(.caption).foregroundStyle(AMPalette.muted) }
                    }.amCard()
                }
            }.padding(16).frame(maxWidth: 540).frame(maxWidth: .infinity)
        }.amScreen().navigationTitle("Настройки").navigationBarTitleDisplayMode(.inline).toolbar(.visible, for: .navigationBar)
            .onAppear { if !lyricSize.isFinite { lyricSize = 32 }; lyricSize = min(40, max(24, lyricSize)) }
            .onChange(of: session.version) { _, _ in syncMessage = nil }
    }
}

struct ImportScreen: View {
    let done: () -> Void
    @EnvironmentObject private var player: Player
    @Environment(\.dismiss) private var dismiss
    @State private var music: URL?
    @State private var voice: URL?
    @State private var lrc: URL?
    @State private var folder: URL?
    @State private var error: String?
    @State private var pick = 0
    @State private var picking = false
    var body: some View {
        NavigationStack {
            Form {
                Section("Файлы") {
                    Button { pick = 0; picking = true } label: { Label(music?.lastPathComponent ?? "Выбрать фонограмму", systemImage: "music.note") }
                    Button { pick = 1; picking = true } label: { Label(voice?.lastPathComponent ?? "Выбрать вокал (необязательно)", systemImage: "mic") }
                    Button { pick = 2; picking = true } label: { Label(lrc?.lastPathComponent ?? "Выбрать LRC (необязательно)", systemImage: "text.alignleft") }
                    if voice != nil { Button("Убрать вокальную дорожку") { voice = nil } }
                    if lrc != nil { Button("Убрать текст") { lrc = nil } }
                }
                if let error { Text(error).foregroundStyle(.red) }
                Button("Открыть плеер") { guard let music else { return }; do { try player.openLocal(music: music, vocals: voice, lrc: lrc); done() } catch { self.error = error.localizedDescription } }.disabled(music == nil)
            }.amList().navigationTitle("Импорт файлов").toolbar { ToolbarItem(placement: .cancellationAction) { Button("Отмена") { dismiss() } } }
        }.fileImporter(isPresented: $picking, allowedContentTypes: pick == 2 ? [.plainText, UTType(filenameExtension: "lrc") ?? .data] : [.audio]) { result in
            do {
                let selected = try result.get(); let scoped = selected.startAccessingSecurityScopedResource(); defer { if scoped { selected.stopAccessingSecurityScopedResource() } }
                let dir: URL; if let folder { dir = folder } else { dir = try makeTempFolder(); folder = dir }
                let size = try selected.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0; guard size > 0, size <= (pick == 2 ? 1024 * 1024 : 100 * 1024 * 1024) else { throw AppError.tooLarge }
                let copyDir = dir.appendingPathComponent(UUID().uuidString, isDirectory: true); try FileManager.default.createDirectory(at: copyDir, withIntermediateDirectories: false)
                let copy = copyDir.appendingPathComponent(selected.lastPathComponent); try FileManager.default.copyItem(at: selected, to: copy)
                if pick == 0 { music = copy } else if pick == 1 { voice = copy } else { lrc = copy }; error = nil
            } catch { self.error = error.localizedDescription }
        }.onDisappear { if let folder { try? FileManager.default.removeItem(at: folder) } }
    }
}

struct LyricsPanel: View {
    @ObservedObject var player: Player
    var body: some View {
        VStack(spacing: 6) {
            if player.lyrics.isEmpty { Text(player.bundle?.lyricsMessage ?? "Нет синхронизированного текста").font(.subheadline).foregroundStyle(AMPalette.muted).multilineTextAlignment(.center) }
            else {
                let index = player.activeLine ?? -1
                if index > 0 { lyric(player.lyrics[index - 1].text, active: false) }
                if index >= 0 { lyric(player.lyrics[index].text, active: true) }
                else if let first = player.lyrics.first {
                    let remaining = (Double(first.startMs)/1000 - player.position)/player.speed
                    if remaining > 0 && remaining <= 5 && Double(first.startMs)/1000/player.speed >= 5 { Text("\(Int(ceil(remaining)))").font(.largeTitle.bold()).monospacedDigit().foregroundStyle(AMPalette.accent) }
                }
                if index + 1 < player.lyrics.count { lyric(player.lyrics[index + 1].text, active: false) }
            }
        }.frame(maxWidth: .infinity).accessibilityElement(children: .combine)
    }
    private func lyric(_ text: String, active: Bool) -> some View {
        Text(text).font(active ? .title2.weight(.bold) : .body.weight(.medium))
            .foregroundStyle(active ? AMPalette.text : AMPalette.muted).multilineTextAlignment(.center)
            .fixedSize(horizontal: false, vertical: true)
    }
}

// The web player keeps the lyric viewport independent of the fixed header/dock.
// This view uses the same geometry and line-seek behavior; RecordingView keeps its
// separate noninteractive lyric overlay so recording cannot seek accidentally.
struct AMTimedLyrics: View {
    @ObservedObject var player: Player
    let seek: (Double) -> Void
    @AppStorage("anyminus.native.lyricSize") private var lyricSize = 32.0
    @AppStorage("anyminus.native.autoScroll") private var autoScroll = true
    @Environment(\.accessibilityReduceMotion) private var reducedMotion
    @ScaledMetric(relativeTo: .title) private var scale = 1.0
    private var active: Int { player.activeLine ?? -1 }
    private var countdown: Int? {
        guard player.lyrics.indices.contains(active + 1) else { return nil }
        let next = player.lyrics[active + 1]
        if active < 0 { return NativePlayerParity.introCountdown(position: player.position, firstStartMs: next.startMs, rate: player.speed) }
        return NativePlayerParity.interludeCountdown(position: player.position, current: player.lyrics[active], next: next, rate: player.speed)
    }
    private var centerID: Int { countdown == nil ? max(0, active) : -1 }
    private var size: CGFloat { CGFloat(min(40, max(24, lyricSize)) * scale) }
    var body: some View {
        GeometryReader { geo in
            ScrollViewReader { reader in
                ScrollView(showsIndicators: false) {
                    LazyVStack(spacing: 0) {
                        if active < 0, let countdown { countdownRow(countdown) }
                        ForEach(player.lyrics.indices, id: \.self) { i in
                            let line = player.lyrics[i]
                            let current = i == active && countdown == nil
                            let adjacent = (active >= 0 && abs(i-active) <= 1) || (active < 0 && i == 0)
                            Button { seek(Double(line.startMs) / 1000) } label: {
                                Text(line.text)
                                    .font(.system(size: (current || adjacent) ? size : size * 0.75, weight: current ? .bold : .semibold))
                                    .tracking(-0.02 * size).multilineTextAlignment(.center)
                                    .foregroundStyle(current ? AMPalette.text : AMPalette.muted)
                                    .opacity(current ? 1 : adjacent ? 0.83 : 0.62)
                                    .fixedSize(horizontal: false, vertical: true)
                                    .frame(maxWidth: .infinity, minHeight: 44).padding(.vertical, 7).contentShape(Rectangle())
                            }.buttonStyle(.plain).disabled(player.recording).id(i)
                                .accessibilityAddTraits(current ? .isSelected : [])
                            if i == active, let countdown { countdownRow(countdown) }
                        }
                    }.padding(.vertical, max(0, geo.size.height * 0.42))
                }
                .onChange(of: centerID, initial: true) { _, target in
                    guard autoScroll, !player.lyrics.isEmpty else { return }
                    if reducedMotion { reader.scrollTo(target, anchor: .center) }
                    else { withAnimation(.easeInOut(duration: 0.35)) { reader.scrollTo(target, anchor: .center) } }
                }
                .onChange(of: autoScroll) { _, enabled in if enabled { reader.scrollTo(centerID, anchor: .center) } }
                .onChange(of: player.lyrics.count) { _, count in if count > 0 && autoScroll { reader.scrollTo(centerID, anchor: .center) } }
            }
        }.accessibilityElement(children: .contain).accessibilityLabel("Текст песни")
    }
    private func countdownRow(_ value: Int) -> some View {
        Text("\(value)").font(.system(size: size, weight: .bold)).monospacedDigit().foregroundStyle(AMPalette.accent)
            .frame(maxWidth: .infinity, minHeight: 44).padding(.vertical, 7).id(-1).accessibilityLabel("До следующей строки: \(value)")
    }
}

private struct NativeFeedbackContext: Identifiable {
    let id = UUID()
    let track: Track
    let pair: String
    let position: Int?
}

private struct AMNativeFeedbackSheet: View {
    let api: API
    let context: NativeFeedbackContext
    @EnvironmentObject private var session: NativeSession
    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var phase
    @State private var rating = 0
    @State private var reasons: Set<NativeFeedbackReason> = []
    @State private var comment = ""
    @State private var includePosition = false
    @State private var pending: NativeFeedbackBody?
    @State private var flight: Task<Void, Never>?
    @State private var operation = UUID()
    @State private var receipt: Int?
    @State private var failure: String?
    private let ratings = ["Непригодно для караоке", "Петь неудобно", "Заметные ошибки", "Незначительные ошибки", "Идеально"]
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    HStack { Artwork(api: api, track: context.track, size: 52); VStack(alignment: .leading) { Text(context.track.title).font(.headline); Text(context.track.artist).foregroundStyle(AMPalette.muted) }; Spacer() }
                    if let receipt {
                        Label("Спасибо за обратную связь!", systemImage: "checkmark.circle.fill").font(.headline).foregroundStyle(AMPalette.success)
                        Text("Обращение №\(receipt) принято службой поддержки.")
                        Button("Закрыть") { dismiss() }.buttonStyle(AMActionStyle())
                    } else if session.bearer == nil {
                        Text("Для отправки оценки войдите через Telegram.")
                        Button { Task { await session.signIn(api: api) } } label: {
                            if session.busy { ProgressView("Вход…") } else { Text("Войти через Telegram") }
                        }.buttonStyle(AMActionStyle()).disabled(session.busy)
                        if let error = session.error { Text(error).font(.caption).foregroundStyle(AMPalette.muted) }
                    } else {
                        VStack(alignment: .leading, spacing: 10) {
                            Text("Оцените качество караоке").font(.headline)
                            HStack(spacing: 4) {
                                ForEach(1...5, id: \.self) { value in
                                    Button { edited(); rating = value; if value == 5 { reasons.removeAll() } } label: {
                                        Image(systemName: value <= rating ? "star.fill" : "star").font(.title2).frame(minWidth: 44, minHeight: 44)
                                    }.buttonStyle(.plain).accessibilityLabel("\(value) из 5").accessibilityAddTraits(value == rating ? .isSelected : [])
                                }
                            }
                            Text(rating > 0 ? ratings[rating - 1] : "Выберите оценку").foregroundStyle(AMPalette.muted)
                            if (1...4).contains(rating) {
                                Text("Что нужно исправить?").font(.headline)
                                ForEach(NativeFeedbackReason.allCases) { reason in
                                    Toggle(reason.title, isOn: Binding(get: { reasons.contains(reason) }, set: { value in
                                        edited(); if value { reasons.insert(reason) } else { reasons.remove(reason) }
                                    }))
                                }
                            }
                            TextField("Добавить комментарий", text: $comment, axis: .vertical).lineLimit(2...5)
                                .onChange(of: comment) { _, value in
                                    if value.utf16.count > 1000 { comment = String(decoding: value.utf16.prefix(1000), as: UTF16.self) }
                                    edited()
                                }
                            if let position = context.position {
                                Toggle("Приложить позицию песни (\(position / 60000):\(String(format: "%02d", position / 1000 % 60)))", isOn: $includePosition)
                                    .onChange(of: includePosition) { _, _ in edited() }
                            }
                        }.amCard().disabled(flight != nil)
                        if let failure { Text(failure).font(.subheadline).foregroundStyle(AMPalette.muted) }
                        Button(action: submit) {
                            if flight != nil { ProgressView("Отправка…").frame(maxWidth: .infinity) }
                            else { Text("Отправить в поддержку").frame(maxWidth: .infinity) }
                        }.buttonStyle(AMActionStyle()).disabled(rating == 0 || flight != nil || phase != .active)
                        Text("Обращение увидят сотрудники поддержки AnyMinus в Telegram.").font(.caption).foregroundStyle(AMPalette.muted)
                    }
                }.padding(16)
            }.amScreen().navigationTitle("Качество караоке").navigationBarTitleDisplayMode(.inline)
                .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Закрыть") { dismiss() }.disabled(flight != nil) } }
        }
        .interactiveDismissDisabled(flight != nil)
        .onChange(of: session.version) { _, _ in
            cancel(); rating = 0; reasons = []; comment = ""; includePosition = false; pending = nil; receipt = nil; failure = nil
        }
        .onChange(of: phase) { _, value in if value != .active && flight != nil { cancel(); failure = "Отправка не подтверждена. Повторите с теми же данными." } }
        .onDisappear { cancel() }
    }
    private func edited() { guard flight == nil else { return }; pending = nil; failure = nil }
    private func cancel() { operation = UUID(); flight?.cancel(); flight = nil }
    private func submit() {
        guard flight == nil, receipt == nil, phase == .active, let bearer = session.bearer else { return }
        do {
            let report: NativeFeedbackBody
            if let pending { report = pending }
            else { report = try NativeFeedbackBody(trackId: context.track.id, pairId: context.pair, rating: rating, reasons: reasons, comment: comment, positionMs: includePosition ? context.position : nil) }
            pending = report; failure = nil
            let scope = session.version, op = UUID(); operation = op
            flight = Task {
                defer { if operation == op { flight = nil } }
                do {
                    let number = try await api.submitFeedback(report, bearer: bearer)
                    guard !Task.isCancelled, operation == op, session.version == scope, session.bearer != nil else { return }
                    receipt = number; pending = nil
                } catch {
                    guard !Task.isCancelled, operation == op, session.version == scope else { return }
                    if case AppError.http(429) = error { failure = "Слишком много обращений. Попробуйте позже." }
                    else if case AppError.http(404) = error { failure = "Отправка отзывов из iOS пока недоступна на сервере." }
                    else { failure = "Не удалось подтвердить отправку. Повторите с теми же данными или обратитесь в бот поддержки." }
                }
            }
        } catch { failure = error.localizedDescription }
    }
}

struct PlayerScreen: View {
    let api: API
    var openArtist: (String) -> Void = { _ in }
    var openSearch: () -> Void = {}
    @EnvironmentObject private var player: Player
    @EnvironmentObject private var library: Library
    @EnvironmentObject private var session: NativeSession
    @EnvironmentObject private var cloud: NativeCloudLibrary
    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var phase
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.accessibilityReduceTransparency) private var reducedTransparency
    @Environment(\.colorSchemeContrast) private var contrast
    @Environment(\.dynamicTypeSize) private var typeSize
    @AppStorage("anyminus.native.mixerCollapsed") private var mixerCollapsed = false
    @AppStorage("anyminus.native.continuous") private var continuous = false
    @AppStorage("anyminus.native.coverBackground") private var coverBackground = true
    @State private var backgroundBitmap: UIImage?
    @State private var recording = false
    @State private var feedback: NativeFeedbackContext?
    @State private var songInvite: AMSharePayload?
    @State private var dragging = false
    @State private var sliderPosition = 0.0
    @State private var nextTrack: Track?
    @State private var nextLoading = false
    @State private var nextMessage: String?
    @State private var nextEpoch = UUID()
    @State private var visited: [String] = []
    @State private var recommendationContinuation: RecommendationScan?
    @State private var cancelledFinish: UUID?
    @State private var coachSteps: [AMCoachStep] = []
    @State private var coachIndex = 0
    private var coachStep: AMCoachStep? { coachSteps.indices.contains(coachIndex) ? coachSteps[coachIndex] : nil }
    private func startCoach() {
        coachIndex = 0
        coachSteps = AMCoachStep.steps(hasCover: backgroundBitmap != nil, timed: !player.lyrics.isEmpty, next: canRecommend && continuous, video: player.canRecord)
    }
    private func closeCoach() { coachSteps = []; coachIndex = 0 }
    private var canRecommend: Bool { player.bundle != nil && player.hasVocals && player.track?.pair != nil && player.track.map { Contract.validRecommendationID($0.id) } == true && !player.recording && !recording && !player.isOriginal }
    private var finished: Bool { player.bundle != nil && player.duration > 0 && player.position >= player.duration - 0.025 && !player.playing }
    private var autoTrigger: UUID? {
        guard feedback == nil, songInvite == nil, canRecommend, finished, let finish = player.naturalFinish, finish != cancelledFinish,
              NativePlayerParity.canAdvance(enabled: continuous, natural: true, foreground: phase == .active, recording: recording || player.recording, original: player.isOriginal) else { return nil }
        return finish
    }
    private var mixerExpanded: Binding<Bool> { Binding(get: { !mixerCollapsed || coachStep?.expandsMixer == true }, set: { mixerCollapsed = !$0 }) }
    private var ready: Bool { player.bundle != nil && !player.loading }
    var body: some View {
        GeometryReader { geo in
            VStack(spacing: 0) {
                if let track = player.track { trackHeader(track) }
                Rectangle().fill(AMPalette.border).frame(height: 1)
                stage.frame(maxWidth: .infinity, maxHeight: .infinity)
                    .amCoachHighlight(coachStep == .lyrics)
                    .overlay(alignment: .topTrailing) {
                        if ready && !finished && coachStep == nil {
                            AMIconButton(symbol: "questionmark.circle", title: "Подсказки плеера", action: startCoach)
                                .background(AMPalette.card.opacity(0.94), in: Circle())
                        }
                    }
                if ready && !recording && !player.isOriginal, player.bundle?.canonicalTrack?.pair != nil, coachStep == nil {
                    HStack {
                        Spacer()
                        AMIconButton(symbol: "exclamationmark.triangle", title: "Сообщить о проблеме караоке", action: openFeedback)
                    }
                }
                if let step = coachStep {
                    ScrollView {
                        AMPlayerCoachPanel(step: step, index: coachIndex, count: coachSteps.count,
                                           back: { coachIndex = max(0, coachIndex - 1) },
                                           next: { if coachIndex + 1 == coachSteps.count { closeCoach() } else { coachIndex += 1 } }, close: closeCoach)
                    }.frame(maxHeight: max(80, geo.size.height * 0.29))
                }
                Rectangle().fill(AMPalette.border).frame(height: 1)
                if geo.size.height < 500 || typeSize.isAccessibilitySize {
                    ScrollView { dock }.frame(maxHeight: geo.size.height * 0.48)
                } else { dock }
            }.padding(.horizontal, 16).padding(.top, 4).padding(.bottom, 8).frame(maxWidth: 540).frame(maxWidth: .infinity)
        }.background { backgroundView.ignoresSafeArea() }
        .foregroundStyle(AMPalette.text).tint(AMPalette.accent)
        .fullScreenCover(isPresented: $recording) { RecordingView(player: player, api: api) }
        .sheet(item: $feedback) { context in AMNativeFeedbackSheet(api: api, context: context) }
        .sheet(item: $songInvite) { item in AMShareSheet(api: api, item: item) }
        .interactiveDismissDisabled(player.recording || recording)
        .onChange(of: player.track?.id, initial: true) { _, id in
            feedback = nil; songInvite = nil; closeCoach(); cancelNext(); cancelledFinish = nil; recommendationContinuation = nil
            if let id, Contract.validRecommendationID(id) { visited.removeAll { $0 == id }; visited.append(id) }
        }
        .onChange(of: phase) { _, value in if value != .active { cancelNext(); cancelledFinish = player.naturalFinish } }
        .onChange(of: recording) { _, value in if value { closeCoach(); cancelNext(); cancelledFinish = player.naturalFinish } }
        .onChange(of: finished) { _, value in if value { closeCoach() } }
        .onChange(of: continuous) { _, enabled in if !enabled { cancelNext(); cancelledFinish = player.naturalFinish } }
        .task(id: autoTrigger) {
            guard let finish = autoTrigger else { return }
            await fetchNext(open: false)
            guard autoTrigger == finish, let nextTrack, !Task.isCancelled else { return }
            do { try await Task.sleep(nanoseconds: NativePlayerParity.radioDelayNanoseconds) } catch { return }
            guard autoTrigger == finish, !Task.isCancelled else { return }
            openRecommendation(nextTrack)
        }
        .task(id: player.track?.id) {
            backgroundBitmap = nil
            if let track = player.track, track.valid {
                let image = try? await AMArtworkCache.shared.thumbnail(api: api, track: track, pixels: 1024)
                if !Task.isCancelled && player.track?.id == track.id { backgroundBitmap = image }
            }
        }
        .onDisappear { cancelNext() }
    }
    @ViewBuilder private var stage: some View {
        if player.loading {
            VStack(spacing: 10) { ProgressView("Загружаем дорожки…"); Button("Отменить", action: closePlayer).buttonStyle(AMActionStyle(kind: .secondary)) }.frame(maxWidth: .infinity, maxHeight: .infinity)
        } else if let error = player.error, !ready {
            VStack(spacing: 12) {
                Text(error).font(.subheadline).foregroundStyle(AMPalette.muted).multilineTextAlignment(.center)
                if let track = player.track, track.valid { Button("Повторить загрузку дорожек") { player.open(track, api: api) }.buttonStyle(AMActionStyle(kind: .secondary)) }
            }.frame(maxWidth: .infinity, maxHeight: .infinity)
        } else if finished {
            ScrollView { endActions.frame(maxWidth: 360).padding(.vertical, 16).frame(maxWidth: .infinity) }.defaultScrollAnchor(.center)
        } else if !player.lyrics.isEmpty {
            AMTimedLyrics(player: player, seek: seek)
        } else {
            VStack(spacing: 12) {
                Text(player.bundle?.lyricsMessage ?? "Нет синхронизированного текста").font(.subheadline).foregroundStyle(AMPalette.muted).multilineTextAlignment(.center)
                if player.canRetryLyrics {
                    Button { player.retryLyrics(api: api) } label: {
                        if player.lyricsLoading { ProgressView("Загрузка текста…") }
                        else { Text("Повторить загрузку текста") }
                    }.buttonStyle(AMActionStyle(kind: .plain)).disabled(player.lyricsLoading)
                }
                if player.bundle?.lyricsState == .pairChanged, let track = player.track {
                    Button("Открыть обновлённое караоке") { player.open(track, api: api) }.buttonStyle(AMActionStyle(kind: .secondary))
                }
            }.frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }
    private var dock: some View {
        VStack(spacing: 5) {
            timeline
            transport
            AMStudioMixer(player: player, expanded: mixerExpanded, coachStep: coachStep)
            if player.effectiveMusic == 0 && player.effectiveVocals == 0 {
                Button("Звук выключен · Включить музыку") { player.music = 100; player.musicMuted = false }.buttonStyle(AMActionStyle(kind: .plain))
            }
            if !finished, let nextMessage { Text(nextMessage).font(.caption).foregroundStyle(AMPalette.muted) }
            if ready, let error = player.error { Text(error).font(.caption).foregroundStyle(AMPalette.muted) }
        }.padding(.top, 8).disabled(!ready || player.recording).opacity(ready ? 1 : 0).accessibilityHidden(!ready)
    }
    private var backgroundView: some View {
        GeometryReader { geo in
            ZStack {
                AMPalette.base
                if coverBackground && ready && !reducedTransparency && contrast != .increased, let backgroundBitmap {
                    Image(uiImage: backgroundBitmap).resizable().scaledToFill().frame(width: geo.size.width, height: geo.size.height).clipped().blur(radius: 12).scaleEffect(1.08).opacity(0.9)
                    AMPalette.base.opacity(colorScheme == .dark ? 0.43 : 0.58)
                }
            }.clipped()
        }.accessibilityHidden(true).allowsHitTesting(false)
    }
    private func trackHeader(_ track: Track) -> some View {
        HStack(spacing: 2) {
            AMIconButton(symbol: "arrow.left", title: "Назад", action: closePlayer)
            Button { coverBackground.toggle(); cloud.queueAppearance(.init(brightBackground: coverBackground), session: session) } label: { Artwork(api: api, track: track, size: 37) }.buttonStyle(.plain).frame(minWidth: 44, minHeight: 44).accessibilityLabel("Фон из обложки").accessibilityAddTraits(coverBackground ? .isSelected : []).amCoachHighlight(coachStep == .cover)
            VStack(alignment: .leading, spacing: 3) {
                Text(track.title).font(.body.weight(.semibold)).lineLimit(1)
                Button { cancelNext(); player.close(); openArtist(track.artist) } label: { Text(track.artist).font(.caption).foregroundStyle(AMPalette.muted).lineLimit(1) }.buttonStyle(.plain).accessibilityLabel("Открыть артиста: \(track.artist)")
            }.frame(maxWidth: .infinity, alignment: .leading).amCoachHighlight(coachStep == .artist)
            if ready && !finished {
                AMIconButton(symbol: "video", title: "Записать видеокараоке") { cancelNext(); cancelledFinish = player.naturalFinish; player.pause(); recording = true }.disabled(!player.canRecord).amCoachHighlight(coachStep == .video)
            }
        }.padding(.bottom, 8)
    }
    private var timeline: some View {
        VStack(spacing: 0) {
            HStack { Text(time(dragging ? sliderPosition : player.position)); Spacer(); Text(time(player.duration)) }.font(.caption.monospacedDigit()).foregroundStyle(AMPalette.muted)
            Slider(value: Binding(get: { dragging ? sliderPosition : player.position }, set: { if dragging { sliderPosition = $0 } else { seek($0) } }), in: 0...max(0.01, player.duration), onEditingChanged: { editing in if editing { cancelNext(); cancelledFinish = player.naturalFinish; sliderPosition = player.position; dragging = true } else { seek(sliderPosition); dragging = false } }).tint(AMPalette.accent).accessibilityLabel("Позиция песни")
        }
    }
    private var transport: some View {
        GeometryReader { geo in
            let diameter = CGFloat(NativePlayerParity.playDiameter)
            let side = max(0, (geo.size.width - diameter - 8) / 2)
            let nextVisible = canRecommend && continuous && !finished
            let moveShare = nextVisible && side < 132
            HStack(spacing: 4) {
                HStack(spacing: 0) { AMIconButton(symbol: "mic", title: mixerCollapsed ? "Показать микшер" : "Свернуть микшер", selected: !mixerCollapsed) { mixerCollapsed.toggle() }.amCoachHighlight(coachStep == .focus); if moveShare, let track = player.track, track.valid { shareIcon(track) }; Spacer(minLength: 0) }.frame(width: side)
                Button { cancelNext(); cancelledFinish = player.naturalFinish; player.toggle() } label: {
                    Image(systemName: player.playing ? "pause.fill" : "play.fill").font(.system(size: 22, weight: .semibold)).foregroundStyle(AMPalette.onAccent).frame(width: diameter, height: diameter).background(AMPalette.accent, in: Circle())
                }.buttonStyle(.plain).accessibilityLabel(player.playing ? "Пауза" : "Воспроизвести").accessibilityIdentifier("am.player.play").amCoachHighlight(coachStep == .transport)
                HStack(spacing: 0) {
                    Spacer(minLength: 0)
                    if nextVisible { AMIconButton(symbol: "forward.end.fill", title: "Следующее караоке") { Task { await fetchNext(open: true) } }.disabled(nextLoading && nextTrack == nil).amCoachHighlight(coachStep == .next) }
                    if let track = player.track, track.valid { AMFavoriteButton(api: api, track: track); if !moveShare { shareIcon(track) } }
                }.frame(width: side)
            }
        }.frame(height: CGFloat(NativePlayerParity.playDiameter))
    }
    private func shareIcon(_ track: Track) -> some View {
        AMShareButton(api: api, payload: { sharePayload(track, current: true) }) {
            Image(systemName: "square.and.arrow.up").font(.system(size: 18, weight: .medium)).frame(width: 44, height: 44).contentShape(Rectangle())
        }.buttonStyle(.plain).accessibilityLabel("Поделиться песней")
    }
    private var endActions: some View {
        VStack(spacing: 10) {
            Text("Песня закончилась").font(.subheadline).foregroundStyle(AMPalette.muted)
            if canRecommend {
                VStack(spacing: 8) {
                    HStack(spacing: 8) {
                        VStack(alignment: .leading, spacing: 3) {
                            Text("Следующее караоке").font(.caption).foregroundStyle(AMPalette.muted)
                            Text(nextTrack?.title ?? "Выбрать следующую песню").font(.subheadline.weight(.semibold)).lineLimit(2)
                        }
                        Spacer(minLength: 0)
                        AMIconButton(symbol: "forward.end.fill", title: "Далее") { if let nextTrack { openRecommendation(nextTrack) } else { Task { await fetchNext(open: true) } } }.disabled(nextLoading && nextTrack == nil).background(AMPalette.raised, in: RoundedRectangle(cornerRadius: 10))
                    }
                    Toggle("Непрерывное караоке", isOn: $continuous).font(.subheadline)
                    if nextLoading { ProgressView("Ищем следующее караоке…").font(.caption) }
                    if let nextMessage { Text(nextMessage).font(.caption).foregroundStyle(AMPalette.muted) }
                    if nextTrack != nil && autoTrigger != nil { Button("Отменить автопереход") { cancelledFinish = player.naturalFinish; cancelNext() }.buttonStyle(AMActionStyle(kind: .plain)) }
                }.amCard(padding: 10)
            }
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 8) { replayButton; if let track = player.track, track.valid { shareButton(track) } }
                VStack(spacing: 8) { replayButton; if let track = player.track, track.valid { shareButton(track) } }
            }
            if let track = player.track, track.valid {
                Text("Выбрать другую песню исполнителя").font(.headline).multilineTextAlignment(.center)
                Button { cancelNext(); player.close(); openArtist(track.artist) } label: { HStack { Text(track.artist); Spacer(); Image(systemName: "arrow.right") }.frame(maxWidth: .infinity) }.buttonStyle(AMActionStyle(kind: .secondary))
            }
            Button { cancelNext(); player.close(); openSearch() } label: { Label("Перейти в глобальный поиск", systemImage: "magnifyingglass").frame(maxWidth: .infinity) }.buttonStyle(AMActionStyle(kind: .secondary))
        }
    }
    private var replayButton: some View {
        Button { cancelNext(); player.seek(0); player.play() } label: { Label("Спеть песню заново", systemImage: "play.fill").frame(maxWidth: .infinity) }.buttonStyle(AMActionStyle())
    }
    private func shareButton(_ track: Track) -> some View {
        Button {
            guard phase == .active, finished, !recording, !player.recording, !player.isOriginal, player.track?.id == track.id else { return }
            // Freeze the invitation before suspending continuous playback.
            // No pending recommendation can replace the selected song while it is open.
            cancelledFinish = player.naturalFinish; cancelNext()
            songInvite = AMSharePayload(subject: .song(track), promotional: true)
        } label: { Label("Поделиться песней", systemImage: "square.and.arrow.up").frame(maxWidth: .infinity) }.buttonStyle(AMActionStyle(kind: .secondary))
    }
    private func sharePayload(_ track: Track, current: Bool) -> AMSharePayload {
        // Snapshot at tap, not while the sheet is open. End-of-song share is a plain link.
        if !current { return AMSharePayload(subject: .song(track)) }
        return AMSharePayload(subject: .song(track), playback: NativeSharePlayback.snapshot(music: player.music, vocals: player.vocals, musicMuted: player.musicMuted, vocalsMuted: player.vocalsMuted, pitch: player.pitch, speed: player.speed), time: NativeShareLink.time(player.position))
    }
    @MainActor private func openFeedback() {
        guard ready, !player.recording, !player.isOriginal, let track = player.bundle?.canonicalTrack, let pair = track.pair else { return }
        cancelNext(); cancelledFinish = player.naturalFinish
        feedback = NativeFeedbackContext(track: track, pair: pair, position: NativeFeedbackBody.position(player.position, duration: player.duration))
    }
    @MainActor private func seek(_ value: Double) { cancelledFinish = player.naturalFinish; cancelNext(); player.seek(value) }
    @MainActor private func closePlayer() { cancelNext(); player.close(); dismiss() }
    @MainActor private func cancelNext() { nextEpoch = UUID(); nextLoading = false; nextTrack = nil; nextMessage = nil }
    @MainActor private func fetchNext(open: Bool) async {
        guard canRecommend, phase == .active, let track = player.track, !nextLoading else { return }
        if let nextTrack { if open { openRecommendation(nextTrack) }; return }
        let epoch = UUID(); nextEpoch = epoch; nextLoading = true; nextMessage = nil
        defer { if nextEpoch == epoch { nextLoading = false } }
        do {
            let result = try await api.recommendation(after: track.id, excluding: visited, continuation: recommendationContinuation)
            guard nextEpoch == epoch, player.track?.id == track.id, !Task.isCancelled, !player.recording, phase == .active, !recording else { return }
            recommendationContinuation = result.continuation
            nextTrack = result.track
            if let item = result.track { if open { openRecommendation(item) } }
            else { nextMessage = result.continuation == nil ? "Больше готовых рекомендаций нет" : "Не нашли новую песню в этой подборке. Нажмите «Далее», чтобы продолжить поиск." }
        } catch { if nextEpoch == epoch && !Task.isCancelled { nextMessage = error.localizedDescription } }
    }
    @MainActor private func openRecommendation(_ track: Track) {
        guard canRecommend, phase == .active, track.pair != nil, track.lyricsFormat == "LRC", track.id != player.track?.id else { return }
        cancelNext(); player.open(track, api: api)
    }
    private func time(_ t: Double) -> String { let seconds = Int(max(0, t.isFinite ? t : 0)); return String(format: "%d:%02d", seconds / 60, seconds % 60) }
}

// Account data is kept in view memory only, never merged into the guest library.
struct CloudLibraryScreen: View {
    let api: API
    let open: (Track, Bool) -> Void
    let sessionVersion: UUID
    @EnvironmentObject private var session: NativeSession
    @EnvironmentObject private var cloud: NativeCloudLibrary
    private var snapshot: CloudLibrarySnapshot? { cloud.snapshot(session) }
    private var loading: Bool { cloud.busy }
    private var failure: String? { cloud.failure }
    @State private var songs = true
    @State private var editing: CloudLibrarySnapshot?
    private var active: Bool { session.version == sessionVersion && session.bearer != nil }
    var body: some View {
        List {
            if !active { ContentUnavailableView("Сессия завершена", systemImage: "person.crop.circle.badge.xmark") }
            else {
                if loading { ProgressView("Загрузка медиатеки…") }
                if let failure { Text(failure).foregroundStyle(.secondary); Button("Повторить") { Task { await load() } }.disabled(loading) }
                if let value = snapshot {
                    if !value.exists { Text("Облачный профиль ещё не создан. Локальные данные сохранены на устройстве.").foregroundStyle(.secondary)
                        Button("Настроить облачную медиатеку") { editing = value }.disabled(loading)
                    }
                    else {
                        Button { editing = value } label: { Label("Редактировать облачную медиатеку", systemImage: "square.and.pencil") }.disabled(loading)
                        Picker("Раздел", selection: $songs) {
                            Text("Песни · \(value.favorites.count)").tag(true)
                            Text("Плейлисты · \(value.savedPlaylists.count)").tag(false)
                        }.pickerStyle(.segmented)
                        if !songs { Section("Плейлисты") {
                            if value.savedPlaylists.isEmpty { Text("Добавьте подборки в любимое.").foregroundStyle(AMPalette.muted) }
                            ForEach(value.savedPlaylists) { playlist in
                                AMCollectionRow(name: playlist.name, count: playlist.trackIds.count, saved: true, enabled: cloud.editable(session), route: .cloudPlaylist(playlist.id, sessionVersion)) {
                                    Task { _ = await cloud.change(api: api, session: session, expectedScope: sessionVersion) { $0.toggleFavoritePlaylist(playlist.id) } }
                                }
                            }
                        } }
                        if songs { Section("Избранное") {
                            if value.favorites.isEmpty { Text("Избранных песен нет").foregroundStyle(.secondary) }
                            CloudTrackLinks(api: api, ids: value.favorites, sessionVersion: sessionVersion, open: open)
                        } }
                    }
                }
            }
        }
        .amList().navigationTitle("Любимое")
        .sheet(isPresented: Binding(get: { editing != nil }, set: { if !$0 { editing = nil } })) {
            if let base = editing { CloudLibraryEditor(api: api, base: base, sessionVersion: sessionVersion) { editing = nil; if snapshot == nil { Task { await load() } } } }
        }
        .task(id: session.version) { if active && snapshot == nil { await load() } }
        .refreshable { await load() }
        .onChange(of: session.version) { _, _ in editing = nil }
    }
    @MainActor private func load() async { if active { await cloud.reload(api: api, session: session) } }
}
private struct CloudPlaylistScreen: View {
    let api: API
    let playlistID: String
    let sessionVersion: UUID
    let open: (Track, Bool) -> Void
    @EnvironmentObject private var session: NativeSession
    @EnvironmentObject private var cloud: NativeCloudLibrary
    private var current: CloudPlaylist? { cloud.snapshot(session)?.playlists.first { $0.id.caseInsensitiveCompare(playlistID) == .orderedSame } }
    private var active: Bool { session.version == sessionVersion && session.bearer != nil }
    var body: some View {
        List {
            if active, let failure = cloud.failure {
                Text(failure).font(.footnote).foregroundStyle(AMPalette.muted)
                Button("Обновить медиатеку") { Task { await cloud.reload(api: api, session: session) } }.disabled(cloud.busy)
            }
            if active, let current {
                AMCollectionHeader(api: api, name: current.name, ids: current.trackIds, saved: cloud.snapshot(session)?.isFavoritePlaylist(current.id) == true, enabled: cloud.editable(session)) {
                    Task { _ = await cloud.change(api: api, session: session, expectedScope: sessionVersion) { $0.toggleFavoritePlaylist(current.id) } }
                }
                if current.trackIds.isEmpty { Text("Плейлист пуст").foregroundStyle(.secondary) }
                CloudTrackLinks(api: api, ids: current.trackIds, sessionVersion: sessionVersion, open: open)
            } else { Text(active ? "Плейлист недоступен" : "Сессия завершена") }
        }.amList().navigationTitle("Подборка").toolbar(.visible, for: .navigationBar)
    }
}
private struct AMCloudPerformanceHistory: View {
    let api: API
    let sessionVersion: UUID
    let open: (Track, Bool) -> Void
    @EnvironmentObject private var session: NativeSession
    @EnvironmentObject private var cloud: NativeCloudLibrary
    private var active: Bool { session.version == sessionVersion && session.bearer != nil }
    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 8) {
                if active {
                    Text("История аккаунта · только чтение").font(.caption).foregroundStyle(AMPalette.muted)
                    if let history = cloud.snapshot(session)?.history {
                        if history.isEmpty { ContentUnavailableView("Спетых песен пока нет", systemImage: "clock.arrow.circlepath") }
                        else { CloudTrackLinks(api: api, ids: history.map(\.trackId), sessionVersion: sessionVersion, open: open, historyDates: history.map(\.startedAt)) }
                    } else {
                        Text(cloud.failure ?? "Не удалось получить историю аккаунта.").foregroundStyle(AMPalette.muted)
                        Button("Повторить") { Task { await cloud.reload(api: api, session: session) } }.buttonStyle(AMActionStyle(kind: .secondary)).disabled(cloud.busy)
                    }
                } else { ContentUnavailableView("Сессия завершена", systemImage: "person.crop.circle.badge.xmark") }
            }.padding(16).frame(maxWidth: 540).frame(maxWidth: .infinity)
        }.amScreen().navigationTitle("Спето").navigationBarTitleDisplayMode(.inline).toolbar(.visible, for: .navigationBar)
    }
}
private struct CloudTrackLinks: View {
    let api: API
    let ids: [String]
    let sessionVersion: UUID
    let open: (Track, Bool) -> Void
    var historyDates: [Date?]? = nil
    @EnvironmentObject private var session: NativeSession
    @Environment(\.amTabActive) private var tabActive
    @Environment(\.scenePhase) private var phase
    @State private var page = 0
    @State private var tracks: [String: Track] = [:]
    @State private var unavailable = Set<String>()
    @State private var retry = UUID()
    private var active: Bool { session.version == sessionVersion && session.bearer != nil }
    private var pageCount: Int { max(1, (ids.count + 19) / 20) }
    private var currentPage: Int { min(page, pageCount - 1) }
    private var visibleIDs: [String] { Array(ids.dropFirst(currentPage * 20).prefix(20)) }
    private var shouldLoad: Bool { active && tabActive && phase == .active }
    private var key: String { session.version.uuidString + ":" + retry.uuidString + ":" + String(shouldLoad) + ":" + visibleIDs.joined(separator: ",") }
    var body: some View {
        VStack(spacing: 0) {
            if active {
                ForEach(Array(visibleIDs.enumerated()), id: \.offset) { index, id in
                    if let track = tracks[id] {
                        AMTrackCard(api: api, track: track, open: open)
                    } else {
                        NavigationLink {
                            CloudTrackScreen(api: api, id: id, sessionVersion: sessionVersion, open: open)
                        } label: {
                            HStack {
                                if !unavailable.contains(id) { ProgressView() }
                                Text(unavailable.contains(id) ? "Трек №\(id) · повторить" : "Загрузка песни…")
                                Spacer(minLength: 0)
                            }.frame(minHeight: 44)
                        }.buttonStyle(.plain)
                    }
                    if let historyDates, historyDates.indices.contains(currentPage * 20 + index), let date = historyDates[currentPage * 20 + index] {
                        Text(date.formatted(date: .numeric, time: .shortened)).font(.caption).foregroundStyle(AMPalette.muted).padding(.leading, 56).frame(maxWidth: .infinity, alignment: .leading)
                    }
                }
                if !unavailable.isEmpty { Button("Повторить загрузку песен") { retry = UUID() }.buttonStyle(AMActionStyle(kind: .secondary)) }
                if pageCount > 1 {
                    HStack {
                        Button("Назад") { page = max(0, currentPage - 1) }.disabled(currentPage == 0)
                        Spacer(); Text("\(currentPage + 1) / \(pageCount)").font(.caption.monospacedDigit()); Spacer()
                        Button("Далее") { page = min(pageCount - 1, currentPage + 1) }.disabled(currentPage + 1 >= pageCount)
                    }.buttonStyle(.borderless).padding(.vertical, 8)
                }
            }
        }.task(id: key) { await loadPage() }
            .onChange(of: session.version) { _, _ in tracks = [:]; unavailable = []; page = 0 }
            .onChange(of: ids) { _, _ in if page >= pageCount { page = 0 } }
    }
    @MainActor private func loadPage() async {
        guard shouldLoad, let bearer = session.bearer, !Task.isCancelled else { return }
        let requested = visibleIDs
        tracks = tracks.filter { requested.contains($0.key) }; unavailable = []
        var seen = Set<String>()
        for id in requested where seen.insert(id).inserted && tracks[id] == nil {
            guard shouldLoad, !Task.isCancelled, UIApplication.shared.applicationState == .active else { return }
            do {
                let track = try await api.cloudTrack(id: id, bearer: bearer)
                guard shouldLoad, !Task.isCancelled, UIApplication.shared.applicationState == .active else { return }
                tracks[id] = track
            } catch {
                guard shouldLoad, !Task.isCancelled, UIApplication.shared.applicationState == .active else { return }
                if session.bearer == bearer { session.invalidateIfUnauthorized(error) }
                guard active else { return }
                unavailable.insert(id)
                // Stop the page if rate-limited instead of issuing remaining reads.
                if let failure = error as? AppError, case .http(429) = failure { unavailable.formUnion(requested.filter { tracks[$0] == nil }); return }
            }
        }
    }
}
private struct CloudTrackScreen: View {
    let api: API
    let id: String
    let sessionVersion: UUID
    let open: (Track, Bool) -> Void
    @EnvironmentObject private var session: NativeSession
    @State private var track: Track?
    @State private var error: String?
    @State private var retry = UUID()
    private var active: Bool { session.version == sessionVersion && session.bearer != nil }
    var body: some View {
        Group {
            if !active { ContentUnavailableView("Сессия завершена", systemImage: "person.crop.circle") }
            else if let track { TrackDetail(api: api, track: track, open: open) }
            else if let error { VStack { Text(error); Button("Повторить") { retry = UUID() } }.padding() }
            else { ProgressView("Загрузка песни…") }
        }
        .task(id: retry) {
            guard active, let bearer = session.bearer else { return }
            error = nil
            do {
                let result = try await api.cloudTrack(id: id, bearer: bearer)
                guard active, !Task.isCancelled else { return }; track = result
            } catch {
                guard active, !Task.isCancelled else { return }
                session.invalidateIfUnauthorized(error); self.error = error.localizedDescription
            }
        }
        .onChange(of: session.version) { _, _ in track = nil; error = nil }
    }
}


// Explicit, batched cloud changes: the user sees the server revision and saves once.
private struct CloudLibraryEditor: View {
    let api: API
    let base: CloudLibrarySnapshot
    let sessionVersion: UUID
    let saved: () -> Void
    @EnvironmentObject private var session: NativeSession
    @EnvironmentObject private var cloud: NativeCloudLibrary
    @EnvironmentObject private var library: Library
    @Environment(\.dismiss) private var dismiss
    @State private var draft: CloudLibraryDraft
    @State private var search = ""
    @State private var matches: [Track] = []
    @State private var searchError: String?
    @State private var newName = ""
    @State private var target = ""
    @State private var saving = false
    @State private var failure: String?
    @State private var conflict = false
    @State private var confirmDiscard = false
    @State private var confirmImport = false
    init(api: API, base: CloudLibrarySnapshot, sessionVersion: UUID, saved: @escaping () -> Void) {
        self.api = api; self.base = base; self.sessionVersion = sessionVersion; self.saved = saved
        _draft = State(initialValue: CloudLibraryDraft(base))
    }
    private var active: Bool { session.version == sessionVersion && session.bearer != nil }
    private var changed: Bool { !base.exists || draft != CloudLibraryDraft(base) }
    var body: some View {
        NavigationStack {
            Form {
                if !active { Text("Сессия завершена. Изменения не отправляются.") }
                else {
                    Section {
                        if !base.exists {
                            Text("Создайте облачную медиатеку. Локальная копия останется на устройстве.")
                            Button("Импортировать локальную медиатеку") { confirmImport = true }.disabled(saving || conflict)
                        } else { Text("Ревизия \(base.revision). Изменения отправляются только по кнопке «Сохранить».") }
                        if let failure { Text(failure).foregroundStyle(.secondary) }
                        if conflict {
                            Text("Другой клиент изменил медиатеку. Ваш черновик не отправлен повторно. Закройте редактор и откройте актуальную версию; при необходимости повторите изменения.").foregroundStyle(.secondary)
                            Button("Загрузить актуальную версию", role: .destructive) { confirmDiscard = true }
                        }
                    }
                    Group {
                        searchSection
                        favoriteSection
                        playlistSection
                    }.disabled(saving || conflict)
                }
            }
            .amList().navigationTitle("Облачная медиатека")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Закрыть") { if changed && active { confirmDiscard = true } else { dismiss() } }.disabled(saving) }
                ToolbarItem(placement: .confirmationAction) { Button(saving ? "Сохранение…" : "Сохранить") { Task { await save() } }.disabled(!active || saving || cloud.busy || conflict || !changed || !draft.valid) }
            }
            .interactiveDismissDisabled(saving || (changed && active))
            .confirmationDialog("Закрыть без сохранения?", isPresented: $confirmDiscard, titleVisibility: .visible) {
                Button("Закрыть и обновить", role: .destructive) { saved(); dismiss() }
                Button("Отмена", role: .cancel) {}
            }
            .confirmationDialog("Заменить черновик локальной медиатекой?", isPresented: $confirmImport, titleVisibility: .visible) {
                Button("Импортировать") { do { draft = try CloudLibraryDraft(guest: library.data); target = ""; failure = nil } catch { failure = "Локальная медиатека превышает ограничения сервера. Исправьте названия и попробуйте снова." } }
                Button("Отмена", role: .cancel) {}
            }
            .task(id: search) { await lookup() }
            .onChange(of: session.version) { _, _ in matches = []; searchError = nil }
        }
    }
    private var searchSection: some View {
        Section("Добавить песню") {
            Picker("Добавить в", selection: $target) {
                Text("Избранное").tag("")
                ForEach(draft.playlists) { playlist in Text(playlist.name).tag(playlist.id) }
            }
            TextField("Название или исполнитель", text: $search)
            if let searchError { Text(searchError).font(.footnote).foregroundStyle(.secondary) }
            ForEach(matches) { track in
                Button { draft.add(track.id, to: target) } label: {
                    HStack { VStack(alignment: .leading) { Text(track.title); Text(track.artist).font(.caption).foregroundStyle(.secondary) }; Spacer(); Image(systemName: "plus.circle") }
                }.buttonStyle(.plain)
            }
        }
    }
    private var favoriteSection: some View {
        Section("Избранное") {
            if draft.favorites.isEmpty { Text("Нет песен").foregroundStyle(.secondary) }
            ForEach(draft.favorites.indices, id: \.self) { i in
                Text("Трек №\(draft.favorites[i])")
            }.onDelete { draft.favorites.remove(atOffsets: $0) }.onMove { draft.favorites.move(fromOffsets: $0, toOffset: $1) }
        }
    }
    private var playlistSection: some View {
        Section("Плейлисты") {
            HStack { TextField("Название плейлиста", text: $newName); Button("Создать") { do { try draft.createPlaylist(newName); newName = ""; failure = nil } catch { failure = "Название должно содержать 1–60 символов." } }.buttonStyle(.borderless) }
            ForEach($draft.playlists) { $playlist in
                DisclosureGroup {
                    TextField("Название", text: $playlist.name)
                    ForEach(playlist.trackIds.indices, id: \.self) { i in Text("Трек №\(playlist.trackIds[i])") }
                        .onDelete { playlist.trackIds.remove(atOffsets: $0) }
                        .onMove { playlist.trackIds.move(fromOffsets: $0, toOffset: $1) }
                    Button(role: .destructive) { let id = playlist.id; if target == id { target = "" }; draft.removePlaylist(id) } label: { Label("Удалить плейлист", systemImage: "trash") }
                } label: {
                    HStack { Text(playlist.name); Spacer(); Button { draft.toggleFavoritePlaylist(playlist.id) } label: { Image(systemName: draft.favoritePlaylists.contains(where: { $0.caseInsensitiveCompare(playlist.id) == .orderedSame }) ? "heart.fill" : "heart") }.buttonStyle(.borderless).accessibilityLabel("Избранный плейлист") }
                }
            }
            EditButton()
        }
    }
    @MainActor private func lookup() async {
        let value = search.trimmingCharacters(in: .whitespacesAndNewlines); matches = []; searchError = nil
        guard active, (2...200).contains(value.utf16.count) else { return }
        do {
            try await Task.sleep(nanoseconds: 350_000_000)
            let result = try await api.search(value)
            guard active, !Task.isCancelled, search.trimmingCharacters(in: .whitespacesAndNewlines) == value else { return }
            matches = result.validItems
        } catch { guard active, !Task.isCancelled, search.trimmingCharacters(in: .whitespacesAndNewlines) == value else { return }; searchError = error.localizedDescription }
    }
    @MainActor private func save() async {
        guard active, session.bearer != nil, !saving, !cloud.busy, !conflict else { return }
        saving = true; failure = nil; defer { saving = false }
        do {
            let accepted = try await cloud.save(draft, base: base, api: api, session: session)
            guard active, !Task.isCancelled else { return }
            if accepted { saved(); dismiss() }
            else { conflict = true }
        } catch {
            guard active, !Task.isCancelled else { return }
            failure = error.localizedDescription
        }
    }
}
