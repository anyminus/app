import Foundation

private final class NoRedirect: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) { completionHandler(nil) }
}
struct MediaBundle {
    let directory: URL
    let music: URL
    let vocals: URL?
    var lyrics: [LyricLine]
    let expectedDuration: Double?
    var lyricsState: NativeLyricsState? = nil
    var canonicalTrack: Track? = nil
    var lyricsMessage: String? { lyricsState?.message }
}
final class API {
    let origin: URL
    private let session: URLSession
    init(origin: URL) {
        self.origin = origin
        let configuration = URLSessionConfiguration.ephemeral
        configuration.timeoutIntervalForRequest = 25
        configuration.timeoutIntervalForResource = 180
        configuration.urlCache = nil
        configuration.httpShouldSetCookies = false
        configuration.httpCookieStorage = nil
        configuration.httpCookieAcceptPolicy = .never
        session = URLSession(configuration: configuration, delegate: NoRedirect(), delegateQueue: nil)
    }
    deinit { session.invalidateAndCancel() }
    func catalog(cursor: String?, seed: String, artist: String? = nil) async throws -> CatalogPage {
        let limit = artist == nil ? 20 : 100
        var q = [URLQueryItem(name: "limit", value: String(limit))]
        if artist == nil { q.append(.init(name: "seed", value: seed)) }
        if let cursor { guard Contract.validID(cursor) else { throw AppError.invalidResponse }; q.append(.init(name: "cursor", value: cursor)) }
        if let artist { q.append(.init(name: "artist", value: artist)) }
        let page: CatalogPage = try await json(Contract.endpoint(origin, path: "/demo/catalog", query: q))
        guard page.items.count <= limit else { throw AppError.invalidResponse }; return page
    }
    func search(_ text: String) async throws -> CatalogPage {
        let page: CatalogPage = try await json(Contract.search(origin, query: text))
        guard page.items.count <= 15 else { throw AppError.invalidResponse }; return page
    }
    func recommendation(after trackID: String, excluding: [String], continuation: RecommendationScan? = nil) async throws -> RecommendationResult {
        // Bound the entire traversal, not each request independently. Cancel the
        // outstanding URLSession task when the deadline or the caller wins.
        try await withThrowingTaskGroup(of: RecommendationResult.self) { group in
            group.addTask {
                var scan = continuation.flatMap { $0.trackID == trackID && $0.excluding == excluding ? $0 : nil } ?? RecommendationScan(trackID: trackID, excluding: excluding)
                for _ in 0..<10 {
                    try Task.checkCancellation()
                    let page: CatalogPage = try await self.json(Contract.recommendation(self.origin, trackID: trackID, excluding: scan.excluding, cursor: scan.cursor))
                    if let track = try scan.accept(page) { return .init(track: track, continuation: nil) }
                    if scan.cursor == nil { return .init(track: nil, continuation: nil) }
                }
                return .init(track: nil, continuation: scan)
            }
            group.addTask { try await Task.sleep(nanoseconds: 8_000_000_000); throw AppError.http(408) }
            defer { group.cancelAll() }
            guard let result = try await group.next() else { throw AppError.invalidResponse }
            return result
        }
    }
    func trackArtists(_ ids: [String]) async throws -> [String: [ArtistCredit]] {
        guard !ids.isEmpty, ids.count <= 20, ids.allSatisfy(Contract.validID), Set(ids).count == ids.count else { throw AppError.invalidQuery }
        let page: TrackArtistPage = try await json(Contract.endpoint(origin, path: "/demo/track-artists", query: [.init(name: "ids", value: ids.joined(separator: ","))]))
        return try page.validated(for: ids)
    }
    func artistPopular(name: String, artistID: String?, cursor: String?) async throws -> CatalogPage {
        let page: CatalogPage = try await json(Contract.artistPopular(origin, name: name, artistID: artistID, cursor: cursor))
        return try Contract.validatedArtistPage(page, expectedID: artistID, cursor: cursor)
    }
    func checkConnection() async throws -> Int {
        struct Health: Decodable { let ok: Bool; let service: String }
        let health: Health = try await json(Contract.endpoint(origin, path: "/health"))
        guard health.ok, health.service == "demo-search" else { throw AppError.invalidResponse }
        let page = try await catalog(cursor: nil, seed: UUID().uuidString.lowercased())
        return page.validItems.count
    }
    func artwork(_ track: Track) -> URL? { guard Contract.validID(track.id) else { return nil }; return try? Contract.endpoint(origin, path: "/demo/artwork/\(track.id)") }
    func artworkBytes(_ track: Track) async throws -> Data {
        guard let url = artwork(track) else { throw AppError.invalidResponse }
        return try await publicArtworkBytes(url)
    }
    func artistArtwork(_ artist: ArtistCredit) -> URL? {
        guard artist.valid else { return nil }
        return try? Contract.endpoint(origin, path: "/demo/artist-artwork/\(artist.id)")
    }
    func artistArtworkBytes(_ artist: ArtistCredit) async throws -> Data {
        guard let url = artistArtwork(artist) else { throw AppError.invalidResponse }
        return try await publicArtworkBytes(url)
    }
    private func publicArtworkBytes(_ url: URL) async throws -> Data {
        let limit = 2_000_000
        let (bytes, response) = try await session.bytes(for: request(url))
        try validate(response, limit: limit, types: ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"])
        var data = Data()
        for try await byte in bytes { guard data.count < limit else { throw AppError.tooLarge }; data.append(byte) }
        try Task.checkCancellation()
        guard !data.isEmpty, response.expectedContentLength < 0 || data.count == Int(response.expectedContentLength) else { throw AppError.invalidResponse }
        return data
    }
    func lookupReady(_ track: Track) async throws -> Track? { try await publicReadyTrack(id: track.id) }
    func publicReadyTrack(id: String) async throws -> Track? {
        guard Contract.validID(id) else { throw AppError.invalidResponse }
        let page: CatalogPage = try await json(Contract.endpoint(origin, path: "/demo/catalog", query: [.init(name: "providerTrackId", value: id)]))
        return page.validItems.first(where: { $0.id == id && $0.pair != nil })
    }
    func exact(_ track: Track) async throws -> Track {
        guard let item = try await lookupReady(track) else { throw AppError.noPair }; return item
    }
    private func request(_ url: URL, body: Data? = nil, ticket: String? = nil, bearer: String? = nil) -> URLRequest {
        var r = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData)
        r.setValue("2", forHTTPHeaderField: "X-AnyMinus-Media-Protocol")
        if let body { r.httpMethod = "POST"; r.httpBody = body; r.setValue("application/json", forHTTPHeaderField: "Content-Type") }
        if let ticket, Contract.validTicket(ticket) { r.setValue(ticket, forHTTPHeaderField: "X-AnyMinus-Media-Ticket") }
        if let bearer { r.setValue("Bearer " + bearer, forHTTPHeaderField: "Authorization") }
        // Never impersonate the published browser Origin or supply fabricated identity.
        return r
    }
    private func json<T: Decodable>(_ url: URL, body: Data? = nil, ticket: String? = nil, bearer: String? = nil, statuses: Set<Int> = [200]) async throws -> T {
        var r = request(url, body: body, ticket: ticket, bearer: bearer); r.setValue("application/json", forHTTPHeaderField: "Accept")
        let (bytes, response) = try await session.bytes(for: r)
        if let http = response as? HTTPURLResponse, http.statusCode == 409, http.mimeType == "application/json" {
            var failure = Data()
            for try await byte in bytes { if failure.count >= 16384 { break }; failure.append(byte) }
            throw AppError.conflictResponse(failure)
        }
        try validate(response, limit: 2 * 1024 * 1024, types: ["application/json"], statuses: statuses)
        var data = Data(); for try await byte in bytes { guard data.count < 2 * 1024 * 1024 else { throw AppError.tooLarge }; data.append(byte) }
        try Task.checkCancellation()
        do { return try JSONDecoder().decode(T.self, from: data) } catch { throw AppError.invalidResponse }
    }
    private func validate(_ response: URLResponse, limit: Int, types: Set<String>, statuses: Set<Int> = [200]) throws {
        guard let http = response as? HTTPURLResponse else { throw AppError.invalidResponse }
        guard statuses.contains(http.statusCode) else { throw AppError.http(http.statusCode) }
        guard let type = http.mimeType, types.contains(type) else { throw AppError.invalidResponse }
        guard response.expectedContentLength <= Int64(limit) else { throw AppError.tooLarge }
    }
    func originalChunk(trackID: String, start: Int64, knownTotal: Int64?) async throws -> (NativeOriginalRange, Data) {
        guard let end = NativeOriginalRange.requestedEnd(start: start) else { throw AppError.invalidResponse }
        let url = try NativeOriginalRange.endpoint(origin, trackID: trackID)
        var r = request(url); r.setValue("bytes=\(start)-\(end)", forHTTPHeaderField: "Range")
        r.setValue("identity", forHTTPHeaderField: "Accept-Encoding")
        let (bytes, response) = try await session.bytes(for: r)
        try validate(response, limit: Int(NativeOriginalRange.pageSize), types: ["audio/mpeg", "audio/mp3"], statuses: [206])
        guard let http = response as? HTTPURLResponse, http.url == url,
              let range = NativeOriginalRange.parse(http.value(forHTTPHeaderField: "Content-Range"), start: start, length: http.expectedContentLength, knownTotal: knownTotal),
              http.value(forHTTPHeaderField: "Content-Encoding").map({ $0.lowercased() == "identity" }) != false else { throw AppError.invalidResponse }
        var data = Data(); data.reserveCapacity(range.count)
        for try await byte in bytes {
            guard data.count < range.count else { throw AppError.tooLarge }
            data.append(byte)
            if data.count % 65536 == 0 { try Task.checkCancellation() }
        }
        try Task.checkCancellation()
        guard data.count == range.count else { throw AppError.invalidResponse }
        return (range, data)
    }
    private func audio(_ url: URL, to file: URL, ticket: String? = nil) async throws {
        let limit = 50 * 1024 * 1024
        let (bytes, response) = try await session.bytes(for: request(url, ticket: ticket))
        try validate(response, limit: limit, types: ["audio/mpeg", "audio/mp3", "audio/mp4", "audio/aac", "application/octet-stream"])
        guard FileManager.default.createFile(atPath: file.path, contents: nil) else { throw AppError.invalidResponse }
        let handle = try FileHandle(forWritingTo: file); defer { try? handle.close() }
        var buffer = Data(); var total = 0
        for try await byte in bytes {
            total += 1; guard total <= limit else { throw AppError.tooLarge }; buffer.append(byte)
            if buffer.count >= 65536 { try handle.write(contentsOf: buffer); buffer.removeAll(keepingCapacity: true); try Task.checkCancellation() }
        }
        try handle.write(contentsOf: buffer)
        guard total > 0, response.expectedContentLength < 0 || total == Int(response.expectedContentLength) else { throw AppError.invalidResponse }
        try Task.checkCancellation()
    }
    func submitFeedback(_ report: NativeFeedbackBody, bearer: String) async throws -> Int {
        let body = try JSONEncoder().encode(report)
        let receipt: NativeFeedbackReceipt = try await json(Contract.endpoint(origin, path: "/v1/native/karaoke/feedback"), body: body, bearer: bearer)
        return try receipt.validated()
    }
    func cloudLibrary(bearer: String) async throws -> CloudLibrarySnapshot {
        let value: CloudLibrarySnapshot = try await json(Contract.endpoint(origin, path: "/v1/native/profile/account"), bearer: bearer)
        return try value.validatedRead()
    }
    func saveCloudLibrary(_ mutation: CloudLibraryMutation, bearer: String) async throws -> CloudLibrarySnapshot {
        guard !mutation.values.isEmpty else { throw AppError.invalidResponse }
        let body = try JSONEncoder().encode(mutation)
        guard body.count <= 1_048_576 else { throw AppError.tooLarge }
        do { return try await json(Contract.endpoint(origin, path: "/v1/native/profile/account"), body: body, bearer: bearer) }
        catch AppError.http(404) { throw AppError.nativeAuthUnavailable }
    }
    func accountIdentity(bearer: String) async throws -> NativeAccountIdentity {
        try await json(Contract.endpoint(origin, path: "/v1/native/profile/identity"), bearer: bearer)
    }
    func editAccountIdentity(_ patch: NativeIdentityEdit, bearer: String) async throws -> NativeAccountIdentity {
        let response: NativeAccountIdentity = try await json(Contract.endpoint(origin, path: "/v1/native/profile/identity"), body: patch.body(), bearer: bearer)
        guard patch.confirmed(by: response) else { throw AppError.invalidResponse }
        return response
    }
    func cloudTrack(id: String, bearer: String) async throws -> Track {
        guard Contract.validID(id) else { throw AppError.invalidResponse }
        let page: CatalogPage = try await json(Contract.endpoint(origin, path: "/demo/catalog", query: [.init(name: "providerTrackId", value: id)]))
        if let track = page.validItems.first(where: { $0.id == id }) { return track }
        let track: Track = try await json(Contract.endpoint(origin, path: "/demo/track-metadata/\(id)"), bearer: bearer)
        guard track.valid, track.id == id else { throw AppError.invalidResponse }
        return track
    }
    func startLogin(challenge: String) async throws -> NativeLoginStart {
        guard challenge.utf8.count == 43, Contract.base64URL(challenge) else { throw AppError.invalidResponse }
        let body = try JSONSerialization.data(withJSONObject: ["challenge": challenge])
        do { return try await json(Contract.endpoint(origin, path: Contract.nativeAuth + "/start"), body: body) }
        catch AppError.http(404) { throw AppError.nativeAuthUnavailable }
    }
    func exchangeLogin(code: String, state: String, verifier: String) async throws -> NativeAccess {
        guard Contract.validState(state), verifier.utf8.count == 43, Contract.base64URL(verifier), !code.isEmpty, code.utf8.count <= 2048 else { throw AppError.invalidResponse }
        let body = try JSONSerialization.data(withJSONObject: ["code": code, "state": state, "verifier": verifier])
        let value: NativeAccess = try await json(Contract.endpoint(origin, path: Contract.nativeAuth + "/exchange"), body: body)
        return try value.validated()
    }
    func enrollDevice(publicKey: String, bearer: String) async throws -> NativeRenewalGrant {
        guard publicKey.utf8.count == 87, Contract.base64URL(publicKey) else { throw AppError.invalidResponse }
        let body = try JSONSerialization.data(withJSONObject: ["publicKey": publicKey])
        let result: NativeRenewalGrant = try await json(Contract.endpoint(origin, path: Contract.nativeAuth + "/device"), body: body, bearer: bearer)
        return try result.validated()
    }
    func renewDevice(token: String, proof: String, at: Int, name: String) async throws -> NativeAccess {
        guard Contract.validRenewalToken(token), proof.utf8.count == 86, Contract.base64URL(proof), at > 0 else { throw AppError.invalidResponse }
        let body = try JSONSerialization.data(withJSONObject: ["renewalToken": token, "proof": proof, "at": at])
        let result: NativeRenewedAccess = try await json(Contract.endpoint(origin, path: Contract.nativeAuth + "/renew"), body: body)
        return try result.access(name: name)
    }
    func nativeStoryAccess(bearer: String) async throws -> Bool {
        let result: NativeStoryAccess = try await json(Contract.endpoint(origin, path: "/v1/native/recording-story/access"), bearer: bearer)
        return result.enabled
    }
    func prepareNativeStory(file: URL, trackID: String, bearer: String) async throws -> NativeStoryHandoffReceipt {
        guard file.isFileURL, file.pathExtension.lowercased() == "mp4", Contract.validID(trackID),
              let size = try FileManager.default.attributesOfItem(atPath: file.path)[.size] as? NSNumber,
              size.int64Value >= 16, size.int64Value <= NativeStoryHandoffReceipt.maxBytes else { throw AppError.tooLarge }
        let url = try Contract.endpoint(origin, path: "/v1/native/recording-story/upload", query: [.init(name: "trackId", value: trackID)])
        var r = request(url, bearer: bearer)
        r.httpMethod = "POST"; r.timeoutInterval = 120
        r.setValue("video/mp4", forHTTPHeaderField: "Content-Type")
        r.setValue("application/json", forHTTPHeaderField: "Accept")
        let (data, response) = try await session.upload(for: r, fromFile: file)
        try validate(response, limit: 16_384, types: ["application/json"])
        guard data.count <= 16_384 else { throw AppError.tooLarge }
        try Task.checkCancellation()
        let receipt = try JSONDecoder().decode(NativeStoryHandoffReceipt.self, from: data)
        guard receipt.telegramURL() != nil else { throw AppError.invalidResponse }
        return receipt
    }
    func revokeDevice(token: String, proof: String, at: Int) async throws {
        guard Contract.validRenewalToken(token), proof.utf8.count == 86, Contract.base64URL(proof), at > 0 else { throw AppError.invalidResponse }
        let body = try JSONSerialization.data(withJSONObject: ["renewalToken": token, "proof": proof, "at": at])
        let result: NativeRevocationReceipt = try await json(Contract.endpoint(origin, path: Contract.nativeAuth + "/revoke"), body: body)
        try result.validated()
    }
    func job(_ track: Track, bearer: String) async throws -> NativeJob {
        guard Contract.validID(track.id) else { throw AppError.invalidResponse }
        return try await json(Contract.endpoint(origin, path: Contract.nativeKaraoke + "/status", query: [.init(name: "providerTrackId", value: track.id)]), bearer: bearer)
    }
    func create(_ track: Track, bearer: String, retry: String? = nil) async throws -> NativeJob {
        let body: Data, path: String
        if let retry { guard Contract.validPair(retry) else { throw AppError.invalidResponse }; body = try JSONSerialization.data(withJSONObject: ["pairOperationId": retry]); path = Contract.nativeKaraoke + "/requeue" }
        else { body = try JSONEncoder().encode(NativeCreateRequest(track: track)); path = Contract.nativeKaraoke }
        return try await json(Contract.endpoint(origin, path: path), body: body, bearer: bearer, statuses: [200, 202])
    }
    private func nativePlaybackGrant(track: Track, pair: String) async throws -> PlaybackReceipt {
        guard track.valid, track.pair == pair, NativePlayerParity.songOpensPlayer(track) else { throw AppError.lyricsReview }
        let body = try JSONSerialization.data(withJSONObject: ["pairOperationId": pair, "providerTrackId": track.id, "mediaTicket": true])
        let receipt: PlaybackReceipt
        do { receipt = try await json(Contract.endpoint(origin, path: Contract.nativeCatalog + "/playback"), body: body) }
        catch AppError.http(404) { throw AppError.nativeMediaUnavailable }
        _ = try receipt.validatedTicket(for: pair)
        _ = try Contract.media(origin, pair: pair, role: "instrumental", supplied: receipt.instrumental)
        _ = try Contract.media(origin, pair: pair, role: "vocals", supplied: receipt.vocals)
        return receipt
    }
    private func nativeLyrics(_ receipt: PlaybackReceipt, pair: String) async throws -> NativeLyricsPresentation {
        let url = try Contract.endpoint(origin, path: "\(Contract.nativeCatalog)/media/\(pair)/lyrics", query: [.init(name: "aligned", value: "1")])
        let payload: LyricsPayload = try await json(url, ticket: receipt.validatedTicket(for: pair))
        return .init(payload: payload, duration: receipt.durationSeconds)
    }
    // Retry only the lyrics for the verified, currently installed pair. A
    // changed ready pair/duration requires a fresh audio load, not a lyric mix.
    func retryLyrics(track: Track, pair: String, expectedDuration: Double) async throws -> NativeLyricsPresentation {
        guard let current = try await lookupReady(track), current.id == track.id, current.pair == pair else { throw AppError.staleMedia }
        let receipt = try await nativePlaybackGrant(track: current, pair: pair)
        guard receipt.durationSeconds == expectedDuration else { throw AppError.staleMedia }
        return try await nativeLyrics(receipt, pair: pair)
    }
    func prepare(_ selected: Track, original: Bool = false) async throws -> MediaBundle {
        let folder = try makeTempFolder()
        do {
            let music = folder.appendingPathComponent("music.mp3")
            if original {
                guard Contract.validID(selected.id) else { throw AppError.invalidResponse }
                try await audio(Contract.endpoint(origin, path: "/demo/audio/\(selected.id)"), to: music)
                return .init(directory: folder, music: music, vocals: nil, lyrics: [], expectedDuration: nil)
            }
            let track = try await exact(selected)
            guard let pair = track.pair else { throw AppError.noPair }
            func grant() async throws -> PlaybackReceipt { try await nativePlaybackGrant(track: track, pair: pair) }
            var receipt = try await grant()
            let originalReceipt = receipt
            func refreshed() async throws -> PlaybackReceipt {
                let next = try await grant()
                guard next.pairOperationId == originalReceipt.pairOperationId, next.durationSeconds == originalReceipt.durationSeconds,
                      next.instrumental == originalReceipt.instrumental, next.vocals == originalReceipt.vocals else { throw AppError.invalidResponse }
                return next
            }
            let vocal = folder.appendingPathComponent("vocals.mp3")
            func download(_ r: PlaybackReceipt) async throws {
                let ticket = try r.validatedTicket(for: pair)
                let instrumentalURL = try Contract.media(origin, pair: pair, role: "instrumental", supplied: r.instrumental)
                let vocalURL = try Contract.media(origin, pair: pair, role: "vocals", supplied: r.vocals)
                async let a: Void = audio(instrumentalURL, to: music, ticket: ticket)
                async let b: Void = audio(vocalURL, to: vocal, ticket: ticket)
                _ = try await (a, b)
            }
            do { try await download(receipt) }
            catch let error as AppError {
                guard case .http(let code) = error, [401, 404].contains(code) else { throw error }
                try Task.checkCancellation()
                try? FileManager.default.removeItem(at: music); try? FileManager.default.removeItem(at: vocal)
                receipt = try await refreshed(); try await download(receipt)
            }
            var presentation: NativeLyricsPresentation
            do {
                do { presentation = try await nativeLyrics(receipt, pair: pair) }
                catch let error as AppError {
                    guard case .http(let code) = error, [401, 404].contains(code) else { throw error }
                    receipt = try await refreshed(); presentation = try await nativeLyrics(receipt, pair: pair)
                }
            } catch { try Task.checkCancellation(); presentation = .failure(error) }
            try Task.checkCancellation()
            return .init(directory: folder, music: music, vocals: vocal, lyrics: presentation.lines, expectedDuration: receipt.durationSeconds, lyricsState: presentation.state, canonicalTrack: track)
        } catch { try? FileManager.default.removeItem(at: folder); throw error }
    }
}
func makeTempFolder() throws -> URL {
    let url = FileManager.default.temporaryDirectory.appendingPathComponent("AnyMinus-\(UUID().uuidString)", isDirectory: true)
    try FileManager.default.createDirectory(at: url, withIntermediateDirectories: false); return url
}
