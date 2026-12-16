import Foundation
import CoreFoundation

struct KaraokeStatus: Codable, Hashable {
    var state: String?
    var pairOperationId: String?
    var karaokeAvailable: Bool?
    var karaokeUnavailableReason: String?
    var externalLyricsEligible: Bool?
}
struct ArtistCredit: Codable, Hashable, Identifiable {
    let author_id: String
    let name: String
    var id: String { author_id }
    var valid: Bool { Contract.validID(id) && !name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && name.utf16.count <= 512 }
    static func validated(_ items: [ArtistCredit]?) -> [ArtistCredit] {
        var seen = Set<String>()
        return (items ?? []).prefix(20).filter { $0.valid && seen.insert($0.id).inserted }
    }
}
struct Track: Codable, Identifiable, Hashable {
    let providerTrackId: String
    let title: String
    let artist: String
    var pairOperationId: String? = nil
    var karaokeAvailable: Bool? = nil
    var karaokeStatus: KaraokeStatus? = nil
    var durationSeconds: Double? = nil
    var durationMs: Double? = nil
    var lyricsFormat: String? = nil
    var artistCredits: [ArtistCredit]? = nil
    var providerLyricsFormat: String? = nil
    var externalLyricsEligible: Bool? = nil
    var karaokeUnavailableReason: String? = nil
    var credits: [ArtistCredit] { ArtistCredit.validated(artistCredits) }
    var unavailableReason: String? { karaokeUnavailableReason ?? karaokeStatus?.karaokeUnavailableReason }
    var externalLyricsAllowed: Bool { externalLyricsEligible == true || karaokeStatus?.externalLyricsEligible == true }
    var id: String { providerTrackId }
    var pair: String? {
        guard karaokeAvailable != false, karaokeStatus?.karaokeAvailable != false else { return nil }
        let value = pairOperationId ?? (karaokeStatus?.state == "ready" ? karaokeStatus?.pairOperationId : nil)
        return value.flatMap { Contract.validPair($0) ? $0 : nil }
    }
    var valid: Bool { Contract.validID(id) && !title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && !artist.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
}
struct CatalogPage: Decodable {
    let items: [Track]
    let nextCursor: String?
    let catalogOnly: Bool?
    var schemaVersion: Int? = nil
    var artists: [ArtistCredit]? = nil
    var artistId: String? = nil
    var validArtists: [ArtistCredit] { ArtistCredit.validated(artists) }
    var validItems: [Track] { var seen = Set<String>(); return items.filter { $0.valid && seen.insert($0.id).inserted } }
}
struct TrackArtistReceipt: Decodable {
    let providerTrackId: String
    let artistCredits: [ArtistCredit]
}
struct TrackArtistPage: Decodable {
    let items: [TrackArtistReceipt]
    func validated(for ids: [String]) throws -> [String: [ArtistCredit]] {
        let allowed = Set(ids)
        guard ids.count <= 20, !ids.isEmpty, ids.allSatisfy(Contract.validID), items.count <= ids.count else { throw AppError.invalidResponse }
        var result: [String: [ArtistCredit]] = [:]
        for item in items {
            guard allowed.contains(item.providerTrackId), result[item.providerTrackId] == nil else { throw AppError.invalidResponse }
            result[item.providerTrackId] = ArtistCredit.validated(item.artistCredits)
        }
        return result
    }
}
struct PlaybackReceipt: Decodable {
    let pairOperationId: String
    let durationSeconds: Double
    let instrumental: String
    let vocals: String
    let mediaTicket: String?
    let mediaTicketExpiresIn: Int?
    func validatedTicket(for pair: String) throws -> String {
        guard pairOperationId == pair, Contract.validPair(pair), durationSeconds.isFinite,
              durationSeconds > 0, durationSeconds <= 900,
              let mediaTicket, Contract.validTicket(mediaTicket),
              let mediaTicketExpiresIn, (1...300).contains(mediaTicketExpiresIn) else { throw AppError.invalidResponse }
        return mediaTicket
    }
}
struct LyricLine: Codable, Hashable, Identifiable {
    let text: String
    let startMs: Int
    var endMs: Int? = nil
    var startOrigin: String? = nil
    var id: String { "\(startMs):\(text)" }
}
struct LyricsPayload: Decodable {
    let state: String
    let format: String
    let timing: String?
    let timingOrigin: String?
    let lines: [LyricLine]
    let text: String?
    let source: String?
    let reviewRequired: Bool?
    let modelRevision: String?
    let sourceBaseHash: String?
    let generatedWithoutSdkText: Bool?
    let sdkLyricsFormatAtGeneration: String?
    let generatedResultId: String?
    let reviewState: String?
    let feedbackRequired: Bool?
    let asrRevision: String?
    func verified(duration: Double) -> [LyricLine] {
        guard state == "available", format == "LRC", timing == "line", feedbackRequired != true, duration.isFinite, duration > 0, duration <= 900, lines.count <= 1000 else { return [] }
        let limit = Int(duration * 1000)
        if timingOrigin == "aligned" || timingOrigin == "community" {
            let generated = ["asr", "external"].contains(source ?? "") && generatedWithoutSdkText == true && sdkLyricsFormatAtGeneration == "NONE" && Contract.validPair(generatedResultId ?? "") && ["works", "reported", "unreviewed", "recheck_pending"].contains(reviewState ?? "") && feedbackRequired != nil && (source != "asr" || Contract.hex(asrRevision, count: 40))
            // Generated lyrics that require feedback are intentionally not offered until native feedback is integrated.
            guard feedbackRequired != true, (source == "yandex" || generated), reviewRequired == true, Contract.hex(modelRevision, count: 40), Contract.hex(sourceBaseHash, count: 64), let text else { return [] }
            if timingOrigin == "community" {
                guard ["works", "reported"].contains(reviewState ?? ""), Contract.validPair(generatedResultId ?? ""), generated || (source == "yandex" && sdkLyricsFormatAtGeneration == "TEXT" && generatedWithoutSdkText == false && feedbackRequired == false) else { return [] }
            }
            let sourceLines = text.trimmingCharacters(in: .whitespacesAndNewlines).components(separatedBy: .newlines).filter { !$0.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
            guard sourceLines.count == lines.count else { return [] }
            var previous = -1
            for (index, line) in lines.enumerated() {
                guard line.text == sourceLines[index], line.startOrigin == timingOrigin, line.endMs == nil, line.startMs > previous, line.startMs < limit else { return [] }
                previous = line.startMs
            }
            return lines
        }
        return lines.filter { $0.startOrigin == "source" && $0.startMs >= 0 && $0.startMs < limit && !$0.text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }.map { line in
            var copy = line
            copy.endMs = line.endMs.flatMap { $0 >= line.startMs ? min($0, limit) : nil }
            return copy
        }.sorted { $0.startMs < $1.startMs }
    }
}
// Match the currently published lyric contract: legacy TEXT is a source
// awaiting alignment, never a playable untimed mode. Do not invent timing.
enum NativeLyricsState: Equatable {
    case available, absent, pendingAlignment, review, unavailable, pairChanged
    var message: String? {
        switch self {
        case .available: return nil
        case .absent: return "У песни нет текста"
        case .pendingAlignment: return "Текст ещё синхронизируется"
        case .review: return "Текст ожидает проверки качества"
        case .unavailable: return "Текст временно недоступен"
        case .pairChanged: return "Караоке обновилось. Откройте песню заново."
        }
    }
    var retryable: Bool { self == .pendingAlignment || self == .review || self == .unavailable }
}
struct NativeLyricsPresentation: Equatable {
    var lines: [LyricLine]
    var state: NativeLyricsState
    init(payload: LyricsPayload, duration: Double) {
        lines = payload.verified(duration: duration)
        if !lines.isEmpty { state = .available }
        else if payload.state == "absent" && ["LRC", "TEXT"].contains(payload.format) { state = .absent }
        else if payload.state == "available" && payload.format == "TEXT" && payload.text?.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty == false { state = .pendingAlignment }
        else if payload.feedbackRequired == true { state = .review }
        else { state = .unavailable }
    }
    init(state: NativeLyricsState) { self.state = state; lines = [] }
    static func failure(_ error: Error) -> NativeLyricsPresentation {
        if let appError = error as? AppError {
            switch appError {
            case .lyricsReview: return .init(state: .review)
            case .staleMedia: return .init(state: .pairChanged)
            default: break
            }
        }
        return .init(state: .unavailable)
    }
}
enum Contract {
    static let nativeCatalog = "/v1/native/catalog"
    static func validTicket(_ value: String) -> Bool {
        value.utf8.count <= 8192 && value.range(of: #"^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]+$"#, options: .regularExpression) != nil
    }
    static func validID(_ value: String) -> Bool { (1...20).contains(value.utf8.count) && value.utf8.allSatisfy { (48...57).contains($0) } }
    static func validPair(_ value: String) -> Bool { value.range(of: "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89aAbB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$", options: .regularExpression) != nil }
    static func hex(_ value: String?, count: Int) -> Bool { guard let value else { return false }; return value.utf8.count == count && value.utf8.allSatisfy { (48...57).contains($0) || (97...102).contains($0) } }
    static func origin(_ url: URL) -> Bool { url.scheme == "https" && url.host != nil && url.user == nil && url.password == nil && url.query == nil && url.fragment == nil && (url.path.isEmpty || url.path == "/") }
    static func endpoint(_ origin: URL, path: String, query: [URLQueryItem] = []) throws -> URL {
        guard self.origin(origin), path.hasPrefix("/"), !path.hasPrefix("//"), var c = URLComponents(url: origin, resolvingAgainstBaseURL: false) else { throw AppError.configuration }
        c.path = path; c.queryItems = query.isEmpty ? nil : query
        guard let url = c.url else { throw AppError.configuration }; return url
    }
    static func media(_ origin: URL, pair: String, role: String, supplied: String) throws -> URL {
        guard validPair(pair), ["instrumental", "vocals", "lyrics"].contains(role), let candidate = URL(string: supplied, relativeTo: origin)?.absoluteURL else { throw AppError.invalidResponse }
        let expected = try endpoint(origin, path: "\(nativeCatalog)/media/\(pair)/\(role)")
        guard candidate == expected, candidate.user == nil, candidate.password == nil else { throw AppError.invalidResponse }; return expected
    }
    static func validRecommendationID(_ value: String) -> Bool { validID(value) && value.first != "0" }
    static func validRadioCursor(_ value: String) -> Bool { (1...128).contains(value.utf8.count) && base64URL(value) }
    static func recommendation(_ origin: URL, trackID: String, excluding: [String], cursor: String? = nil) throws -> URL {
        guard validRecommendationID(trackID), cursor.map(validRadioCursor) ?? true else { throw AppError.invalidQuery }
        var seen = Set<String>()
        let excluded = excluding.reversed().filter { validRecommendationID($0) && $0 != trackID && seen.insert($0).inserted }.prefix(30)
        var query = [URLQueryItem(name: "trackId", value: trackID), URLQueryItem(name: "limit", value: "20")]
        if !excluded.isEmpty { query.append(.init(name: "exclude", value: excluded.joined(separator: ","))) }
        if let cursor { query.append(.init(name: "cursor", value: cursor)) }
        return try endpoint(origin, path: "/v1/karaoke/recommendations", query: query)
    }
    static func nextReady(_ page: CatalogPage, after trackID: String, excluding: [String]) throws -> Track? {
        guard page.schemaVersion == 1, page.items.count <= 20, page.nextCursor.map(validRadioCursor) ?? true else { throw AppError.invalidResponse }
        let excluded = Set(excluding + [trackID])
        return page.validItems.first { validRecommendationID($0.id) && !excluded.contains($0.id) && $0.karaokeAvailable == true && $0.pair != nil && $0.lyricsFormat == "LRC" }
    }
    static func artistPopular(_ origin: URL, name: String, artistID: String?, cursor: String?) throws -> URL {
        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty, trimmed.utf16.count <= 200, artistID.map(validID) ?? true,
              cursor.map({ artistID != nil && ["20", "40", "60", "80"].contains($0) }) ?? true else { throw AppError.invalidQuery }
        var query = [URLQueryItem(name: artistID == nil ? "name" : "artistId", value: artistID ?? trimmed)]
        if let cursor { query.append(.init(name: "cursor", value: cursor)) }
        return try endpoint(origin, path: "/demo/artists/popular", query: query)
    }
    static func validatedArtistPage(_ page: CatalogPage, expectedID: String?, cursor: String?) throws -> CatalogPage {
        guard page.schemaVersion == 1, let id = page.artistId, validID(id), expectedID.map({ $0 == id }) ?? true, page.items.count <= 20 else { throw AppError.invalidResponse }
        if let next = page.nextCursor {
            guard ["20", "40", "60", "80"].contains(next), Int(next) == (Int(cursor ?? "0") ?? 0) + 20 else { throw AppError.invalidResponse }
        }
        return page
    }
    static func search(_ origin: URL, query: String) throws -> URL {
        let q = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard (2...200).contains(q.utf16.count) else { throw AppError.invalidQuery }
        return try endpoint(origin, path: "/demo/search", query: [.init(name: "q", value: q), .init(name: "limit", value: "15")])
    }
}
// Cursor and exclusions belong to the same ranked traversal. Keep all visited
// identities for local rejection even though the server accepts only 30.
struct RecommendationScan: Equatable {
    let trackID: String
    let excluding: [String]
    private(set) var cursor: String?
    private(set) var seen = Set<String>()
    init(trackID: String, excluding: [String]) { self.trackID = trackID; self.excluding = excluding }
    mutating func accept(_ page: CatalogPage) throws -> Track? {
        let track = try Contract.nextReady(page, after: trackID, excluding: excluding)
        if let next = page.nextCursor {
            guard next != cursor, seen.insert(next).inserted else { throw AppError.invalidResponse }
        }
        cursor = page.nextCursor
        return track
    }
}
struct RecommendationResult {
    let track: Track?
    let continuation: RecommendationScan?
}
struct NativeLoginStart: Decodable {
    let url: String
    let state: String
    let expiresIn: Int
    func authorizationURL(challenge: String, origin: URL) throws -> URL {
        guard Contract.validState(state), (1...600).contains(expiresIn),
              challenge.count == 43, Contract.base64URL(challenge),
              let c = URLComponents(string: url), c.scheme == "https", c.host == "oauth.telegram.org", c.port == nil,
              c.user == nil, c.password == nil, c.path == "/auth", c.fragment == nil, let q = c.queryItems, q.count == 7,
              Set(q.map(\.name)).count == 7, let target = c.url else { throw AppError.invalidResponse }
        let values = Dictionary(uniqueKeysWithValues: q.map { ($0.name, $0.value ?? "") })
        let callback = try Contract.endpoint(origin, path: Contract.nativeAuth + "/callback")
        guard Contract.validID(values["client_id"] ?? ""), values["redirect_uri"] == callback.absoluteString,
              values["response_type"] == "code", values["scope"] == "openid profile", values["state"] == state,
              values["code_challenge"] == challenge, values["code_challenge_method"] == "S256" else { throw AppError.invalidResponse }
        return target
    }
}
struct NativeAccess: Decodable {
    let accessToken: String
    let tokenType: String
    let expiresIn: Int
    let name: String
    func validated() throws -> NativeAccess {
        let parts = accessToken.split(separator: ".", omittingEmptySubsequences: false)
        guard tokenType == "Bearer", (1...1800).contains(expiresIn), accessToken.utf8.count <= 8192,
              parts.count == 3, parts.allSatisfy({ Contract.base64URL(String($0)) }), !name.isEmpty, name.count <= 100 else { throw AppError.invalidResponse }
        return self
    }
}
struct NativeRenewalGrant: Decodable {
    let renewalToken: String
    let expiresIn: Int
    var revocable: Bool? = nil
    func validated() throws -> Self {
        guard (1...2_592_000).contains(expiresIn), Contract.validRenewalToken(renewalToken) else { throw AppError.invalidResponse }; return self
    }
}
struct NativeRevocationReceipt: Decodable {
    let revoked: Bool
    func validated() throws {
        guard revoked else { throw AppError.invalidResponse }
    }
}
struct NativeRenewedAccess: Decodable {
    let accessToken: String
    let tokenType: String
    let expiresIn: Int
    func access(name: String) throws -> NativeAccess {
        try NativeAccess(accessToken: accessToken, tokenType: tokenType, expiresIn: expiresIn, name: name).validated()
    }
}
struct NativeDeviceRecord: Codable, Equatable {
    let origin: String
    let name: String
    let renewalToken: String
    let privateKey: Data
    let expiresAt: TimeInterval
    var revocable: Bool? = nil
    func valid(for origin: URL, now: Date) -> Bool {
        self.origin == origin.absoluteString && Contract.origin(origin) && !name.isEmpty && name.count <= 100 && Contract.validRenewalToken(renewalToken) && privateKey.count == 32 && expiresAt.isFinite && expiresAt > now.timeIntervalSince1970 && expiresAt - now.timeIntervalSince1970 <= 2_592_000
    }
}
extension Contract {
    static func validRenewalToken(_ value: String) -> Bool {
        let parts = value.split(separator: ".", omittingEmptySubsequences: false)
        return value.utf8.count <= 4096 && parts.count == 3 && parts.allSatisfy { base64URL(String($0)) }
    }
    static func nativeRenewProofMessage(token: String, at: Int) throws -> Data {
        try nativeDeviceProofMessage(token: token, at: at, revoke: false)
    }
    static func nativeRevokeProofMessage(token: String, at: Int) throws -> Data {
        try nativeDeviceProofMessage(token: token, at: at, revoke: true)
    }
    private static func nativeDeviceProofMessage(token: String, at: Int, revoke: Bool) throws -> Data {
        guard validRenewalToken(token), at > 0 else { throw AppError.invalidResponse }
        let prefix = revoke ? "anyminus-native-revoke-v1" : "anyminus-native-renew-v1"
        return Data("\(prefix)\n\(token)\n\(at)".utf8)
    }
}
struct NativeJob: Decodable, Equatable {
    enum State: String, Decodable { case none, queued, running, ready, failed }
    let state: State
    let jobId: String?
    let pairOperationId: String?
    let karaokeAvailable: Bool?
    let retryable: Bool?
    let stage: String?
    let processingStarted: Bool?
    let lyricsPreparationState: String?
    var lyricsFormat: String? = nil
    var karaokeUnavailableReason: String? = nil
    var active: Bool { state == .queued || state == .running }
    var retryID: String? { guard state == .failed, retryable == true, let jobId, Contract.validPair(jobId) else { return nil }; return jobId }
    var text: String {
        switch state {
        case .none: return "Караоке ещё не создано"
        case .queued: return "В очереди на создание"
        case .running: return stage == "publishing" ? "Публикация караоке" : "Караоке создаётся"
        case .ready: return karaokeAvailable == false ? "Текст ещё не готов к воспроизведению" : "Караоке готово"
        case .failed: return "Создание не завершено"
        }
    }
}
struct NativeCreateRequest: Encodable {
    let providerTrackId: String
    let title: String
    let artist: String
    let durationMs: Int
    init(track: Track) throws {
        let title = track.title.trimmingCharacters(in: .whitespacesAndNewlines), artist = track.artist.trimmingCharacters(in: .whitespacesAndNewlines)
        let raw = track.durationMs ?? (track.durationSeconds.map { $0 * 1000 }) ?? 0
        guard Contract.validID(track.id), (1...512).contains(title.utf16.count), artist.utf16.count <= 512,
              raw.isFinite, raw >= 1000, raw <= 900000, raw.rounded() == raw else { throw AppError.invalidResponse }
        self.providerTrackId = track.id; self.title = title; self.artist = artist; self.durationMs = Int(raw)
    }
}
extension Contract {
    static let nativeAuth = "/v1/native/auth/telegram"
    static let nativeKaraoke = "/v1/native/karaoke"
    static func base64URL(_ text: String) -> Bool {
        !text.isEmpty && text.utf8.allSatisfy { (65...90).contains($0) || (97...122).contains($0) || (48...57).contains($0) || $0 == 45 || $0 == 95 }
    }
    static func validState(_ text: String) -> Bool { text.utf8.count == 48 && base64URL(text) }
    static func loginCode(_ callback: URL, state: String) throws -> String {
        guard validState(state), let c = URLComponents(url: callback, resolvingAgainstBaseURL: false), c.scheme == "anyminus-native", c.host == "telegram-login",
              c.path.isEmpty, c.port == nil, c.user == nil, c.password == nil, c.fragment == nil, let items = c.queryItems,
              items.count == 2, Set(items.map(\.name)).count == 2, items.first(where: { $0.name == "state" })?.value == state else { throw AppError.invalidResponse }
        if items.first(where: { $0.name == "error" })?.value == "access_denied" { throw AppError.loginCancelled }
        guard let code = items.first(where: { $0.name == "code" })?.value, !code.isEmpty, code.utf8.count <= 2048 else { throw AppError.invalidResponse }
        return code
    }
}
private struct APIErrorEnvelope: Decodable {
    struct Detail: Decodable { let code: String }
    let error: Detail
}

enum AppError: LocalizedError {
    static func conflictResponse(_ data: Data) -> AppError {
        switch (try? JSONDecoder().decode(APIErrorEnvelope.self, from: data))?.error.code {
        case "karaoke_generation_paused": return .generationPaused
        case "lyrics_quality_review": return .lyricsReview
        case "username_taken": return .usernameTaken
        default: return .http(409)
        }
    }
    case usernameTaken, configuration, invalidQuery, invalidResponse, tooLarge, http(Int), nativeMediaUnavailable, nativeAuthUnavailable, loginCancelled, sessionExpired, generationPaused, lyricsReview, staleMedia, incompatibleAudio, permission, noPair, unsupportedRecording
    var errorDescription: String? {
        switch self {
        case .usernameTaken: return "Имя пользователя уже занято. Выберите другое."
        case .configuration: return "Сервер не настроен."
        case .invalidQuery: return "Введите от 2 до 200 символов."
        case .invalidResponse: return "Не удалось проверить ответ сервера."
        case .tooLarge: return "Превышен допустимый размер файла."
        case .nativeAuthUnavailable: return "Нативный вход ещё не активирован на сервере. Гостевой режим доступен."
        case .loginCancelled: return "Вход отменён."
        case .sessionExpired: return "Сессия истекла. Войдите снова."
        case .generationPaused: return "Создание караоке временно остановлено на сервере."
        case .lyricsReview: return "Текст песни ожидает проверки или подготовки."
        case .staleMedia: return "Караоке обновилось. Откройте песню заново."
        case .nativeMediaUnavailable: return "Нативная выдача караоке ещё не активирована либо готовая пара недоступна на сервере."
        case .http(401), .http(403): return "Сервер не разрешил доступ нативному клиенту."
        case .http(409): return "Караоке пока не готово к воспроизведению."
        case .http(429): return "Слишком много запросов. Повторите позже."
        case .http(let code): return "Сервер вернул HTTP \(code)."
        case .incompatibleAudio: return "Длительности или форматы дорожек не совпадают."
        case .permission: return "Разрешите доступ к камере и микрофону в настройках iPhone."
        case .noPair: return "Для этой песни нет готовых дорожек."
        case .unsupportedRecording: return "Запись недоступна для текущего источника или настроек воспроизведения."
        }
    }
}
struct Playlist: Codable, Identifiable { var id = UUID(); var name: String; var tracks: [Track] = [] }
struct NativePerformance: Codable, Equatable, Identifiable {
    var id = UUID()
    let track: Track
    let startedAt: Date
}
// An occurrence starts on successful karaoke playback, not on catalog selection,
// pause/resume or a seek within the same occurrence. Original/local audio is excluded.
struct NativePerformanceGate {
    private var recorded = false
    mutating func reset() { recorded = false }
    mutating func start(track: Track?, original: Bool, now: Date = Date()) -> NativePerformance? {
        guard !recorded, !original, let track, track.valid, track.pair != nil else { return nil }
        recorded = true
        return NativePerformance(track: track, startedAt: now)
    }
}
struct LibraryData: Codable {
    var favorites: [Track] = []
    var playlists: [Playlist] = []
    var performances: [NativePerformance] = []
    private(set) var favoritePlaylists: [UUID] = []
    init(favorites: [Track] = [], playlists: [Playlist] = [], performances: [NativePerformance] = [], favoritePlaylists: [UUID] = []) {
        self.favorites = favorites; self.playlists = playlists; self.performances = performances
        self.favoritePlaylists = Self.validFavorites(favoritePlaylists, playlists: playlists)
    }
    private enum CodingKeys: String, CodingKey { case favorites, playlists, performances, favoritePlaylists }
    init(from decoder: Decoder) throws {
        let values = try decoder.container(keyedBy: CodingKeys.self)
        favorites = try values.decode([Track].self, forKey: .favorites)
        playlists = try values.decode([Playlist].self, forKey: .playlists)
        performances = try values.decodeIfPresent([NativePerformance].self, forKey: .performances) ?? []
        favoritePlaylists = Self.validFavorites(try values.decodeIfPresent([UUID].self, forKey: .favoritePlaylists) ?? [], playlists: playlists)
    }
    private static func validFavorites(_ ids: [UUID], playlists: [Playlist]) -> [UUID] {
        let allowed = Set(playlists.map(\.id)); var seen = Set<UUID>()
        return Array(ids.filter { allowed.contains($0) && seen.insert($0).inserted }.prefix(2_000))
    }
    var savedPlaylists: [Playlist] { favoritePlaylists.compactMap { id in playlists.first { $0.id == id } } }
    mutating func toggleFavoritePlaylist(_ id: UUID) {
        guard playlists.contains(where: { $0.id == id }) else { return }
        if favoritePlaylists.contains(id) { favoritePlaylists.removeAll { $0 == id } }
        else if favoritePlaylists.count < 2_000 { favoritePlaylists.append(id) }
    }
    mutating func deletePlaylist(_ id: UUID) {
        playlists.removeAll { $0.id == id }; favoritePlaylists.removeAll { $0 == id }
    }
    mutating func record(_ performance: NativePerformance) {
        guard performance.track.valid, performance.track.pair != nil, !performances.contains(where: { $0.id == performance.id }) else { return }
        performances.insert(performance, at: 0)
    }
}

func parseLRC(_ text: String) -> [LyricLine] {
    let regex = try! NSRegularExpression(pattern: #"\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]"#)
    var result: [LyricLine] = []
    for row in text.components(separatedBy: .newlines).prefix(1000) {
        let ns = row as NSString, matches = regex.matches(in: row, range: NSRange(location: 0, length: ns.length))
        guard let last = matches.last else { continue }
        let words = ns.substring(from: NSMaxRange(last.range)).trimmingCharacters(in: .whitespacesAndNewlines)
        guard !words.isEmpty else { continue }
        for match in matches {
            let minutes = Int(ns.substring(with: match.range(at: 1))) ?? 0, seconds = Int(ns.substring(with: match.range(at: 2))) ?? 0
            guard seconds < 60 else { continue }
            let f = match.range(at: 3), fraction = f.location == NSNotFound ? "" : ns.substring(with: f)
            let ms = (minutes * 60 + seconds) * 1000 + (Int((fraction + "000").prefix(3)) ?? 0)
            if ms < 900000 { result.append(.init(text: words, startMs: ms)) }
        }
    }
    return Array(result.sorted { $0.startMs < $1.startMs }.prefix(1000))
}

// Existing account profile wire contract. Only explicit library edits are serialized.
struct CloudPlaylist: Codable, Equatable, Identifiable {
    let id: String
    var name: String
    var trackIds: [String]
    var valid: Bool {
        UUID(uuidString: id) != nil && !name.isEmpty && name.utf16.count <= 60 &&
        trackIds.count <= 20_000 && trackIds.allSatisfy(Contract.validID)
    }
}
// Account performance history preserves legacy track-ID entries and repeated occurrences.
struct CloudPerformance: Codable, Equatable {
    let trackId: String
    let startedAt: Date?
    private let legacy: Bool
    private enum CodingKeys: String, CodingKey { case trackId, startedAt }
    private static func formatter() -> ISO8601DateFormatter {
        let f = ISO8601DateFormatter(); f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]; return f
    }
    init(_ event: NativePerformance) throws {
        guard event.track.valid, event.track.pair != nil, event.startedAt.timeIntervalSince1970.isFinite else { throw AppError.invalidResponse }
        let f = Self.formatter(), raw = f.string(from: event.startedAt)
        guard raw.utf8.count == 24, let date = f.date(from: raw) else { throw AppError.invalidResponse }
        trackId = event.track.id; startedAt = date; legacy = false
    }
    func encode(to encoder: Encoder) throws {
        if legacy { var c = encoder.singleValueContainer(); try c.encode(trackId); return }
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(trackId, forKey: .trackId)
        if let startedAt { try c.encode(Self.formatter().string(from: startedAt), forKey: .startedAt) }
        else { try c.encodeNil(forKey: .startedAt) }
    }
    init(from decoder: Decoder) throws {
        if let legacy = try? decoder.singleValueContainer().decode(String.self) {
            trackId = legacy; startedAt = nil; self.legacy = true
        } else {
            legacy = false
            let c = try decoder.container(keyedBy: CodingKeys.self)
            trackId = try c.decode(String.self, forKey: .trackId)
            guard c.contains(.startedAt) else { throw AppError.invalidResponse }
            if let raw = try c.decodeIfPresent(String.self, forKey: .startedAt) {
                guard raw.utf8.count == 24 else { throw AppError.invalidResponse }
                let format = ISO8601DateFormatter(); format.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
                guard let date = format.date(from: raw), format.string(from: date) == raw else { throw AppError.invalidResponse }
                startedAt = date
            } else { startedAt = nil }
        }
        guard Contract.validID(trackId) else { throw AppError.invalidResponse }
    }
    static func read(_ raw: String?) -> [Self]? {
        guard let raw else { return [] }
        guard raw.utf16.count <= 700_000, let values = try? JSONDecoder().decode([Self].self, from: Data(raw.utf8)), values.count <= 20_000 else { return nil }
        return values
    }
}
struct CloudAppearance: Equatable {
    var theme: String? = nil
    var font: Double? = nil
    var autoScroll: Bool? = nil
    var brightBackground: Bool? = nil
    static let themeKey = "anyminus:theme"
    static let fontKey = "anyminus:font"
    static let scrollKey = "anyminus:autoscroll"
    static let backgroundKey = "anyminus:bright-player-background"
    var valid: Bool {
        (theme.map { ["dark", "light"].contains($0) } ?? true) &&
        (font.map { $0.isFinite && (24...40).contains($0) } ?? true)
    }
    var hasValues: Bool { theme != nil || font != nil || autoScroll != nil || brightBackground != nil }
    static func read(_ values: [String: String]) -> Self? {
        func decode<T: Decodable>(_ key: String, _ type: T.Type) throws -> T? {
            guard let raw = values[key] else { return nil }
            guard raw.utf8.count <= 64 else { throw AppError.invalidResponse }
            return try JSONDecoder().decode(type, from: Data(raw.utf8))
        }
        do {
            let value = try Self(theme: decode(themeKey, String.self), font: decode(fontKey, Double.self), autoScroll: decode(scrollKey, Bool.self), brightBackground: decode(backgroundKey, Bool.self))
            return value.valid ? value : nil
        } catch { return nil }
    }
}
// Same JSON-string profile key as the web; empty means the verified provider
// name is displayed. Invalid stored values are not silently overwritten.
enum CloudDisplayName {
    static let key = "anyminus:name"
    static func normalize(_ value: String) -> String? {
        let clean = value.trimmingCharacters(in: .whitespacesAndNewlines)
        guard clean.utf16.count <= 100, !clean.unicodeScalars.contains(where: {
            CharacterSet.newlines.contains($0) || $0.value < 32 || (127...159).contains($0.value)
        }) else { return nil }
        return clean
    }
    static func read(_ values: [String: String]) -> String? {
        guard let raw = values[key] else { return "" }
        guard raw.utf8.count <= 2048, let value = try? JSONDecoder().decode(String.self, from: Data(raw.utf8)), value.utf16.count <= 100 else { return nil }
        return normalize(value)
    }
}

struct CloudLibrarySnapshot: Decodable, Equatable {
    let exists: Bool
    let accountId: String
    let revision: Int
    let favorites: [String]
    let playlists: [CloudPlaylist]
    let favoritePlaylists: [String]
    let history: [CloudPerformance]?
    let appearance: CloudAppearance?
    let nativeProfileWriteVersion: Int?
    let nativeProfileNameWriteVersion: Int?
    let displayName: String?
    var supportsExtendedWrites: Bool { exists && nativeProfileWriteVersion == 1 }
    var supportsNameWrites: Bool { exists && nativeProfileNameWriteVersion == 1 }
    let created: Bool
    let conflict: Bool
    private enum CodingKeys: String, CodingKey { case exists, accountId, revision, values, created, conflict, nativeProfileWriteVersion, nativeProfileNameWriteVersion }
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        exists = try c.decode(Bool.self, forKey: .exists)
        accountId = try c.decode(String.self, forKey: .accountId)
        revision = try c.decode(Int.self, forKey: .revision)
        created = try c.decode(Bool.self, forKey: .created)
        conflict = try c.decode(Bool.self, forKey: .conflict)
        let values = try c.decode([String: String].self, forKey: .values)
        guard UUID(uuidString: accountId) != nil, revision >= (exists ? 1 : 0), revision <= 9_007_199_254_740_991,
              !(created && conflict), values.count <= 20_000, exists || (revision == 0 && values.isEmpty && !created && !conflict) else { throw AppError.invalidResponse }
        func decode<T: Decodable>(_ key: String, as type: T.Type, fallback: T) throws -> T {
            guard let raw = values[key] else { return fallback }
            guard raw.utf16.count <= 700_000 else { throw AppError.invalidResponse }
            return try JSONDecoder().decode(type, from: Data(raw.utf8))
        }
        nativeProfileWriteVersion = try? c.decode(Int.self, forKey: .nativeProfileWriteVersion)
        nativeProfileNameWriteVersion = try? c.decode(Int.self, forKey: .nativeProfileNameWriteVersion)
        displayName = CloudDisplayName.read(values)
        history = CloudPerformance.read(values["anyminus:real-history"])
        appearance = CloudAppearance.read(values)
        favorites = try decode("anyminus:real-favorites", as: [String].self, fallback: [])
        playlists = try decode("anyminus:real-playlists", as: [CloudPlaylist].self, fallback: [])
        favoritePlaylists = try decode("anyminus:real-favorite-playlists", as: [String].self, fallback: [])
        guard favorites.count <= 20_000, favorites.allSatisfy(Contract.validID),
              playlists.count <= 2_000, playlists.allSatisfy({ $0.valid }),
              Set(playlists.map { $0.id.lowercased() }).count == playlists.count,
              favoritePlaylists.count <= 2_000, favoritePlaylists.allSatisfy({ UUID(uuidString: $0) != nil }) else { throw AppError.invalidResponse }
    }
    func isFavoritePlaylist(_ id: String) -> Bool { favoritePlaylists.contains { $0.caseInsensitiveCompare(id) == .orderedSame } }
    var savedPlaylists: [CloudPlaylist] {
        var seen = Set<String>()
        return favoritePlaylists.compactMap { id in
            guard seen.insert(id.lowercased()).inserted else { return nil }
            return playlists.first { $0.id.caseInsensitiveCompare(id) == .orderedSame }
        }
    }
    func validatedRead() throws -> Self {
        guard !created, !conflict else { throw AppError.invalidResponse }; return self
    }
}

// One authoritative cloud revision per authenticated session. Never carry a
// receipt, a pending write or a guest draft across a session boundary.
struct NativeCloudState {
    private(set) var scope: UUID?
    private(set) var snapshot: CloudLibrarySnapshot?
    private(set) var accountID: String?
    private(set) var revisionFloor = 0
    private(set) var operation: UUID?
    mutating func bind(_ next: UUID?) {
        guard scope != next else { return }
        self = NativeCloudState(); scope = next
    }
    mutating func begin(scope: UUID) -> UUID? {
        guard self.scope == scope, operation == nil else { return nil }
        let id = UUID(); operation = id; return id
    }
    func matches(scope: UUID, operation: UUID) -> Bool { self.scope == scope && self.operation == operation }
    mutating func accept(_ value: CloudLibrarySnapshot, scope: UUID, operation: UUID) throws {
        guard matches(scope: scope, operation: operation) else { throw AppError.sessionExpired }
        let read = try value.validatedRead()
        guard (accountID == nil || accountID == read.accountId), read.revision >= revisionFloor else { throw AppError.invalidResponse }
        accountID = read.accountId; revisionFloor = read.revision; snapshot = read
    }
    // Call only after mutation.accepted has validated the receipt against its base.
    mutating func noteReceipt(_ value: CloudLibrarySnapshot, scope: UUID, operation: UUID) throws {
        guard matches(scope: scope, operation: operation), accountID == value.accountId,
              value.exists, value.revision >= revisionFloor else { throw AppError.invalidResponse }
        revisionFloor = value.revision; snapshot = nil
    }
    // Even an ambiguous POST invalidates the displayed base; a new authoritative
    // GET must succeed before the next write. Never replay a mutation on conflict.
    mutating func invalidate(scope: UUID, operation: UUID) {
        guard matches(scope: scope, operation: operation) else { return }; snapshot = nil
    }
    mutating func finish(scope: UUID, operation: UUID) {
        guard matches(scope: scope, operation: operation) else { return }; self.operation = nil
    }
}

struct CloudLibraryDraft: Equatable {
    var favorites: [String]
    var playlists: [CloudPlaylist]
    var favoritePlaylists: [String]
    var history: [CloudPerformance]? = nil
    var appearance: CloudAppearance? = nil
    var displayName: String? = nil
    init(_ snapshot: CloudLibrarySnapshot) {
        favorites = snapshot.favorites; playlists = snapshot.playlists; favoritePlaylists = snapshot.favoritePlaylists
        history = snapshot.history; appearance = snapshot.appearance; displayName = snapshot.displayName
    }
    mutating func appendPerformances(_ events: [CloudPerformance]) throws {
        guard let old = history, !events.isEmpty, events.count <= 50, old.count + events.count <= 20_000 else { throw AppError.tooLarge }
        history = Array(events.reversed()) + old
    }
    init(guest: LibraryData) throws {
        favorites = guest.favorites.map(\.id)
        playlists = guest.playlists.map { .init(id: $0.id.uuidString.lowercased(), name: $0.name.trimmingCharacters(in: .whitespacesAndNewlines), trackIds: $0.tracks.map(\.id)) }
        favoritePlaylists = guest.favoritePlaylists.map { $0.uuidString.lowercased() }
        guard valid else { throw AppError.invalidResponse }
    }
    var valid: Bool {
        favorites.count <= 20_000 && favorites.allSatisfy(Contract.validID) && playlists.count <= 2_000 && playlists.allSatisfy(\.valid) &&
        Set(playlists.map { $0.id.lowercased() }).count == playlists.count && favoritePlaylists.count <= 2_000 && favoritePlaylists.allSatisfy { UUID(uuidString: $0) != nil }
    }
    mutating func add(_ id: String, to target: String) {
        guard Contract.validID(id) else { return }
        if target.isEmpty {
            if !favorites.contains(id), favorites.count < 20_000 { favorites.append(id) }
        } else if let i = playlists.firstIndex(where: { $0.id == target }), !playlists[i].trackIds.contains(id), playlists[i].trackIds.count < 20_000 { playlists[i].trackIds.append(id) }
    }
    mutating func toggleFavorite(_ id: String) {
        guard Contract.validID(id) else { return }
        if favorites.contains(id) { favorites.removeAll { $0 == id } }
        else if favorites.count < 20_000 { favorites.append(id) }
    }
    mutating func removePlaylist(_ id: String) {
        playlists.removeAll { $0.id == id }; favoritePlaylists.removeAll { $0.caseInsensitiveCompare(id) == .orderedSame }
    }
    mutating func toggleFavoritePlaylist(_ id: String) {
        guard playlists.contains(where: { $0.id == id }) else { return }
        if favoritePlaylists.contains(where: { $0.caseInsensitiveCompare(id) == .orderedSame }) { favoritePlaylists.removeAll { $0.caseInsensitiveCompare(id) == .orderedSame } }
        else if favoritePlaylists.count < 2_000 { favoritePlaylists.append(id) }
    }
    mutating func createPlaylist(_ name: String) throws {
        let clean = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard (1...60).contains(clean.utf16.count), playlists.count < 2_000 else { throw AppError.invalidResponse }
        playlists.append(.init(id: UUID().uuidString.lowercased(), name: clean, trackIds: []))
    }
}

struct CloudLibraryMutation: Encodable, Equatable {
    let action: String
    let revision: Int?
    let values: [String: String]
    static let favoritesKey = "anyminus:real-favorites"
    static let playlistsKey = "anyminus:real-playlists"
    static let favoritePlaylistsKey = "anyminus:real-favorite-playlists"
    static let historyKey = "anyminus:real-history"
    init(base: CloudLibrarySnapshot, draft: CloudLibraryDraft) throws {
        guard draft.valid, !base.conflict, !base.created else { throw AppError.invalidResponse }
        action = base.exists ? "patch" : "bootstrap"; revision = base.exists ? base.revision : nil
        let encoder = JSONEncoder(); encoder.outputFormatting = [.sortedKeys]
        func wire<T: Encodable>(_ value: T) throws -> String {
            let text = String(decoding: try encoder.encode(value), as: UTF8.self)
            guard text.utf16.count <= 700_000 else { throw AppError.tooLarge }; return text
        }
        var patch: [String: String] = [:]
        if !base.exists || draft.favorites != base.favorites { patch[Self.favoritesKey] = try wire(draft.favorites) }
        if !base.exists || draft.playlists != base.playlists { patch[Self.playlistsKey] = try wire(draft.playlists) }
        if !base.exists || draft.favoritePlaylists != base.favoritePlaylists { patch[Self.favoritePlaylistsKey] = try wire(draft.favoritePlaylists) }
        if base.exists {
            if draft.history != base.history {
                guard base.supportsExtendedWrites, let history = draft.history, base.history != nil, history.count <= 20_000 else { throw AppError.invalidResponse }
                patch[Self.historyKey] = try wire(history)
            }
            if draft.appearance != base.appearance {
                guard base.supportsExtendedWrites, let appearance = draft.appearance, let old = base.appearance, appearance.valid else { throw AppError.invalidResponse }
                if appearance.theme != old.theme { guard let value = appearance.theme else { throw AppError.invalidResponse }; patch[CloudAppearance.themeKey] = try wire(value) }
                if appearance.font != old.font { guard let value = appearance.font else { throw AppError.invalidResponse }; patch[CloudAppearance.fontKey] = try wire(value) }
                if appearance.autoScroll != old.autoScroll { guard let value = appearance.autoScroll else { throw AppError.invalidResponse }; patch[CloudAppearance.scrollKey] = try wire(value) }
                if appearance.brightBackground != old.brightBackground { guard let value = appearance.brightBackground else { throw AppError.invalidResponse }; patch[CloudAppearance.backgroundKey] = try wire(value) }
            }
            if draft.displayName != base.displayName {
                guard base.supportsNameWrites, base.displayName != nil, let value = draft.displayName,
                      CloudDisplayName.normalize(value) == value else { throw AppError.invalidResponse }
                patch[CloudDisplayName.key] = try wire(value)
            }
        } else if draft.history?.isEmpty == false || draft.appearance?.hasValues == true || draft.displayName?.isEmpty == false { throw AppError.invalidResponse }
        values = patch
        guard try JSONEncoder().encode(self).count <= 1_048_576 else { throw AppError.tooLarge }
    }
    // A bootstrap loser or stale revision is not a successful save of local edits.
    func accepted(_ response: CloudLibrarySnapshot, base: CloudLibrarySnapshot) throws -> Bool {
        guard response.exists, response.accountId == base.accountId, response.revision >= max(1, base.revision) else { throw AppError.invalidResponse }
        if response.conflict || (action == "bootstrap" && !response.created) { return false }
        guard action == "bootstrap" ? response.created : (!response.created && response.revision > base.revision) else { throw AppError.invalidResponse }
        let decoder = JSONDecoder()
        if let text = values[Self.favoritesKey], try decoder.decode([String].self, from: Data(text.utf8)) != response.favorites { throw AppError.invalidResponse }
        if let text = values[Self.playlistsKey], try decoder.decode([CloudPlaylist].self, from: Data(text.utf8)) != response.playlists { throw AppError.invalidResponse }
        if let text = values[Self.favoritePlaylistsKey], try decoder.decode([String].self, from: Data(text.utf8)) != response.favoritePlaylists { throw AppError.invalidResponse }
        if let text = values[Self.historyKey] {
            guard response.supportsExtendedWrites, let expected = CloudPerformance.read(text), expected == response.history else { throw AppError.invalidResponse }
        }
        if let text = values[CloudDisplayName.key] {
            guard response.supportsNameWrites, let actual = response.displayName,
                  try decoder.decode(String.self, from: Data(text.utf8)) == actual else { throw AppError.invalidResponse }
        }
        let appearanceKeys = [CloudAppearance.themeKey, CloudAppearance.fontKey, CloudAppearance.scrollKey, CloudAppearance.backgroundKey]
        if appearanceKeys.contains(where: { values[$0] != nil }) {
            guard response.supportsExtendedWrites, let expected = CloudAppearance.read(values), let actual = response.appearance else { throw AppError.invalidResponse }
            if let value = expected.theme, actual.theme != value { throw AppError.invalidResponse }
            if let value = expected.font, actual.font != value { throw AppError.invalidResponse }
            if let value = expected.autoScroll, actual.autoScroll != value { throw AppError.invalidResponse }
            if let value = expected.brightBackground, actual.brightBackground != value { throw AppError.invalidResponse }
        }
        return true
    }
}



// Contract distilled from the deployed-source default renderer and readyRadio.mjs.
enum NativePlayerParity {
    static let defaultVocals: Double = 15
    static let playDiameter: Double = 50
    static let radioDelayNanoseconds: UInt64 = 3_500_000_000
    static func effectiveVolume(_ level: Double, muted: Bool) -> Double {
        muted || !level.isFinite ? 0 : min(100, max(0, level))
    }
    static func canAdvance(enabled: Bool, natural: Bool, foreground: Bool, recording: Bool, original: Bool) -> Bool {
        enabled && natural && foreground && !recording && !original
    }
    static func coverPlaysOriginal(_ track: Track) -> Bool { track.valid && track.pair == nil }
    static func matchesArtist(_ name: String, _ target: String) -> Bool {
        func normalize(_ value: String) -> String {
            value.precomposedStringWithCompatibilityMapping.split(whereSeparator: { $0.isWhitespace }).joined(separator: " ").lowercased().replacingOccurrences(of: "ё", with: "е")
        }
        let expected = normalize(target)
        return !expected.isEmpty && (normalize(name) == expected || name.split(separator: ",").contains { normalize(String($0)) == expected })
    }
    static func songOpensPlayer(_ track: Track) -> Bool {
        track.valid && track.pair != nil && (track.lyricsFormat == "LRC" || (track.lyricsFormat == "NONE" && track.providerLyricsFormat != "TEXT"))
    }
    static func introCountdown(position: Double, firstStartMs: Int, rate: Double) -> Int? {
        guard position.isFinite else { return nil }
        let speed = rate.isFinite && rate > 0 ? rate : 1
        let start = Double(firstStartMs) / 1000
        let remaining = (start - max(0, position)) / speed
        guard start / speed >= 5, remaining > 0, remaining <= 5 else { return nil }
        return Int(ceil(remaining))
    }
    static func interludeCountdown(position: Double, current: LyricLine, next: LyricLine, rate: Double) -> Int? {
        guard position.isFinite, let end = current.endMs, end > current.startMs,
              Double(next.startMs) - Double(end) > 10_000 else { return nil }
        let now = position * 1000
        guard now >= Double(end), now < Double(next.startMs) else { return nil }
        let speed = rate.isFinite && rate > 0 ? rate : 1
        return Int(ceil((Double(next.startMs) - now) / 1000 / speed))
    }
}


// Public outgoing navigation only; no session, private playlist or account identifiers.
// Matches sharedPlayback.mjs and miniAppLinks.mjs in the pinned web reference.
struct NativeSharePlayback: Equatable {
    let music: Int
    let vocals: Int
    let musicMuted: Bool
    let vocalsMuted: Bool
    let pitch: Int
    let speed: Double
    var valid: Bool {
        (0...100).contains(music) && (0...100).contains(vocals) && (-6...6).contains(pitch)
        && speed.isFinite && (0.5...2).contains(speed) && abs(speed * 10 - (speed * 10).rounded()) < 1e-8
    }
    static let defaults = Self(music: 100, vocals: 15, musicMuted: false, vocalsMuted: false, pitch: 0, speed: 1)
    static func snapshot(music: Double, vocals: Double, musicMuted: Bool, vocalsMuted: Bool, pitch: Double, speed: Double) -> Self? {
        guard let m = Int(exactly: music), let v = Int(exactly: vocals), let p = Int(exactly: pitch) else { return nil }
        let value = Self(music: m, vocals: v, musicMuted: musicMuted, vocalsMuted: vocalsMuted, pitch: p, speed: speed)
        return value.valid ? value : nil
    }
    fileprivate var publicObject: [String: Any] {
        ["music": music, "vocals": vocals, "musicMuted": musicMuted, "vocalsMuted": vocalsMuted, "pitch": pitch, "speed": (speed * 10).rounded() / 10]
    }
}

enum NativeShareLink {
    static func time(_ seconds: Double) -> Int? {
        guard seconds.isFinite, seconds >= 0, let value = Int(exactly: seconds.rounded(.down)), (0...900).contains(value) else { return nil }
        return value
    }
    static func track(_ id: String, playback: NativeSharePlayback? = nil, time: Int? = nil) -> URL? {
        guard Contract.validID(id), playback?.valid != false, time.map({ (0...900).contains($0) }) != false else { return nil }
        if playback == nil && time == nil { return telegram("track_" + id) }
        let value: Any = playback.map { $0.publicObject as Any } ?? NSNull()
        let position: Any = time.map { $0 as Any } ?? NSNull()
        return encode(["t", id, value, position])
    }
    // Only the ordered public song IDs are shared, never an account or private playlist ID.
    static func playlist(_ ids: [String]) -> URL? {
        guard (1...30).contains(ids.count), ids.allSatisfy(Contract.validID), Set(ids).count == ids.count else { return nil }
        return encode(["p", ids])
    }
    static func artist(_ name: String, id: String?) -> URL? {
        guard !name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty, name.utf16.count <= 500,
              name.unicodeScalars.allSatisfy({ $0.value >= 32 && $0.value != 127 }), id.map(Contract.validID) != false else { return nil }
        return encode(["a", name, id.map { $0 as Any } ?? NSNull()])
    }
    private static func encode(_ payload: [Any]) -> URL? {
        guard let data = try? JSONSerialization.data(withJSONObject: payload, options: [.sortedKeys, .withoutEscapingSlashes]) else { return nil }
        let value = "am1_" + data.base64EncodedString().replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
        // Use the stricter shared-navigation bound (475), also within Telegram's 512.
        guard value.utf8.count <= 475 else { return nil }
        return telegram(value)
    }
    private static func telegram(_ start: String) -> URL? {
        var parts = URLComponents(); parts.scheme = "https"; parts.host = "t.me"; parts.path = "/anyminusbot"
        parts.queryItems = [URLQueryItem(name: "startapp", value: start)]
        return parts.url
    }
}


// Orders are scoped to one verified native login. A status response alone never
// makes a ready card: it must match an independently read public ready receipt.
struct NativeOrder: Equatable, Identifiable {
    enum Phase: Equatable { case submitting, queued, processing, publishing, lyricsPending, lyricsReview, lyricsUnknown, failed, uncertain, ready }
    let requestID: UUID
    var track: Track
    let requestedAt: Date
    var phase: Phase = .submitting
    var job: NativeJob?
    var message: String?
    var id: String { track.id }
    var pollable: Bool { phase != .ready && phase != .submitting && phase != .failed }
    var dismissible: Bool { phase != .submitting && phase != .uncertain }
    var text: String {
        switch phase {
        case .submitting: return "Запрос…"
        case .queued: return "Ожидает начала обработки"
        case .processing: return "Обработка дорожек"
        case .publishing: return "Публикация караоке"
        case .lyricsPending: return "Аудио готово · Проверяем готовность текста…"
        case .lyricsReview: return "Аудио готово · Текст на проверке"
        case .lyricsUnknown: return "Аудио готово · Текст пока не готов"
        case .failed: return "Не удалось подтвердить готовность"
        case .uncertain: return "Проверяем результат запроса…"
        case .ready: return "Караоке готово"
        }
    }
}
// Local recovery contains only public track metadata and request dates. Never
// persist bearer tokens, server job receipts, private media or a ready claim.
struct NativeOrderArchive: Codable {
    struct Entry: Codable {
        let trackID: String
        let title: String
        let artist: String
        let requestedAt: Date
        init(_ order: NativeOrder) {
            trackID = order.track.id; title = order.track.title; artist = order.track.artist; requestedAt = order.requestedAt
        }
        var valid: Bool {
            Contract.validID(trackID) && !title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty &&
            !artist.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && title.utf16.count <= 512 && artist.utf16.count <= 512 &&
            requestedAt.timeIntervalSince1970.isFinite && requestedAt.timeIntervalSince1970 >= 0
        }
        var restored: NativeOrder {
            .init(requestID: UUID(), track: .init(providerTrackId: trackID, title: title, artist: artist), requestedAt: requestedAt, phase: .uncertain)
        }
    }
    let schemaVersion: Int
    let accountID: UUID
    let entries: [Entry]
    static let maxBytes = 512 * 1024
    init(accountID: UUID, orders: [NativeOrder]) {
        schemaVersion = 1; self.accountID = accountID
        entries = Array(orders.prefix(50)).map(Entry.init).filter(\.valid)
    }
    func validated(account: UUID) throws -> [NativeOrder] {
        guard schemaVersion == 1, accountID == account, entries.count <= 50, entries.allSatisfy(\.valid),
              Set(entries.map(\.trackID)).count == entries.count else { throw AppError.invalidResponse }
        return entries.map(\.restored)
    }
    static func decode(_ bytes: Data, account: UUID) throws -> [NativeOrder] {
        guard bytes.count <= maxBytes else { throw AppError.tooLarge }
        return try JSONDecoder().decode(Self.self, from: bytes).validated(account: account)
    }
}
struct NativeOrderBook {
    private(set) var scope: UUID?
    private(set) var entries: [NativeOrder] = []
    mutating func bind(_ scope: UUID?) { if self.scope != scope { self.scope = scope; entries = [] } }
    mutating func restore(_ recovered: [NativeOrder], scope: UUID) {
        guard self.scope == scope else { return }
        // Current-session requests win. Restored requests are status-only and
        // must reacquire ready receipts before displaying a playable card.
        var seen = Set(entries.map(\.id))
        for entry in recovered where entries.count < 50 && seen.insert(entry.id).inserted {
            entries.append(entry)
        }
    }
    func entry(_ id: String, scope: UUID) -> NativeOrder? { self.scope == scope ? entries.first { $0.id == id } : nil }
    mutating func begin(_ track: Track, scope: UUID, now: Date = Date()) -> UUID? {
        guard self.scope == scope, track.valid else { return nil }
        if let prior = entry(track.id, scope: scope), prior.phase != .failed { return nil }
        let token = UUID()
        entries.removeAll { $0.id == track.id }
        // Never evict an in-flight POST merely to make room for a new one.
        if entries.count >= 50 {
            guard let index = entries.lastIndex(where: { $0.phase == .ready || $0.phase == .failed }) else { return nil }
            entries.remove(at: index)
        }
        entries.insert(.init(requestID: token, track: track, requestedAt: now), at: 0)
        return token
    }
    mutating func apply(id: String, scope: UUID, requestID: UUID, job: NativeJob, receipt: Track?, now: Date = Date()) {
        guard self.scope == scope, let i = entries.firstIndex(where: { $0.id == id && $0.requestID == requestID }) else { return }
        var entry = entries[i]; entry.job = job; entry.message = nil
        switch job.state {
        case .none: entry.phase = now.timeIntervalSince(entry.requestedAt) > 120 ? .failed : .uncertain
        case .queued: entry.phase = .queued
        case .running: entry.phase = job.stage == "publishing" ? .publishing : job.processingStarted == true ? .processing : .queued
        case .failed: entry.phase = .failed
        case .ready:
            if job.karaokeUnavailableReason == "lyrics_quality_blocked" || job.lyricsPreparationState == "failed" { entry.phase = .failed }
            else if job.karaokeUnavailableReason == "lyrics_quality_review" { entry.phase = .lyricsReview }
            else if job.karaokeUnavailableReason == "lyrics_generation_pending" || job.lyricsPreparationState == "pending" { entry.phase = .lyricsPending }
            else if job.karaokeAvailable != false, job.lyricsFormat == "LRC", let pair = job.pairOperationId, Contract.validPair(pair), let receipt,
                    receipt.id == id, receipt.pair == pair, receipt.lyricsFormat == "LRC", NativePlayerParity.songOpensPlayer(receipt) {
                entry.track = receipt; entry.phase = .ready
            } else { entry.phase = .lyricsUnknown }
        }
        entries[i] = entry
    }
    mutating func uncertain(id: String, scope: UUID, requestID: UUID, message: String) {
        guard self.scope == scope, let i = entries.firstIndex(where: { $0.id == id && $0.requestID == requestID }) else { return }
        if entries[i].phase == .submitting { entries[i].phase = .uncertain }
        entries[i].message = message
    }
    mutating func remove(id: String, scope: UUID) {
        guard self.scope == scope else { return }
        entries.removeAll { $0.id == id && $0.dismissible }
    }
    func batch(scope: UUID, offset: Int) -> [NativeOrder] {
        guard self.scope == scope else { return [] }
        let waiting = entries.filter { $0.pollable }
        guard !waiting.isEmpty else { return [] }
        return (0..<min(3, waiting.count)).map { waiting[(max(0, offset) % waiting.count + $0) % waiting.count] }
    }
}


// The order follows the original PlayerCoach. Only controls present and usable
// in the native client are offered; the unavailable feedback action is omitted.
enum AMCoachStep: String, CaseIterable, Identifiable {
    case cover, artist, lyrics, transport, next, focus, mixer, pitch, video
    var id: String { rawValue }
    var expandsMixer: Bool { self == .mixer || self == .pitch }
    static func steps(hasCover: Bool, timed: Bool, next: Bool, video: Bool) -> [Self] {
        allCases.filter { step in
            switch step {
            case .cover: return hasCover
            case .lyrics: return timed
            case .next: return next
            case .video: return video
            default: return true
            }
        }
    }
    var title: String {
        switch self {
        case .cover: return "Фон из обложки"
        case .artist: return "Исполнитель"
        case .lyrics: return "Текст песни"
        case .transport: return "Управление воспроизведением"
        case .next: return "Следующее караоке"
        case .focus: return "Показать микшер"
        case .mixer: return "Микшер"
        case .pitch: return "Тональность и скорость"
        case .video: return "Записать видео"
        }
    }
    var message: String {
        switch self {
        case .cover: return "Нажмите на обложку, чтобы изменить фон плеера."
        case .artist: return "Нажмите на имя исполнителя, чтобы найти другие его песни."
        case .lyrics: return "Нажмите на строку, чтобы перейти к ней. Цифры показывают время до начала пения или следующего куплета."
        case .transport: return "Центральная кнопка запускает песню или ставит её на паузу, а ползунок перематывает к любому моменту."
        case .next: return "Нажмите кнопку справа от воспроизведения, чтобы перейти к следующему готовому караоке."
        case .focus: return "Нажмите на микрофон, чтобы скрыть микшер и оставить больше места для текста. Повторное нажатие вернёт настройки."
        case .mixer: return "Настройте громкость музыки и голоса артиста отдельно. Нажмите на иконку дорожки, чтобы отключить или вернуть её звук."
        case .pitch: return "Подберите тональность под свой голос или измените скорость песни. Эти параметры регулируются независимо."
        case .video: return "Откройте видеокараоке, разрешите камеру и микрофон. После записи можно сохранить MP4."
        }
    }
}

// Native take timeline. Offsets are estimates/manual corrections, not measured
// hardware latency. A recording starts at the frozen source-media position.
enum NativeRecordingTimeline {
    static let countdownSeconds = 5
    static let scheduledLeadSeconds = 0.06 // matches Player's explicit AVAudioTime lead
    static func musicLevel(headphones: Bool) -> Double { headphones ? 0.8 : 1 }
    static func startingPosition(_ position: Double, duration: Double) -> Double {
        guard position.isFinite, duration.isFinite, duration > 0 else { return 0 }
        return position >= duration - 0.025 ? 0 : min(duration, max(0, position))
    }
    struct Segment: Equatable {
        let sourceOffset: Double
        let destinationOffset: Double
        let duration: Double
    }
    // Preserve the selected song position and pad the start for positive delay.
    // Negative manual corrections trim the source rather than shifting the camera.
    static func segment(sourceDuration: Double, videoDuration: Double, start: Double, delay: Double) -> Segment? {
        guard [sourceDuration, videoDuration, start, delay].allSatisfy(\.isFinite), sourceDuration > 0, videoDuration > 0, start >= 0 else { return nil }
        let sourceOffset = start + max(0, -delay)
        let destinationOffset = max(0, delay)
        let length = min(sourceDuration - sourceOffset, videoDuration - destinationOffset)
        guard length > 0 else { return nil }
        return Segment(sourceOffset: sourceOffset, destinationOffset: destinationOffset, duration: length)
    }
    // Overlay clock uses the same song origin as the mixed music bus.
    static func lyricTime(startMs: Int, start: Double, delay: Double) -> Double {
        Double(startMs) / 1000 - start + delay
    }
    // Even exact 9:16 canvas, never upscale the short side or exceed 1280px.
    static func portraitSize(width: Double, height: Double) -> (width: Int, height: Int)? {
        guard width.isFinite, height.isFinite, width > 0, height > 0 else { return nil }
        let units = Int(floor(min(width / 9, height / 16, 80) / 2)) * 2
        guard units >= 2 else { return nil }
        return (9 * units, 16 * units)
    }
}

// Public original audio uses bounded same-origin MP3 byte ranges. This does
// not grant a media ticket or bypass protected karaoke-pair playback.
struct NativeOriginalRange: Equatable {
    static let maximumLength: Int64 = 50 * 1024 * 1024
    static let pageSize: Int64 = 1024 * 1024
    let start: Int64
    let end: Int64
    let total: Int64
    var count: Int { Int(end - start + 1) }
    static func pageStart(_ offset: Int64) -> Int64? {
        guard offset >= 0, offset < maximumLength else { return nil }
        return offset / pageSize * pageSize
    }
    static func requestedEnd(start: Int64) -> Int64? {
        guard pageStart(start) == start else { return nil }
        return min(maximumLength - 1, start + pageSize - 1)
    }
    static func parse(_ header: String?, start: Int64, length: Int64, knownTotal: Int64? = nil) -> NativeOriginalRange? {
        guard let header, let requestedEnd = requestedEnd(start: start), header.hasPrefix("bytes ") else { return nil }
        let fields = header.dropFirst(6).split(separator: "/", omittingEmptySubsequences: false)
        guard fields.count == 2, let total = Int64(fields[1]), total > 0, total <= maximumLength,
              knownTotal.map({ $0 == total }) != false, start < total else { return nil }
        let bounds = fields[0].split(separator: "-", omittingEmptySubsequences: false)
        guard bounds.count == 2, let first = Int64(bounds[0]), let last = Int64(bounds[1]),
              first == start, last == min(requestedEnd, total - 1), last >= first,
              length == last - first + 1 else { return nil }
        return .init(start: first, end: last, total: total)
    }
    static func endpoint(_ origin: URL, trackID: String) throws -> URL {
        guard Contract.validID(trackID) else { throw AppError.invalidResponse }
        return try Contract.endpoint(origin, path: "/demo/audio/\(trackID)")
    }
    static func requestEnd(offset: Int64, length: Int, total: Int64, allToEnd: Bool) -> Int64? {
        guard offset >= 0, offset <= total, total > 0, total <= maximumLength, length >= 0 else { return nil }
        if allToEnd { return total }
        return offset + min(Int64(length), total - offset)
    }
}

// Native audio route diagnostics are estimates, not acoustic measurements.
// Only the route class and user-selected correction are persisted; no port IDs.
struct NativeRecordingRoute: Equatable {
    enum Kind: String, Codable { case standard, carAudio }
    let kind: Kind
    let outputMs: Double?
    let inputMs: Double?
    let bufferMs: Double?
    let sampleRate: Double?
    init(kind: Kind, outputSeconds: Double?, inputSeconds: Double?, bufferSeconds: Double?, sampleRate: Double?) {
        self.kind = kind
        func milliseconds(_ seconds: Double?) -> Double? {
            guard let seconds, seconds.isFinite, seconds >= 0, seconds <= 2 else { return nil }
            return seconds * 1000
        }
        outputMs = milliseconds(outputSeconds); inputMs = milliseconds(inputSeconds); bufferMs = milliseconds(bufferSeconds)
        self.sampleRate = sampleRate.flatMap { $0.isFinite && (8_000...192_000).contains($0) ? $0 : nil }
    }
}
struct NativeRecordingSync: Codable, Equatable {
    enum Mode: String, Codable, CaseIterable, Identifiable {
        case auto, manual, off
        var id: String { rawValue }
        var title: String { switch self { case .auto: return "Авто"; case .manual: return "Вручную"; case .off: return "Выкл." } }
    }
    enum Source: String, Equatable { case off, manual, acoustic, routeEstimate, carAudioEstimate, unavailable }
    struct Resolution: Equatable { let milliseconds: Double; let source: Source }
    var mode: Mode = .auto
    var manualMs: Double
    static func defaults(for kind: NativeRecordingRoute.Kind) -> Self { .init(manualMs: kind == .carAudio ? 300 : 150) }
    static func bounded(_ value: Double) -> Double { value.isFinite ? min(500, max(-500, (value / 5).rounded() * 5)) : 0 }
    func resolve(_ route: NativeRecordingRoute, acoustic: Double? = nil) -> Resolution {
        switch mode {
        case .off: return .init(milliseconds: 0, source: .off)
        case .manual: return .init(milliseconds: Self.bounded(manualMs), source: .manual)
        case .auto:
            if let acoustic, acoustic.isFinite, (0...2000).contains(acoustic) { return .init(milliseconds: acoustic, source: .acoustic) }
            if route.kind == .carAudio && (route.outputMs ?? 0) < 40 {
                return .init(milliseconds: Self.bounded(manualMs), source: .carAudioEstimate)
            }
            guard let output = route.outputMs, output > 0 else { return .init(milliseconds: 0, source: .unavailable) }
            let sum = output + (route.inputMs ?? 0) + (route.bufferMs ?? 0)
            return .init(milliseconds: sum < 40 ? 0 : Self.bounded(sum), source: .routeEstimate)
        }
    }
    static func decode(_ data: Data?, kind: NativeRecordingRoute.Kind) -> Self {
        guard let data, let value = try? JSONDecoder().decode(Self.self, from: data), value.manualMs.isFinite else { return defaults(for: kind) }
        return .init(mode: value.mode, manualMs: bounded(value.manualMs))
    }
}

// Offline microphone-only processing. Echo matches the web's 220/440 ms taps;
// the compact damped room is a native approximation, not the web convolution.
// All samples retain their original frame position and output is peak-bounded.
struct NativeVoiceEffects: Equatable, Codable, Sendable {
    let boostDb: Int
    let echo: Int
    let reverb: Int
    init(boostDb: Int, echo: Int, reverb: Int) {
        self.boostDb = min(12, max(0, boostDb)); self.echo = min(100, max(0, echo)); self.reverb = min(100, max(0, reverb))
    }
    static let karaoke = Self(boostDb: 3, echo: 10, reverb: 10)
    static let off = Self(boostDb: 0, echo: 0, reverb: 0)
    var enabled: Bool { self != Self.off }
    static func preset(headphones: Bool, previous: Self = .karaoke) -> Self { .init(boostDb: headphones ? 0 : 3, echo: previous.echo, reverb: previous.reverb) }
    static func decode(_ data: Data?) -> Self {
        guard let data, let value = try? JSONDecoder().decode(Self.self, from: data) else { return .karaoke }
        return .init(boostDb: value.boostDb, echo: value.echo, reverb: value.reverb)
    }
}
private struct NativeRoomDelay {
    private var samples: [Float]
    private var cursor = 0
    private let feedback: Float
    private var damped: Float = 0
    init(frames: Int, feedback: Float) { samples = Array(repeating: 0, count: max(1, frames)); self.feedback = feedback }
    mutating func process(_ sample: Float) -> Float {
        let delayed = samples[cursor]
        damped = 0.65 * damped + 0.35 * delayed
        samples[cursor] = sample + damped * feedback
        cursor += 1; if cursor == samples.count { cursor = 0 }
        return delayed * (1 - feedback)
    }
}
struct NativeVoiceProcessor {
    private let boost: Float, echoSend: Float, roomSend: Float
    private let tap1: Int, tap2: Int
    private var history: [Float]
    private var cursor = 0
    private var room: [NativeRoomDelay]
    init?(sampleRate: Double, effects: NativeVoiceEffects) {
        guard sampleRate.isFinite, (8_000...96_000).contains(sampleRate) else { return nil }
        boost = Float(pow(10, Double(effects.boostDb) / 20)); echoSend = Float(effects.echo) / 100 * 0.32; roomSend = Float(effects.reverb) / 100 * 0.45
        tap1 = Int((sampleRate * 0.22).rounded()); tap2 = Int((sampleRate * 0.44).rounded())
        history = effects.echo > 0 ? Array(repeating: 0, count: tap2 + 1) : []
        room = effects.reverb > 0 ? [(0.0297, 0.68), (0.0371, 0.64), (0.0411, 0.60), (0.0437, 0.57)].map { NativeRoomDelay(frames: Int((sampleRate * $0.0).rounded()), feedback: Float($0.1)) } : []
    }
    mutating func process(_ sample: Float) -> Float {
        let dry = (sample.isFinite ? min(1, max(-1, sample)) : 0) * boost
        var mixed = dry
        if !history.isEmpty {
            let n = history.count
            mixed += echoSend * (history[(cursor + n - tap1) % n] + 0.4 * history[(cursor + n - tap2) % n])
            history[cursor] = dry; cursor += 1; if cursor == n { cursor = 0 }
        }
        if !room.isEmpty {
            var wet: Float = 0
            for i in room.indices { wet += room[i].process(dry) }
            mixed += roomSend * wet / Float(room.count)
        }
        // Continuous soft knee. AVAudioMix then retains its existing shared headroom.
        let magnitude = abs(mixed)
        guard magnitude > 0.9 else { return mixed }
        let excess = magnitude - 0.9
        let bounded = 0.9 + 0.09 * excess / (0.09 + excess)
        return mixed < 0 ? -bounded : bounded
    }
    static func allowedFrames(_ frames: Int64, channels: Int, sampleRate: Double) -> Bool {
        guard frames > 0, (1...2).contains(channels), sampleRate.isFinite, (8_000...96_000).contains(sampleRate), Double(frames) / sampleRate <= 901 else { return false }
        return frames <= Int64(384 * 1024 * 1024 / (channels * MemoryLayout<Float>.size))
    }
}

// Native offline approximation of the web vocal rider and gated mastering meter.
// No microphone monitoring; all processing preserves the capture frame clock.
struct NativeSmartAudio: Codable, Equatable, Sendable {
    let vocal: Bool
    let offsetDb: Int
    let mastering: Bool
    let target: Int
    init(vocal: Bool = true, offsetDb: Int = 2, mastering: Bool = false, target: Int = -14) {
        self.vocal = vocal; self.offsetDb = min(6, max(-6, offsetDb))
        self.mastering = mastering; self.target = min(-8, max(-24, target))
    }
    static func decode(_ data: Data?) -> Self {
        guard let data, let value = try? JSONDecoder().decode(Self.self, from: data) else { return .init() }
        return .init(vocal: value.vocal, offsetDb: value.offsetDb, mastering: value.mastering, target: value.target)
    }
    static func db(_ amplitude: Double) -> Double { 20 * log10(max(0.000001, amplitude)) }
    static func gain(_ db: Double) -> Double { pow(10, db / 20) }
}

struct NativeVocalRider {
    private(set) var gainDb = 0.0
    private var activeSeconds = 0.0
    // Linked-channel, block-RMS gain with conservative silence/peak protection.
    // The block compressor is an approximation, not WebAudio's compressor.
    mutating func step(voiceDb: Double, peak: Double, backingDb: Double?, offsetDb: Int, seconds: Double) -> (from: Float, to: Float) {
        let old = gainDb
        guard voiceDb.isFinite, peak.isFinite, peak >= 0, seconds.isFinite, seconds > 0 else {
            gainDb = 0; activeSeconds = 0; return (1, 1)
        }
        let dt = min(0.1, seconds)
        let active = voiceDb > -48 && peak > 0.004
        activeSeconds = active ? activeSeconds + dt : 0
        let music = backingDb.flatMap { $0.isFinite && $0 > -55 ? $0 : nil }
        let target = music.map { min(-12, max(-34, $0 + Double(min(6, max(-6, offsetDb))))) } ?? -24
        let compressor = max(0, voiceDb + 20) * (1 - 1 / 2.5)
        let wanted = min(24, max(-18, target - voiceDb - compressor))
        let desired = activeSeconds >= 0.15 ? wanted : min(0, old)
        let delta = min(18 * dt, max(-36 * dt, desired - old))
        gainDb = old + delta
        if !active { gainDb = min(0, gainDb) }
        let ceiling = peak > 0 ? min(24, NativeSmartAudio.db(0.89 / peak)) : 24
        if peak >= 0.944 { gainDb = min(0, gainDb) }
        gainDb = min(gainDb, ceiling)
        return (Float(NativeSmartAudio.gain(min(old, ceiling, active ? 24 : 0))), Float(NativeSmartAudio.gain(gainDb)))
    }
}

private struct NativeMasterBiquad {
    let b0: Double, b1: Double, b2: Double, a1: Double, a2: Double
    private var z1 = 0.0, z2 = 0.0
    init(_ b0: Double, _ b1: Double, _ b2: Double, _ a1: Double, _ a2: Double) {
        self.b0 = b0; self.b1 = b1; self.b2 = b2; self.a1 = a1; self.a2 = a2
    }
    mutating func process(_ x: Double) -> Double {
        let y = b0 * x + z1
        z1 = b1 * x - a1 * y + z2; z2 = b2 * x - a2 * y
        return y
    }
}

private struct NativeMasterChannel {
    var shelf: NativeMasterBiquad
    var highPass: NativeMasterBiquad
    private var a = 0.0, b = 0.0, c = 0.0
    private var seen = 0
    init(rate: Double) {
        let k = tan(Double.pi * 1681.974450955533 / rate)
        let q = 0.7071752369554196, vh = pow(10.0, 3.999843853973347 / 20)
        let vb = pow(vh, 0.4996667741545416), d = 1 + k / q + k * k
        shelf = .init((vh + vb * k / q + k * k) / d, 2 * (k * k - vh) / d,
                      (vh - vb * k / q + k * k) / d, 2 * (k * k - 1) / d, (1 - k / q + k * k) / d)
        let r = tan(Double.pi * 38.13547087602444 / rate), den = 1 + r / 0.5003270373238773 + r * r
        highPass = .init(1, -2, 1, 2 * (r * r - 1) / den, (1 - r / 0.5003270373238773 + r * r) / den)
    }
    mutating func process(_ x: Double) -> (power: Double, peak: Double) {
        var peak = abs(x)
        if seen >= 3 {
            for t in [0.25, 0.5, 0.75] {
                let v = 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - x) * t * t + (-a + 3 * b - 3 * c + x) * t * t * t)
                peak = max(peak, abs(v))
            }
        }
        a = b; b = c; c = x; seen = min(3, seen + 1)
        let weighted = highPass.process(shelf.process(x))
        return (weighted * weighted, peak)
    }
}

struct NativeMasterMeter {
    struct Result: Equatable {
        let lufs: Double?
        let gainDb: Double
        var estimated: Double? { lufs.map { $0 + gainDb } }
    }
    private var channels: [NativeMasterChannel]
    private let hop: Int
    private var blocks: [Double] = [], recent: [Double] = []
    private var total = 0.0, peak = 0.0
    private var count = 0, frames = 0
    init?(rate: Double, channelCount: Int) {
        guard rate.isFinite, (8_000...96_000).contains(rate), (1...2).contains(channelCount) else { return nil }
        channels = (0..<channelCount).map { _ in NativeMasterChannel(rate: rate) }; hop = Int((rate * 0.1).rounded())
    }
    mutating func push(left: Float, right: Float? = nil) -> Bool {
        guard left.isFinite, (channels.count == 1 && right == nil) || (channels.count == 2 && right?.isFinite == true) else { return false }
        let first = channels[0].process(Double(left))
        var power = first.power; peak = max(peak, first.peak)
        if let right {
            let second = channels[1].process(Double(right)); power += second.power; peak = max(peak, second.peak)
        }
        total += power; count += 1; frames += 1
        if count == hop {
            recent.append(total / Double(count)); if recent.count > 4 { recent.removeFirst() }
            if recent.count == 4 { blocks.append(recent.reduce(0, +) / 4) }
            count = 0; total = 0
        }
        return true
    }
    func finish(target: Int) -> Result {
        func loudness(_ p: Double) -> Double { -0.691 + 10 * log10(max(p, 1e-20)) }
        func mean(_ p: [Double]) -> Double { p.reduce(0, +) / Double(p.count) }
        var values = blocks
        if values.isEmpty && frames > 0 { values = [(recent.reduce(0, +) * Double(hop) + total) / Double(frames)] }
        let absolute = values.filter { loudness($0) >= -70 }
        guard !absolute.isEmpty, peak > 0 else { return .init(lufs: nil, gainDb: 0) }
        let relative = loudness(mean(absolute)) - 10
        let gated = absolute.filter { loudness($0) >= relative }
        guard !gated.isEmpty else { return .init(lufs: nil, gainDb: 0) }
        let lufs = loudness(mean(gated))
        return .init(lufs: lufs, gainDb: min(12, Double(min(-8, max(-24, target))) - lufs, -2 - NativeSmartAudio.db(peak)))
    }
}

// The take's immutable source-clock transform. Video and microphone use wall time;
// only the backing and synchronized lyrics use the selected playback rate.
struct NativeTakeTransport: Equatable, Sendable {
    let pitch: Double
    let rate: Double
    init?(pitch: Double, rate: Double) {
        guard pitch.isFinite, rate.isFinite, (-6...6).contains(pitch), (0.5...2).contains(rate) else { return nil }
        self.pitch = pitch; self.rate = rate
    }
    var modified: Bool { pitch != 0 || rate != 1 }
    func wallDuration(sourceDuration: Double, start: Double) -> Double {
        guard sourceDuration.isFinite, start.isFinite, start >= 0 else { return 0 }
        return max(0, sourceDuration - start) / rate
    }
    struct Part: Equatable {
        let sourceOffset: Double
        let destinationOffset: Double
        let duration: Double
    }
    func part(sourceDuration: Double, videoDuration: Double, start: Double, delay: Double) -> Part? {
        guard [sourceDuration, videoDuration, start, delay].allSatisfy(\.isFinite), start >= 0, videoDuration > 0 else { return nil }
        let offset = start + max(0, -delay) * rate
        let at = max(0, delay)
        let length = min(wallDuration(sourceDuration: sourceDuration, start: offset), videoDuration - at)
        guard length > 0 else { return nil }
        return .init(sourceOffset: offset, destinationOffset: at, duration: length)
    }
    func lyricTime(startMs: Int, start: Double, delay: Double) -> Double {
        (Double(startMs) / 1000 - start) / rate + delay
    }
}

// Conservative offline reference subtraction on already time-aligned blocks.
// No gain is learned in weak correlation, silence or clipped microphone input.
struct NativeBleedReduction {
    private(set) var qualified = 0
    private(set) var gain: Float = 0
    mutating func step(reference: [Float], microphone: [Float]) -> (from: Float, to: Float) {
        guard reference.count == microphone.count, reference.count >= 32 else { qualified = 0; gain = 0; return (0, 0) }
        var xx = 0.0, yy = 0.0, xy = 0.0, sx = 0.0, sy = 0.0
        for i in reference.indices {
            let x = Double(reference[i]), y = Double(microphone[i])
            guard x.isFinite, y.isFinite, abs(y) < 0.944 else { qualified = 0; gain = 0; return (0, 0) }
            xx += x*x; yy += y*y; xy += x*y; sx += x; sy += y
        }
        let n = Double(reference.count)
        xx -= sx*sx/n; yy -= sy*sy/n; xy -= sx*sy/n
        guard xx/n > 0.000001, yy/n > 0.000001 else { qualified = 0; gain = 0; return (0, 0) }
        let correlation = abs(xy)/sqrt(xx*yy)
        guard correlation >= 0.94 else { qualified = 0; gain = 0; return (0, 0) }
        qualified = min(3, qualified + 1)
        guard qualified == 3 else { return (0, 0) }
        let old = gain
        let wanted = Float(max(-1.5, min(1.5, xy/xx))) * 0.7
        gain = old + 0.25 * (wanted - old)
        return (old, gain)
    }
}

// Two isolated chirps, normalized correlation, ambiguity rejection and agreement.
// The algorithm uses the render host clock and never estimates from a song.
struct NativeAcousticProbe: Sendable {
    static let rate = 4_000
    let reference: [Float]
    let offsets: [Int]
    let maxLag: Int
    let count: Int
    struct Reading: Equatable, Sendable {
        let milliseconds: Double
        let confidence: Double
    }
    init(extended: Bool) {
        let n = 480
        reference = (0..<n).map { j in
            let t = Double(j) / Double(Self.rate)
            let phase = 450 * t + 540 * t * t / 0.12
            let window = sin(Double.pi * Double(j) / Double(n - 1))
            return Float(0.13 * sin(2 * Double.pi * phase) * window * window)
        }
        let lag = extended ? 8_000 : 2_400
        maxLag = lag
        let spacing = max(3_600, lag + n + 520)
        offsets = [600, 600 + spacing]
        count = 600 + spacing + lag + n + 32
    }
    func signal(at seconds: Double) -> Float {
        guard seconds.isFinite, seconds >= 0, seconds < Double(count) / Double(Self.rate) else { return 0 }
        let sample = seconds * Double(Self.rate)
        for offset in offsets {
            let at = sample - Double(offset)
            guard at >= 0, at < Double(reference.count) else { continue }
            let i = Int(at), fraction = Float(at - Double(i))
            let next = i + 1 < reference.count ? reference[i + 1] : 0
            return reference[i] * (1 - fraction) + next * fraction
        }
        return 0
    }
    private func detect(_ samples: [Float], at offset: Int) -> (lag: Int, score: Double)? {
        let energy = reference.reduce(0.0) { $0 + Double($1) * Double($1) }
        guard energy > 0 else { return nil }
        var best = 0.0, bestLag = 0
        var scores = [Double](repeating: 0, count: maxLag + 1)
        for lag in 0...maxLag {
            var dot = 0.0, power = 0.0
            for j in reference.indices {
                let x = Double(samples[offset + lag + j])
                dot += x * Double(reference[j]); power += x * x
            }
            guard power / Double(reference.count) >= 1e-8 else { continue }
            let score = abs(dot) / sqrt(power * energy)
            scores[lag] = score
            if score > best { best = score; bestLag = lag }
        }
        let second = scores.enumerated().filter { abs($0.offset - bestLag) > reference.count / 4 }.map(\.element).max() ?? 0
        guard best >= 0.38, best >= second * 1.18 else { return nil }
        return (bestLag, best)
    }
    func analyze(_ samples: [Float]) -> Reading? {
        guard samples.count == count, samples.allSatisfy({ $0.isFinite && abs($0) < 0.99 }),
              let a = detect(samples, at: offsets[0]), let b = detect(samples, at: offsets[1]),
              abs(a.lag - b.lag) * 1000 <= 10 * Self.rate else { return nil }
        return .init(milliseconds: Double(a.lag + b.lag) * 500 / Double(Self.rate), confidence: min(a.score, b.score))
    }
}

// Native support report is scoped to the exact canonical pair, not the current
// selection after a network request. No reporter, chat or private media identity.
enum NativeFeedbackReason: String, CaseIterable, Identifiable, Codable {
    case wrongWords = "wrong_words", missingLines = "missing_lines", extraLines = "extra_lines"
    case textAhead = "text_ahead", textBehind = "text_behind", badAudio = "bad_audio", other
    var id: String { rawValue }
    var title: String {
        switch self {
        case .wrongWords: return "Неверные слова"
        case .missingLines: return "Пропущенные строки"
        case .extraLines: return "Лишние строки"
        case .textAhead: return "Текст опережает музыку"
        case .textBehind: return "Текст отстаёт от музыки"
        case .badAudio: return "Проблема со звуком"
        case .other: return "Другая ошибка"
        }
    }
}
struct NativeFeedbackBody: Encodable, Equatable {
    let trackId: String
    let pairId: String
    let idempotencyKey: String
    let rating: Int
    let reasons: [NativeFeedbackReason]
    let comment: String
    let positionMs: Int?
    init(trackId: String, pairId: String, requestID: UUID = UUID(), rating: Int, reasons: Set<NativeFeedbackReason>, comment: String, positionMs: Int?) throws {
        let cleaned = comment.trimmingCharacters(in: .whitespacesAndNewlines)
        guard Contract.validID(trackId), Contract.validPair(pairId), (1...5).contains(rating),
              cleaned.utf16.count <= 1000, positionMs.map({ (0...900_000).contains($0) }) != false else { throw AppError.invalidResponse }
        self.trackId = trackId; self.pairId = pairId; idempotencyKey = requestID.uuidString.lowercased()
        self.rating = rating; self.reasons = rating == 5 ? [] : reasons.sorted { $0.rawValue < $1.rawValue }
        self.comment = cleaned; self.positionMs = positionMs
    }
    private enum CodingKeys: String, CodingKey { case trackId, pairId, idempotencyKey, rating, reasons, comment, positionMs }
    func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(trackId, forKey: .trackId); try c.encode(pairId, forKey: .pairId)
        try c.encode(idempotencyKey, forKey: .idempotencyKey); try c.encode(rating, forKey: .rating)
        try c.encode(reasons, forKey: .reasons); try c.encode(comment, forKey: .comment)
        if let positionMs { try c.encode(positionMs, forKey: .positionMs) } else { try c.encodeNil(forKey: .positionMs) }
    }
    static func position(_ seconds: Double, duration: Double) -> Int? {
        guard seconds.isFinite, duration.isFinite, seconds >= 0, (0...900).contains(duration) else { return nil }
        return Int((min(seconds, duration) * 1000).rounded())
    }
}
struct NativeFeedbackReceipt: Decodable {
    let accepted: Bool
    let number: Int
    func validated() throws -> Int {
        guard accepted, (1...9_007_199_254_740_991).contains(number) else { throw AppError.invalidResponse }
        return number
    }
}

// Shared normalized geometry for the two-camera composed portrait frame.
enum NativeDualLayout {
    static let width = 540
    static let height = 960
    static let margin = 0.045
    static let pipWidth = 0.29
    static let pipAspect = 1.2
    static let pipTop = 0.19
    static func rect(width: Double, height: Double) -> (x: Double, y: Double, width: Double, height: Double)? {
        guard width.isFinite, height.isFinite, width > 0, height > 0 else { return nil }
        let w = min(width * pipWidth, height * 0.26)
        let h = min(w * pipAspect, height * 0.27)
        // Core Image's origin is at the lower left.
        return (width * margin, height * (1 - pipTop) - h, w, h)
    }
}

struct NativeStoryAccess: Decodable { let enabled: Bool }
struct NativeStoryHandoffReceipt: Decodable, Equatable {
    let launch: String
    let expiresAt: Int64
    static let maxBytes: Int64 = 30_000_000
    static func acceptsUpload(bytes: Int64) -> Bool { (16...maxBytes).contains(bytes) }
    static func completeDuration(original: Double, copy: Double) -> Bool {
        original.isFinite && copy.isFinite && original > 0 && original <= 901 && copy > 0 && abs(original - copy) <= min(0.25, original * 0.03)
    }
    func telegramURL(now: Date = Date()) -> URL? {
        let milliseconds = now.timeIntervalSince1970 * 1000
        guard milliseconds.isFinite, Double(expiresAt) > milliseconds,
              Double(expiresAt) <= milliseconds + 960_000,
              launch.range(of: "^iosstory_[A-Za-z0-9_-]{100,128}$", options: .regularExpression) != nil else { return nil }
        var components = URLComponents()
        components.scheme = "https"; components.host = "t.me"; components.path = "/anyminusbot"
        components.queryItems = [.init(name: "startapp", value: launch)]
        return components.url
    }
}

// Public navigation only; no account or credential data.
// Public navigation only: the invitation code is never stored, attributed,
// sent to an analytics endpoint or used to select an account.
enum NativeInvitationNavigation {
    static func unwrap(_ token: String) -> String? {
        guard token.utf8.count <= 512 else { return nil }
        if token.hasPrefix("sh1_") || token.hasPrefix("sh2_") {
            let code = token.dropFirst(4).prefix(32)
            guard code.utf8.count == 32, code.utf8.allSatisfy({ (48...57).contains($0) || (97...102).contains($0) }) else { return nil }
            let suffix = token.dropFirst(36)
            if token.hasPrefix("sh1_") {
                if suffix.isEmpty { return "" }
                guard suffix.hasPrefix("_t_") else { return nil }
                let id = String(suffix.dropFirst(3))
                guard Contract.validID(id) else { return nil }
                return "track_" + id
            }
            guard suffix.hasPrefix("_am1_") else { return nil }
            return String(suffix.dropFirst())
        }
        return token
    }
}

enum NativeSharedDestination: Equatable {
    case home
    case track(String, NativeSharePlayback?, Int?)
    case artist(String, String?)
    case playlist([String])
    static func parse(_ text: String) -> Self? {
        let input = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard input.utf8.count <= 1024, let url = URLComponents(string: input),
              url.scheme == "https", url.host == "t.me", url.port == nil,
              url.user == nil, url.password == nil, url.percentEncodedPath == "/anyminusbot",
              url.fragment == nil, let items = url.queryItems, items.count == 1,
              items[0].name == "startapp", let token = NativeInvitationNavigation.unwrap(items[0].value ?? "") else { return nil }
        if token.isEmpty { return .home }
        if token.hasPrefix("track_") {
            let id = String(token.dropFirst(6))
            return Contract.validID(id) ? .track(id, nil, nil) : nil
        }
        guard token.hasPrefix("am1_"), token.utf8.count <= 475 else { return nil }
        let encoded = String(token.dropFirst(4))
        guard Contract.base64URL(encoded), encoded.count % 4 != 1 else { return nil }
        let base = encoded.replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
        guard let data = Data(base64Encoded: base + String(repeating: "=", count: (4 - base.count % 4) % 4)),
              data.base64EncodedString().replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "") == encoded,
              let value = try? JSONSerialization.jsonObject(with: data), let array = value as? [Any],
              let kind = array.first as? String else { return nil }
        switch kind {
        case "a":
            guard array.count == 3, let name = array[1] as? String, name.utf16.count <= 500,
                  !name.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
                  name.unicodeScalars.allSatisfy({ $0.value >= 32 && $0.value != 127 }) else { return nil }
            if array[2] is NSNull { return .artist(name, nil) }
            guard let id = array[2] as? String, Contract.validID(id) else { return nil }
            return .artist(name, id)
        case "p":
            guard array.count == 2, let ids = array[1] as? [String], (1...30).contains(ids.count),
                  ids.allSatisfy(Contract.validID), Set(ids).count == ids.count else { return nil }
            return .playlist(ids)
        case "t":
            guard array.count == 4, let id = array[1] as? String, Contract.validID(id) else { return nil }
            var playback: NativeSharePlayback?, position: Int?
            if !(array[2] is NSNull) {
                guard let object = array[2] as? [String: Any],
                      Set(object.keys) == Set(["music", "vocals", "musicMuted", "vocalsMuted", "pitch", "speed"]),
                      let music = integer(object["music"]), let vocals = integer(object["vocals"]),
                      let musicMuted = boolean(object["musicMuted"]), let vocalsMuted = boolean(object["vocalsMuted"]),
                      let pitch = integer(object["pitch"]), let speed = number(object["speed"]) else { return nil }
                let candidate = NativeSharePlayback(music: music, vocals: vocals, musicMuted: musicMuted, vocalsMuted: vocalsMuted, pitch: pitch, speed: speed)
                guard candidate.valid else { return nil }; playback = candidate
            }
            if !(array[3] is NSNull) {
                guard let time = integer(array[3]), (0...900).contains(time) else { return nil }; position = time
            }
            guard playback != nil || position != nil else { return nil }
            return .track(id, playback, position)
        default: return nil
        }
    }
    private static func number(_ value: Any?) -> Double? {
        guard let n = value as? NSNumber, CFGetTypeID(n) != CFBooleanGetTypeID(), n.doubleValue.isFinite else { return nil }
        return n.doubleValue
    }
    private static func integer(_ value: Any?) -> Int? { number(value).flatMap { Int(exactly: $0) } }
    private static func boolean(_ value: Any?) -> Bool? {
        guard let n = value as? NSNumber, CFGetTypeID(n) == CFBooleanGetTypeID() else { return nil }
        return n.boolValue
    }
}

// Private identity from the authenticated account RPC. Never accepts remote image URLs.
struct NativeAccountIdentity: Decodable, Equatable {
    let username: String?
    let avatar: Data?
    private enum CodingKeys: String, CodingKey { case username, avatar }
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        guard c.contains(.username), c.contains(.avatar) else { throw AppError.invalidResponse }
        let name = try c.decodeIfPresent(String.self, forKey: .username)
        let encoded = try c.decodeIfPresent(String.self, forKey: .avatar)
        if let name, !Self.validUsername(name) { throw AppError.invalidResponse }
        username = name
        if let encoded {
            guard let image = Self.avatarBytes(encoded) else { throw AppError.invalidResponse }
            avatar = image
        } else { avatar = nil }
    }
    static func validUsername(_ value: String) -> Bool {
        (5...32).contains(value.utf8.count) && value.utf8.allSatisfy {
            (65...90).contains($0) || (97...122).contains($0) || (48...57).contains($0) || $0 == 95
        }
    }
    static func avatarBytes(_ value: String) -> Data? {
        let prefix = "data:image/jpeg;base64,"
        guard value.hasPrefix(prefix), value.utf8.count <= prefix.utf8.count + 174764 else { return nil }
        let payload = String(value.dropFirst(prefix.count))
        guard let data = Data(base64Encoded: payload), data.base64EncodedString() == payload,
              (20...131072).contains(data.count) else { return nil }
        let b = [UInt8](data)
        guard b[0] == 255, b[1] == 216, b[b.count-2] == 255, b[b.count-1] == 217 else { return nil }
        var offset = 2, dimensions = false
        while offset + 3 < b.count {
            guard b[offset] == 255 else { return nil }
            offset += 1
            while offset < b.count && b[offset] == 255 { offset += 1 }
            guard offset + 2 < b.count else { return nil }
            let marker = b[offset]; offset += 1
            if marker == 218 { return dimensions && offset + 2 < b.count ? data : nil }
            guard marker != 217, marker != 216, marker != 1, !(208...215).contains(marker), marker != 225, marker != 254 else { return nil }
            let length = Int(b[offset]) * 256 + Int(b[offset+1])
            guard length >= 2, offset + length <= b.count - 2 else { return nil }
            if marker == 192 || marker == 194 {
                guard !dimensions, length >= 8, b[offset+2] == 8 else { return nil }
                let h = Int(b[offset+3]) * 256 + Int(b[offset+4]), w = Int(b[offset+5]) * 256 + Int(b[offset+6])
                guard (1...512).contains(h), (1...512).contains(w), b[offset+7] == 3 else { return nil }
                dimensions = true
            } else if (192...207).contains(marker) && ![196, 200, 204].contains(marker) { return nil }
            offset += length
        }
        return nil
    }
}

// Only explicit changed fields are sent; absent and null have different meanings.
struct NativeIdentityEdit {
    let username: String?
    let avatar: Data?
    let changeUsername: Bool
    let changeAvatar: Bool
    init(baseline: NativeAccountIdentity, username: String?, avatar: Data?) throws {
        if let username, !NativeAccountIdentity.validUsername(username) { throw AppError.invalidResponse }
        if let avatar, NativeAccountIdentity.avatarBytes("data:image/jpeg;base64," + avatar.base64EncodedString()) != avatar { throw AppError.invalidResponse }
        self.username = username; self.avatar = avatar
        changeUsername = baseline.username != username; changeAvatar = baseline.avatar != avatar
    }
    var changed: Bool { changeUsername || changeAvatar }
    func body() throws -> Data {
        guard changed else { throw AppError.invalidResponse }
        var values: [String: Any] = [:]
        if changeUsername { values["username"] = username.map { $0 as Any } ?? NSNull() }
        if changeAvatar { values["avatar"] = avatar.map { "data:image/jpeg;base64," + $0.base64EncodedString() as Any } ?? NSNull() }
        return try JSONSerialization.data(withJSONObject: values)
    }
    func confirmed(by value: NativeAccountIdentity) -> Bool {
        changed && (!changeUsername || username == value.username) && (!changeAvatar || avatar == value.avatar)
    }
}

// In-app unread ready receipts, strictly scoped to the current session.
// IDs come from exact ready catalog checks, never raw push payloads.
struct NativeReadyInbox: Equatable {
    private(set) var scope: UUID?
    private var ready: Set<UUID> = []
    private var seen: Set<UUID> = []
    mutating func reconcile(scope: UUID?, ready incoming: Set<UUID>) {
        if self.scope != scope { self.scope = scope; ready = []; seen = [] }
        guard scope != nil else { return }
        ready = incoming
        seen.formIntersection(incoming)
    }
    func unread(scope: UUID?) -> Int {
        guard let scope, self.scope == scope else { return 0 }
        return ready.subtracting(seen).count
    }
    mutating func acknowledge(scope: UUID) {
        guard self.scope == scope else { return }
        seen.formUnion(ready)
    }
}

// Device opt-in to automatically apply confirmed account appearance. No writes
// to the cloud are made by this policy, and a session change resets the fence.
struct NativeAppearanceAutoInput: Equatable {
    let scope: UUID?
    let preference: String
    let account: String?
    let appearance: CloudAppearance?
    let active: Bool
    var matches: Bool {
        guard scope != nil, let preferred = UUID(uuidString: preference), let account,
              let verified = UUID(uuidString: account) else { return false }
        return preferred == verified
    }
}
struct NativeAppearanceAutoApply {
    private var scope: UUID?
    private var applied: CloudAppearance?
    mutating func next(_ input: NativeAppearanceAutoInput) -> CloudAppearance? {
        if scope != input.scope { scope = input.scope; applied = nil }
        guard input.matches else { applied = nil; return nil }
        guard input.active, let value = input.appearance, value.valid, value.hasValues, value != applied else { return nil }
        applied = value; return value
    }
}

// Compare only user-edited fields with their original confirmed values.
// An unrelated remote revision is safe; a concurrent edit of the same field
// is not silently overwritten. Missing fields are distinct from defaults.
struct NativeAppearanceDelta {
    private var baseline: CloudAppearance
    private(set) var desired = CloudAppearance()
    init(baseline: CloudAppearance) { self.baseline = baseline }
    mutating func record(_ edit: CloudAppearance, current: CloudAppearance) -> Bool {
        guard edit.valid, edit.hasValues, current.valid else { return false }
        if let value = edit.theme { if desired.theme == nil { baseline.theme = current.theme }; desired.theme = value }
        if let value = edit.font { if desired.font == nil { baseline.font = current.font }; desired.font = value }
        if let value = edit.autoScroll { if desired.autoScroll == nil { baseline.autoScroll = current.autoScroll }; desired.autoScroll = value }
        if let value = edit.brightBackground { if desired.brightBackground == nil { baseline.brightBackground = current.brightBackground }; desired.brightBackground = value }
        return true
    }
    func merged(with current: CloudAppearance) -> CloudAppearance? {
        guard current.valid, desired.valid, desired.hasValues else { return nil }
        var result = current
        if let value = desired.theme { guard current.theme == baseline.theme || current.theme == value else { return nil }; result.theme = value }
        if let value = desired.font { guard current.font == baseline.font || current.font == value else { return nil }; result.font = value }
        if let value = desired.autoScroll { guard current.autoScroll == baseline.autoScroll || current.autoScroll == value else { return nil }; result.autoScroll = value }
        if let value = desired.brightBackground { guard current.brightBackground == baseline.brightBackground || current.brightBackground == value else { return nil }; result.brightBackground = value }
        return result
    }
}
