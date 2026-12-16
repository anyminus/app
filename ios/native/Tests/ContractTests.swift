import XCTest
@testable import AnyMinus

final class ContractTests: XCTestCase {
    func testNativeUsernameTakenDoesNotConflateOtherConflicts() {
        let taken = Data(#"{"error":{"code":"username_taken"}}"#.utf8)
        let other = Data(#"{"error":{"code":"profile_conflict"}}"#.utf8)
        if case .usernameTaken = AppError.conflictResponse(taken) {} else { XCTFail("Expected the typed username conflict") }
        if case .http(409) = AppError.conflictResponse(other) {} else { XCTFail("Unrelated conflicts must remain generic") }
    }

    func testNativeLyricsPresentationNeverInventsUntimedPlayback() throws {
        func decode(_ value: [String: Any]) throws -> LyricsPayload { try JSONDecoder().decode(LyricsPayload.self, from: JSONSerialization.data(withJSONObject: value)) }
        let text = try decode(["state":"available","format":"TEXT","lines":[],"text":"First\nSecond"])
        let waiting = NativeLyricsPresentation(payload: text, duration: 10)
        XCTAssertEqual(waiting.state, .pendingAlignment); XCTAssertTrue(waiting.lines.isEmpty); XCTAssertTrue(waiting.state.retryable)
        let absent = try decode(["state":"absent","format":"TEXT","lines":[]])
        XCTAssertEqual(NativeLyricsPresentation(payload: absent, duration: 10).state, .absent)
        XCTAssertFalse(NativeLyricsState.absent.retryable)
        let lrc = try decode(["state":"available","format":"LRC","timing":"line","lines":[["text":"Second","startMs":3000,"endMs":12000,"startOrigin":"source"],["text":"First","startMs":1000,"endMs":10,"startOrigin":"source"],["text":"wrong","startMs":-1,"startOrigin":"source"]]])
        let result = NativeLyricsPresentation(payload: lrc, duration: 10)
        XCTAssertEqual(result.state, .available); XCTAssertEqual(result.lines.map(\.text), ["First","Second"]); XCTAssertNil(result.lines[0].endMs); XCTAssertEqual(result.lines[1].endMs, 10000)
        let feedback = try decode(["state":"available","format":"LRC","timing":"line","timingOrigin":"aligned","lines":[],"feedbackRequired":true])
        XCTAssertEqual(NativeLyricsPresentation(payload: feedback, duration: 10).state, .review)
        let sourceFeedback = try decode(["state":"available","format":"LRC","timing":"line","lines":[["text":"First","startMs":1000,"startOrigin":"source"]],"feedbackRequired":true])
        XCTAssertEqual(NativeLyricsPresentation(payload: sourceFeedback, duration: 10).state, .review)
        XCTAssertTrue(NativeLyricsPresentation(payload: sourceFeedback, duration: 10).lines.isEmpty)
        XCTAssertEqual(NativeLyricsPresentation.failure(AppError.lyricsReview).state, .review)
        XCTAssertEqual(NativeLyricsPresentation.failure(AppError.staleMedia).state, .pairChanged)
        XCTAssertEqual(NativeLyricsPresentation.failure(AppError.http(503)).state, .unavailable)
        let pair = "12345678-1234-4234-8234-123456789abc"
        var track = Track(providerTrackId: "102", title: "Song", artist: "Artist", pairOperationId: pair, lyricsFormat: "NONE", providerLyricsFormat: "TEXT")
        XCTAssertFalse(NativePlayerParity.songOpensPlayer(track))
        track.lyricsFormat = "LRC"; XCTAssertTrue(NativePlayerParity.songOpensPlayer(track))
        track.lyricsFormat = "TEXT"; XCTAssertFalse(NativePlayerParity.songOpensPlayer(track))
    }

    func testOriginalStreamingRangeContract() throws {
        let page = NativeOriginalRange.pageSize
        XCTAssertEqual(NativeOriginalRange.pageStart(7), 0)
        XCTAssertEqual(NativeOriginalRange.pageStart(page + 19), page)
        XCTAssertNil(NativeOriginalRange.pageStart(-1))
        XCTAssertNil(NativeOriginalRange.pageStart(NativeOriginalRange.maximumLength))
        XCTAssertEqual(NativeOriginalRange.requestedEnd(start: 0), page - 1)
        XCTAssertNil(NativeOriginalRange.requestedEnd(start: 1))
        let first = try XCTUnwrap(NativeOriginalRange.parse("bytes 0-1048575/1100000", start: 0, length: page))
        XCTAssertEqual(first.count, Int(page)); XCTAssertEqual(first.total, 1_100_000)
        let last = try XCTUnwrap(NativeOriginalRange.parse("bytes 1048576-1099999/1100000", start: page, length: 51_424, knownTotal: first.total))
        XCTAssertEqual(last.end, 1_099_999)
        for value in ["bytes 0-1048575/*", "bytes 0-1048575/999999999", "bytes 1-1048575/1100000", "bytes 0-1/1100000", "bytes 0-1048575/1048575"] {
            XCTAssertNil(NativeOriginalRange.parse(value, start: 0, length: page))
        }
        XCTAssertNil(NativeOriginalRange.parse("bytes 0-1048575/1100000", start: 0, length: page-1))
        XCTAssertNil(NativeOriginalRange.parse("bytes 0-1048575/1100000", start: 0, length: page, knownTotal: 1_200_000))
        XCTAssertEqual(NativeOriginalRange.requestEnd(offset: 10, length: Int.max, total: 100, allToEnd: false), 100)
        XCTAssertEqual(NativeOriginalRange.requestEnd(offset: 10, length: 1, total: 100, allToEnd: true), 100)
        XCTAssertNil(NativeOriginalRange.requestEnd(offset: -1, length: 10, total: 100, allToEnd: false))
        XCTAssertNil(NativeOriginalRange.requestEnd(offset: 10, length: -1, total: 100, allToEnd: false))
        XCTAssertThrowsError(try NativeOriginalRange.endpoint(URL(string: "https://example.invalid")!, trackID: "../private"))
        XCTAssertThrowsError(try NativeOriginalRange.endpoint(URL(string: "http://example.invalid")!, trackID: "102"))
        XCTAssertEqual(try NativeOriginalRange.endpoint(URL(string: "https://example.invalid")!, trackID: "102").absoluteString, "https://example.invalid/demo/audio/102")
    }

    func testNativeRecordingTimelinePreservesSourcePosition() throws {
        let at = try XCTUnwrap(NativeRecordingTimeline.segment(sourceDuration: 100, videoDuration: 20, start: 30, delay: 0.1))
        XCTAssertEqual(at.sourceOffset, 30, accuracy: 1e-8)
        XCTAssertEqual(at.destinationOffset, 0.1, accuracy: 1e-8); XCTAssertEqual(at.duration, 19.9, accuracy: 1e-8)
        let intro = try XCTUnwrap(NativeRecordingTimeline.segment(sourceDuration: 10, videoDuration: 4, start: 0, delay: 0.2))
        XCTAssertEqual(intro.destinationOffset, 0.2, accuracy: 1e-8); XCTAssertEqual(intro.duration, 3.8, accuracy: 1e-8)
        let negative = try XCTUnwrap(NativeRecordingTimeline.segment(sourceDuration: 10, videoDuration: 20, start: 4, delay: -1))
        XCTAssertEqual(negative, .init(sourceOffset: 5, destinationOffset: 0, duration: 5))
        XCTAssertNil(NativeRecordingTimeline.segment(sourceDuration: 10, videoDuration: 5, start: 11, delay: 0))
        XCTAssertNil(NativeRecordingTimeline.segment(sourceDuration: 10, videoDuration: .infinity, start: 0, delay: 0))
        XCTAssertEqual(NativeRecordingTimeline.lyricTime(startMs: 32000, start: 30, delay: 0.1), 2.1, accuracy: 1e-8)
    }
    func testNativeRecordingPortraitAndPresetBounds() throws {
        let size = try XCTUnwrap(NativeRecordingTimeline.portraitSize(width: 720, height: 1280))
        XCTAssertEqual(size.width, 720); XCTAssertEqual(size.height, 1280)
        let large = try XCTUnwrap(NativeRecordingTimeline.portraitSize(width: 1080, height: 1920))
        XCTAssertEqual(large.width, 720); XCTAssertEqual(large.height, 1280)
        let landscape = try XCTUnwrap(NativeRecordingTimeline.portraitSize(width: 1280, height: 720))
        XCTAssertEqual(landscape.width * 16, landscape.height * 9)
        XCTAssertLessThanOrEqual(landscape.height, 720)
        XCTAssertNil(NativeRecordingTimeline.portraitSize(width: .nan, height: 1))
        XCTAssertEqual(NativeRecordingTimeline.startingPosition(30, duration: 100), 30)
        XCTAssertEqual(NativeRecordingTimeline.startingPosition(100, duration: 100), 0)
        XCTAssertEqual(NativeRecordingTimeline.startingPosition(-1, duration: 100), 0)
        XCTAssertEqual(NativeRecordingTimeline.musicLevel(headphones: true), 0.8)
        XCTAssertEqual(NativeRecordingTimeline.musicLevel(headphones: false), 1)
    }

    func testNativePerformanceHistoryMigratesWithoutLosingFavorites() throws {
        let data = Data(#"{"favorites":[{"providerTrackId":"42","title":"Song","artist":"A"}],"playlists":[]}"#.utf8)
        var library = try JSONDecoder().decode(LibraryData.self, from: data)
        XCTAssertEqual(library.favorites.map(\.id), ["42"]); XCTAssertTrue(library.performances.isEmpty)
        let track = Track(providerTrackId: "42", title: "Song", artist: "A", pairOperationId: "123e4567-e89b-42d3-a456-426614174000", lyricsFormat: "LRC")
        var gate = NativePerformanceGate()
        XCTAssertNil(gate.start(track: track, original: true))
        XCTAssertNil(gate.start(track: library.favorites[0], original: false))
        let first = try XCTUnwrap(gate.start(track: track, original: false, now: Date(timeIntervalSince1970: 123)))
        XCTAssertNil(gate.start(track: track, original: false))
        library.record(first); library.record(first); XCTAssertEqual(library.performances.count, 1)
        gate.reset()
        let replay = try XCTUnwrap(gate.start(track: track, original: false, now: Date(timeIntervalSince1970: 456)))
        library.record(replay)
        let restored = try JSONDecoder().decode(LibraryData.self, from: JSONEncoder().encode(library))
        XCTAssertEqual(restored.performances, [replay, first]); XCTAssertEqual(restored.favorites.map(\.id), ["42"])
    }

    func testNativeShareLinkAllowsOnlyPublicNavigation() throws {
        XCTAssertEqual(NativeShareLink.track("42")?.absoluteString, "https://t.me/anyminusbot?startapp=track_42")
        let settings = NativeSharePlayback(music: 100, vocals: 15, musicMuted: false, vocalsMuted: true, pitch: -2, speed: 1.2)
        let url = try XCTUnwrap(NativeShareLink.track("42", playback: settings, time: 23))
        let start = try XCTUnwrap(URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.first?.value)
        let encoded = String(start.dropFirst(4)).replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
        let bytes = try XCTUnwrap(Data(base64Encoded: encoded + String(repeating: "=", count: (4 - encoded.count % 4) % 4)))
        XCTAssertEqual(String(decoding: bytes, as: UTF8.self), #"["t","42",{"music":100,"musicMuted":false,"pitch":-2,"speed":1.2,"vocals":15,"vocalsMuted":true},23]"#)
        XCTAssertNil(NativeShareLink.track("local:1")); XCTAssertNil(NativeShareLink.track("42", time: 901))
        XCTAssertNil(NativeShareLink.track("42", playback: .init(music: 101, vocals: 15, musicMuted: false, vocalsMuted: false, pitch: 0, speed: 1)))
        XCTAssertNil(NativeShareLink.artist("A\nB", id: nil)); XCTAssertNil(NativeShareLink.artist("A", id: "local"))
        XCTAssertNil(NativeShareLink.artist(String(repeating: "Я", count: 500), id: nil))
        XCTAssertNotNil(NativeShareLink.artist("Ёлка / A", id: "42"))
    }
    func testNativeShareSnapshotTimeAndSettingsBounds() {
        XCTAssertEqual(NativeShareLink.time(23.99), 23)
        XCTAssertEqual(NativeShareLink.time(900.9), 900)
        XCTAssertNil(NativeShareLink.time(-1)); XCTAssertNil(NativeShareLink.time(.infinity)); XCTAssertNil(NativeShareLink.time(.nan))
        XCTAssertNil(NativeSharePlayback.snapshot(music: 50.5, vocals: 15, musicMuted: false, vocalsMuted: false, pitch: 0, speed: 1))
        XCTAssertNil(NativeSharePlayback.snapshot(music: .nan, vocals: 15, musicMuted: false, vocalsMuted: false, pitch: 0, speed: 1))
        XCTAssertNil(NativeSharePlayback.snapshot(music: 100, vocals: 15, musicMuted: false, vocalsMuted: false, pitch: 0, speed: 1.05))
        XCTAssertEqual(NativeSharePlayback.snapshot(music: 100, vocals: 15, musicMuted: false, vocalsMuted: false, pitch: 0, speed: 1), .defaults)
    }

    func testNativePlayerParityReadinessAndRadio() {
        let pair = "123e4567-e89b-42d3-a456-426614174000"
        let ready = Track(providerTrackId: "42", title: "Song", artist: "Artist", pairOperationId: pair, lyricsFormat: "LRC")
        XCTAssertTrue(NativePlayerParity.songOpensPlayer(ready))
        var pending = ready; pending.lyricsFormat = "TEXT"
        XCTAssertFalse(NativePlayerParity.songOpensPlayer(pending))
        pending.lyricsFormat = nil; XCTAssertFalse(NativePlayerParity.songOpensPlayer(pending))
        pending.lyricsFormat = "NONE"; XCTAssertTrue(NativePlayerParity.songOpensPlayer(pending))
        pending.karaokeAvailable = false; XCTAssertFalse(NativePlayerParity.songOpensPlayer(pending))
        XCTAssertEqual(NativePlayerParity.defaultVocals, 15)
        XCTAssertEqual(NativePlayerParity.playDiameter, 50)
        XCTAssertEqual(NativePlayerParity.radioDelayNanoseconds, 3_500_000_000)
        XCTAssertTrue(NativePlayerParity.canAdvance(enabled: true, natural: true, foreground: true, recording: false, original: false))
        XCTAssertFalse(NativePlayerParity.canAdvance(enabled: false, natural: true, foreground: true, recording: false, original: false))
        XCTAssertFalse(NativePlayerParity.canAdvance(enabled: true, natural: false, foreground: true, recording: false, original: false))
        XCTAssertFalse(NativePlayerParity.canAdvance(enabled: true, natural: true, foreground: false, recording: false, original: false))
        XCTAssertFalse(NativePlayerParity.canAdvance(enabled: true, natural: true, foreground: true, recording: true, original: false))
        XCTAssertFalse(NativePlayerParity.canAdvance(enabled: true, natural: true, foreground: true, recording: false, original: true))
    }
    func testNativeMixerMuteAndLyricsCountdownMatchWebContract() {
        XCTAssertEqual(NativePlayerParity.effectiveVolume(73, muted: true), 0)
        XCTAssertEqual(NativePlayerParity.effectiveVolume(73, muted: false), 73)
        XCTAssertEqual(NativePlayerParity.effectiveVolume(101, muted: false), 100)
        XCTAssertEqual(NativePlayerParity.effectiveVolume(.nan, muted: false), 0)
        XCTAssertNil(NativePlayerParity.introCountdown(position: 0, firstStartMs: 4000, rate: 1))
        XCTAssertNil(NativePlayerParity.introCountdown(position: 0, firstStartMs: 10000, rate: 1))
        XCTAssertEqual(NativePlayerParity.introCountdown(position: 6, firstStartMs: 10000, rate: 1), 4)
        XCTAssertEqual(NativePlayerParity.introCountdown(position: 6, firstStartMs: 12000, rate: 2), 3)
        let next = LyricLine(text: "Next", startMs: 20000)
        XCTAssertNil(NativePlayerParity.interludeCountdown(position: 10, current: LyricLine(text: "Now", startMs: 1000), next: next, rate: 1))
        XCTAssertEqual(NativePlayerParity.interludeCountdown(position: 10, current: LyricLine(text: "Now", startMs: 1000, endMs: 5000), next: next, rate: 1), 10)
        XCTAssertNil(NativePlayerParity.interludeCountdown(position: 10, current: LyricLine(text: "Now", startMs: 1000, endMs: 10000), next: next, rate: 1))
    }
    let origin = URL(string: "https://example.test")!
    func testRecommendationQueryIsBoundedAndNative() throws {
        let url = try Contract.recommendation(origin, trackID: "42", excluding: ["1", "1", "0", "02", "42", "x"] + (100...150).map(String.init))
        let parts = try XCTUnwrap(URLComponents(url: url, resolvingAgainstBaseURL: false))
        XCTAssertEqual(parts.path, "/v1/karaoke/recommendations")
        let q = Dictionary(uniqueKeysWithValues: (parts.queryItems ?? []).map { ($0.name, $0.value ?? "") })
        XCTAssertEqual(q["trackId"], "42"); XCTAssertEqual(q["limit"], "20")
        let excluded = try XCTUnwrap(q["exclude"]).split(separator: ",").map(String.init)
        XCTAssertEqual(excluded.count, 30); XCTAssertEqual(Set(excluded).count, 30)
        XCTAssertTrue(excluded.allSatisfy(Contract.validRecommendationID)); XCTAssertFalse(excluded.contains("42"))
        XCTAssertThrowsError(try Contract.recommendation(origin, trackID: "0", excluding: []))
    }
    func testRecommendationRejectsUnreadyUntimedAndVisitedTracks() throws {
        let pair = "123e4567-e89b-42d3-a456-426614174000"
        let tracks = [Track(providerTrackId: "42", title: "Current", artist: "A", pairOperationId: pair, lyricsFormat: "LRC"), Track(providerTrackId: "43", title: "Visited", artist: "A", pairOperationId: pair, lyricsFormat: "LRC"), Track(providerTrackId: "44", title: "Untimed", artist: "A", pairOperationId: pair, lyricsFormat: "TEXT"), Track(providerTrackId: "45", title: "Unready", artist: "A", lyricsFormat: "LRC"), Track(providerTrackId: "46", title: "Next", artist: "A", pairOperationId: pair, lyricsFormat: "LRC")]
        let confirmed = tracks.map { track -> Track in var copy = track; copy.karaokeAvailable = true; return copy }
        let page = CatalogPage(items: confirmed, nextCursor: nil, catalogOnly: nil, schemaVersion: 1)
        XCTAssertEqual(try Contract.nextReady(page, after: "42", excluding: ["43"])?.id, "46")
        XCTAssertNil(try Contract.nextReady(page, after: "42", excluding: ["43", "46"]))
        XCTAssertThrowsError(try Contract.nextReady(CatalogPage(items: Array(repeating: tracks[0], count: 21), nextCursor: nil, catalogOnly: nil, schemaVersion: 1), after: "42", excluding: []))
    }
    func testRecommendationCursorContinuityAndExplicitReadiness() throws {
        let pair = "123e4567-e89b-42d3-a456-426614174000"
        var scan = RecommendationScan(trackID: "42", excluding: ["43"])
        let unknown = Track(providerTrackId: "44", title: "Unknown", artist: "A", pairOperationId: pair, lyricsFormat: "LRC")
        XCTAssertNil(try scan.accept(CatalogPage(items: [unknown], nextCursor: "abc-1", catalogOnly: nil, schemaVersion: 1)))
        XCTAssertEqual(scan.cursor, "abc-1")
        let url = try Contract.recommendation(origin, trackID: scan.trackID, excluding: scan.excluding, cursor: scan.cursor)
        XCTAssertEqual(URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.first(where: { $0.name == "cursor" })?.value, "abc-1")
        XCTAssertThrowsError(try scan.accept(CatalogPage(items: [], nextCursor: "abc-1", catalogOnly: nil, schemaVersion: 1)))
        XCTAssertThrowsError(try scan.accept(CatalogPage(items: [], nextCursor: "https://bad", catalogOnly: nil, schemaVersion: 1)))
        XCTAssertThrowsError(try scan.accept(CatalogPage(items: [], nextCursor: nil, catalogOnly: nil, schemaVersion: 2)))
        var ready = unknown; ready.karaokeAvailable = true
        XCTAssertEqual(try scan.accept(CatalogPage(items: [ready], nextCursor: nil, catalogOnly: nil, schemaVersion: 1))?.id, "44")
        XCTAssertNil(scan.cursor)
        XCTAssertFalse(NativePlayerParity.coverPlaysOriginal(ready))
        XCTAssertTrue(NativePlayerParity.coverPlaysOriginal(Track(providerTrackId: "45", title: "Original", artist: "A")))
    }
    func testArtistIdentityAndPaginationContracts() throws {
        let data = Data(#"{"schemaVersion":1,"items":[],"artists":[{"author_id":"12","name":"A"},{"author_id":"12","name":"Duplicate"},{"author_id":"bad","name":"Invalid"}],"artistId":"12","nextCursor":"20"}"#.utf8)
        let page = try JSONDecoder().decode(CatalogPage.self, from: data)
        XCTAssertEqual(page.validArtists.map(\.name), ["A"])
        XCTAssertNoThrow(try Contract.validatedArtistPage(page, expectedID: "12", cursor: nil))
        XCTAssertThrowsError(try Contract.validatedArtistPage(page, expectedID: "13", cursor: nil))
        XCTAssertThrowsError(try Contract.validatedArtistPage(page, expectedID: "12", cursor: "20"))
        let url = try Contract.artistPopular(origin, name: "A & B", artistID: "12", cursor: "20")
        XCTAssertEqual(URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.map(\.value), ["12", "20"])
        XCTAssertThrowsError(try Contract.artistPopular(origin, name: "A", artistID: nil, cursor: "20"))
    }
    func testTrackArtistReceiptsDoNotMergeHomonyms() throws {
        XCTAssertTrue(NativePlayerParity.matchesArtist("Ёлка, Другой", "елка"))
        XCTAssertFalse(NativePlayerParity.matchesArtist("Artist X", "Artist"))
        let data = Data(#"{"items":[{"providerTrackId":"42","artistCredits":[{"author_id":"10","name":"A"}]}]}"#.utf8)
        let page = try JSONDecoder().decode(TrackArtistPage.self, from: data)
        XCTAssertEqual(try page.validated(for: ["42"])["42"]?.first?.id, "10")
        XCTAssertThrowsError(try page.validated(for: ["43"]))
        XCTAssertThrowsError(try TrackArtistPage(items: page.items + page.items).validated(for: ["42", "43"]))
    }
    func testConflictResponseErrorMapping() throws {
        let paused = Data(#"{"error":{"code":"karaoke_generation_paused"}}"#.utf8)
        let review = Data(#"{"error":{"code":"lyrics_quality_review"}}"#.utf8)
        guard case .generationPaused = AppError.conflictResponse(paused) else { return XCTFail("Expected generation pause") }
        guard case .lyricsReview = AppError.conflictResponse(review) else { return XCTFail("Expected lyrics review") }
        for input in [#"{"error":{"code":"unknown"}}"#, "not JSON", "{}"] {
            guard case .http(409) = AppError.conflictResponse(Data(input.utf8)) else { return XCTFail("Expected generic conflict") }
        }
    }
    func testEncodedSearch() throws {
        let u = try Contract.search(origin, query: "  A & Б  ")
        XCTAssertEqual(URLComponents(url: u, resolvingAgainstBaseURL: false)?.queryItems?.first?.value, "A & Б")
        XCTAssertThrowsError(try Contract.search(origin, query: "a"))
    }
    func testProtectedMediaBoundary() throws {
        let pair = "12345678-1234-4234-8234-123456789abc"
        let path = "/v1/native/catalog/media/\(pair)/instrumental"
        XCTAssertEqual(try Contract.media(origin, pair: pair, role: "instrumental", supplied: path).path, path)
        XCTAssertThrowsError(try Contract.media(origin, pair: pair, role: "instrumental", supplied: "https://wrong.test" + path))
        XCTAssertThrowsError(try Contract.media(origin, pair: pair, role: "instrumental", supplied: path + "?secret=x"))
        XCTAssertThrowsError(try Contract.media(origin, pair: pair, role: "vocals", supplied: path))
        XCTAssertThrowsError(try Contract.media(origin, pair: pair, role: "instrumental", supplied: path.replacingOccurrences(of: "/v1/native", with: "/demo")))
    }
    func testNativeReceiptRequiresScopedTicketAndBoundedLifetime() throws {
        let pair = "12345678-1234-4234-8234-123456789abc"
        let token = "v1." + String(repeating: "a", count: 16) + ".fixture"
        let receipt = PlaybackReceipt(pairOperationId: pair, durationSeconds: 30, instrumental: "/unused", vocals: "/unused", mediaTicket: token, mediaTicketExpiresIn: 300)
        XCTAssertEqual(try receipt.validatedTicket(for: pair), token)
        XCTAssertThrowsError(try receipt.validatedTicket(for: "22345678-1234-4234-8234-123456789abc"))
        for (ticket, expires) in [(nil as String?, 300), ("cookie", 300), (token, 301), (token, 0), (token, -1)] {
            let invalid = PlaybackReceipt(pairOperationId: pair, durationSeconds: 30, instrumental: "/unused", vocals: "/unused", mediaTicket: ticket, mediaTicketExpiresIn: expires)
            XCTAssertThrowsError(try invalid.validatedTicket(for: pair))
        }
        XCTAssertFalse(Contract.validTicket(token + String(repeating: "a", count: 8192)))
    }
    func testLRC() {
        let lines = parseLRC("[00:02.30][00:05.001]Привет\n[00:99.00]bad\n[00:01]Начало")
        XCTAssertEqual(lines.map(\.startMs), [1000, 2300, 5001])
    }
    func testReadyGate() throws {
        let json = #"{"providerTrackId":"1","title":"Track","artist":"Artist","karaokeStatus":{"state":"ready","pairOperationId":"12345678-1234-4234-8234-123456789abc","karaokeAvailable":false}}"#
        let track = try JSONDecoder().decode(Track.self, from: Data(json.utf8))
        XCTAssertNil(track.pair)
    }
    func testDuplicateRows() throws {
        let json = #"{"items":[{"providerTrackId":"1","title":"Track","artist":"Artist"},{"providerTrackId":"1","title":"Duplicate","artist":"Artist"},{"providerTrackId":"../","title":"Bad","artist":"Artist"}]}"#
        let page = try JSONDecoder().decode(CatalogPage.self, from: Data(json.utf8))
        XCTAssertEqual(page.validItems.map(\.id), ["1"])
    }
    func testNativeLoginAuthorizationURL() throws {
        let state = String(repeating: "s", count: 48), challenge = String(repeating: "v", count: 43)
        var components = URLComponents(string: "https://oauth.telegram.org/auth")!
        components.queryItems = [URLQueryItem(name: "client_id", value: "123"), .init(name: "redirect_uri", value: "https://example.test/v1/native/auth/telegram/callback"), .init(name: "response_type", value: "code"), .init(name: "scope", value: "openid profile"), .init(name: "state", value: state), .init(name: "code_challenge", value: challenge), .init(name: "code_challenge_method", value: "S256")]
        let valid = NativeLoginStart(url: components.url!.absoluteString, state: state, expiresIn: 600)
        XCTAssertEqual(try valid.authorizationURL(challenge: challenge, origin: origin), components.url)
        XCTAssertThrowsError(try valid.authorizationURL(challenge: String(repeating: "x", count: 43), origin: origin))
        XCTAssertThrowsError(try valid.authorizationURL(challenge: challenge, origin: URL(string: "https://wrong.test")!))
        let foreign = NativeLoginStart(url: valid.url.replacingOccurrences(of: "oauth.telegram.org", with: "wrong.test"), state: state, expiresIn: 600)
        XCTAssertThrowsError(try foreign.authorizationURL(challenge: challenge, origin: origin))
        components.queryItems?.append(.init(name: "state", value: state))
        XCTAssertThrowsError(try NativeLoginStart(url: components.url!.absoluteString, state: state, expiresIn: 600).authorizationURL(challenge: challenge, origin: origin))
    }
    func testNativeCallbackRejectsWrongStateHostAndDuplicateParameters() throws {
        let state = String(repeating: "s", count: 48)
        let good = "anyminus-native://telegram-login?state=\(state)&code=opaque%26code"
        XCTAssertEqual(try Contract.loginCode(URL(string: good)!, state: state), "opaque&code")
        for bad in [good + "&code=duplicate", good + "&access_token=secret", good.replacingOccurrences(of: "telegram-login", with: "wrong"), good.replacingOccurrences(of: "anyminus-native", with: "https")] {
            XCTAssertThrowsError(try Contract.loginCode(URL(string: bad)!, state: state))
        }
        XCTAssertThrowsError(try Contract.loginCode(URL(string: good)!, state: String(repeating: "a", count: 48)))
        XCTAssertThrowsError(try Contract.loginCode(URL(string: "anyminus-native://telegram-login?state=\(state)&error=access_denied")!, state: state))
    }
    func testNativeAccessLimits() throws {
        XCTAssertEqual(try NativeAccess(accessToken: "head.body.signature", tokenType: "Bearer", expiresIn: 1800, name: "Fixture").validated().name, "Fixture")
        for token in ["no-token", "a..b", "a.b.c\n", "a.b.c&"] {
            XCTAssertThrowsError(try NativeAccess(accessToken: token, tokenType: "Bearer", expiresIn: 1800, name: "Fixture").validated())
        }
        XCTAssertThrowsError(try NativeAccess(accessToken: "a.b.c", tokenType: "Bearer", expiresIn: 1801, name: "Fixture").validated())
    }
    func testGenerationPayloadUsesOnlyActualMetadata() throws {
        let good = Track(providerTrackId: "123", title: " Song ", artist: "Artist", durationMs: 180000)
        let request = try NativeCreateRequest(track: good)
        XCTAssertEqual(request.title, "Song"); XCTAssertEqual(request.durationMs, 180000)
        XCTAssertThrowsError(try NativeCreateRequest(track: Track(providerTrackId: "123", title: "Song", artist: "Artist")))
        XCTAssertThrowsError(try NativeCreateRequest(track: Track(providerTrackId: "bad", title: "Song", artist: "Artist", durationMs: 180000)))
        XCTAssertThrowsError(try NativeCreateRequest(track: Track(providerTrackId: "123", title: "Song", artist: "Artist", durationMs: .infinity)))
    }
    func testGenerationStatusAndRetryBoundary() throws {
        let id = "12345678-1234-4234-8234-123456789abc"
        let queued = try JSONDecoder().decode(NativeJob.self, from: Data(#"{"state":"queued"}"#.utf8))
        XCTAssertTrue(queued.active); XCTAssertNil(queued.retryID)
        let failed = try JSONDecoder().decode(NativeJob.self, from: Data("{\"state\":\"failed\",\"jobId\":\"\(id)\",\"retryable\":true}".utf8))
        XCTAssertEqual(failed.retryID, id)
        XCTAssertThrowsError(try JSONDecoder().decode(NativeJob.self, from: Data(#"{"state":"invented"}"#.utf8)))
        let bad = try JSONDecoder().decode(NativeJob.self, from: Data(#"{"state":"failed","jobId":"wrong","retryable":true}"#.utf8))
        XCTAssertNil(bad.retryID)
    }
    func testCloudLibraryReadPreservesOrderAndAccountBoundary() throws {
        let id = "12345678-1234-4234-8234-123456789abc"
        let playlist = "22345678-1234-4234-8234-123456789abc"
        let values = ["anyminus:real-favorites": "[\"3\",\"2\",\"3\"]", "anyminus:real-playlists": "[{\"id\":\"\(playlist)\",\"name\":\"Music\",\"trackIds\":[\"3\",\"1\"]}]", "anyminus:real-favorite-playlists": "[\"\(playlist)\"]"]
        let data = try JSONSerialization.data(withJSONObject: ["exists": true, "accountId": id, "revision": 4, "values": values, "created": false, "conflict": false])
        let snapshot = try JSONDecoder().decode(CloudLibrarySnapshot.self, from: data)
        XCTAssertEqual(snapshot.favorites, ["3", "2", "3"])
        XCTAssertEqual(snapshot.playlists.first?.trackIds, ["3", "1"])
        XCTAssertTrue(snapshot.isFavoritePlaylist(playlist.uppercased()))
        XCTAssertEqual(snapshot.revision, 4)
    }
    func testCloudLibraryMissingAndInvalidValuesAreDistinct() throws {
        let id = "12345678-1234-4234-8234-123456789abc"
        func decode(exists: Bool, revision: Int, values: [String: String], conflict: Bool = false) throws -> CloudLibrarySnapshot {
            let bytes = try JSONSerialization.data(withJSONObject: ["exists": exists, "accountId": id, "revision": revision, "values": values, "created": false, "conflict": conflict])
            return try JSONDecoder().decode(CloudLibrarySnapshot.self, from: bytes)
        }
        XCTAssertFalse(try decode(exists: false, revision: 0, values: [:]).exists)
        XCTAssertTrue(try decode(exists: true, revision: 1, values: [:]).exists)
        XCTAssertThrowsError(try decode(exists: false, revision: 0, values: ["anyminus:real-favorites": "[]"]))
        XCTAssertThrowsError(try decode(exists: true, revision: 0, values: [:]))
        XCTAssertThrowsError(try decode(exists: true, revision: 1, values: ["anyminus:real-favorites": "[\"../\"]"]))
        XCTAssertThrowsError(try decode(exists: true, revision: 1, values: [:], conflict: true).validatedRead())
    }
}


extension ContractTests {
    private func cloudSnapshot(revision: Int, exists: Bool = true, favorites: [String] = [], playlists: [CloudPlaylist] = [], created: Bool = false, conflict: Bool = false, account: String = "12345678-1234-4234-8234-123456789abc") throws -> CloudLibrarySnapshot {
        let values = exists ? ["anyminus:real-favorites": String(decoding: try JSONEncoder().encode(favorites), as: UTF8.self), "anyminus:real-playlists": String(decoding: try JSONEncoder().encode(playlists), as: UTF8.self)] : [:]
        let data = try JSONSerialization.data(withJSONObject: ["exists": exists, "accountId": account, "revision": revision, "values": values, "created": created, "conflict": conflict])
        return try JSONDecoder().decode(CloudLibrarySnapshot.self, from: data)
    }
    func testCloudLibraryPatchOnlyChangedKeysAndExactRevision() throws {
        let base = try cloudSnapshot(revision: 7, favorites: ["1", "2"])
        var draft = CloudLibraryDraft(base)
        draft.add("3", to: ""); draft.add("3", to: ""); draft.add("../", to: "")
        let edit = try CloudLibraryMutation(base: base, draft: draft)
        XCTAssertEqual(edit.action, "patch"); XCTAssertEqual(edit.revision, 7)
        XCTAssertEqual(edit.values, [CloudLibraryMutation.favoritesKey: "[\"1\",\"2\",\"3\"]"])
        XCTAssertTrue(try CloudLibraryMutation(base: base, draft: CloudLibraryDraft(base)).values.isEmpty)
        XCTAssertTrue(try edit.accepted(cloudSnapshot(revision: 8, favorites: ["1", "2", "3"]), base: base))
        XCTAssertThrowsError(try edit.accepted(cloudSnapshot(revision: 8, favorites: ["2"]), base: base))
        XCTAssertThrowsError(try edit.accepted(cloudSnapshot(revision: 8, favorites: ["1", "2", "3"], account: "22345678-1234-4234-8234-123456789abc"), base: base))
    }
    func testCloudLibraryConflictAndBootstrapRaceAreNotSuccess() throws {
        let base = try cloudSnapshot(revision: 3, favorites: ["1"])
        var draft = CloudLibraryDraft(base); draft.add("2", to: "")
        let edit = try CloudLibraryMutation(base: base, draft: draft)
        XCTAssertFalse(try edit.accepted(cloudSnapshot(revision: 4, favorites: ["9"], conflict: true), base: base))
        XCTAssertThrowsError(try edit.accepted(cloudSnapshot(revision: 2), base: base))
        let missing = try cloudSnapshot(revision: 0, exists: false)
        let boot = try CloudLibraryMutation(base: missing, draft: CloudLibraryDraft(missing))
        XCTAssertEqual(boot.action, "bootstrap"); XCTAssertNil(boot.revision); XCTAssertEqual(boot.values.count, 3)
        XCTAssertFalse(try boot.accepted(cloudSnapshot(revision: 1, favorites: ["9"]), base: missing))
        XCTAssertTrue(try boot.accepted(cloudSnapshot(revision: 1, created: true), base: missing))
    }
    func testCloudPlaylistEditingPreservesOtherKeysAndLimits() throws {
        let id = "12345678-1234-4234-8234-123456789abc"
        let base = try cloudSnapshot(revision: 2, favorites: ["1"], playlists: [.init(id: id, name: "Music", trackIds: ["2"])])
        var draft = CloudLibraryDraft(base)
        draft.add("3", to: id); draft.add("3", to: id); draft.toggleFavoritePlaylist(id)
        let edit = try CloudLibraryMutation(base: base, draft: draft)
        XCTAssertEqual(Set(edit.values.keys), [CloudLibraryMutation.playlistsKey, CloudLibraryMutation.favoritePlaylistsKey])
        XCTAssertEqual(draft.playlists[0].trackIds, ["2", "3"])
        draft.removePlaylist(id); XCTAssertTrue(draft.favoritePlaylists.isEmpty)
        XCTAssertThrowsError(try draft.createPlaylist(String(repeating: "a", count: 61)))
        XCTAssertThrowsError(try draft.createPlaylist("  "))
        try draft.createPlaylist("  New  "); XCTAssertEqual(draft.playlists.first?.name, "New")
        draft.favorites = ["bad"]; XCTAssertThrowsError(try CloudLibraryMutation(base: base, draft: draft))
    }
    func testGuestImportIsExplicitAndValidated() throws {
        let track = Track(providerTrackId: "5", title: "Fixture", artist: "Fixture")
        let guest = LibraryData(favorites: [track], playlists: [Playlist(name: "Local", tracks: [track])])
        let draft = try CloudLibraryDraft(guest: guest)
        XCTAssertEqual(draft.favorites, ["5"]); XCTAssertEqual(draft.playlists.first?.trackIds, ["5"])
        XCTAssertEqual(guest.favorites.count, 1)
        XCTAssertThrowsError(try CloudLibraryDraft(guest: LibraryData(favorites: [Track(providerTrackId: "bad", title: "x", artist: "y")], playlists: [])))
    }
}


extension ContractTests {
    func testNativeRenewalGrantBoundsAndProofDomain() throws {
        let token = "head.body.signature"
        XCTAssertEqual(try NativeRenewalGrant(renewalToken: token, expiresIn: 2_592_000).validated().expiresIn, 2_592_000)
        XCTAssertThrowsError(try NativeRenewalGrant(renewalToken: token, expiresIn: 2_592_001).validated())
        XCTAssertThrowsError(try NativeRenewalGrant(renewalToken: "bad", expiresIn: 60).validated())
        let proof = try Contract.nativeRenewProofMessage(token: token, at: 123456)
        XCTAssertEqual(String(decoding: proof, as: UTF8.self), "anyminus-native-renew-v1\nhead.body.signature\n123456")
        XCTAssertThrowsError(try Contract.nativeRenewProofMessage(token: token, at: 0))
        XCTAssertThrowsError(try Contract.nativeRenewProofMessage(token: "x.y.z\n", at: 123456))
    }
    func testDeviceRecordExpiresAndCannotCrossOrigin() throws {
        let now = Date(timeIntervalSince1970: 123456)
        let record = NativeDeviceRecord(origin: origin.absoluteString, name: "Fixture", renewalToken: "a.b.c", privateKey: Data(repeating: 1, count: 32), expiresAt: 123456 + 300)
        XCTAssertTrue(record.valid(for: origin, now: now))
        XCTAssertFalse(record.valid(for: URL(string: "https://wrong.test")!, now: now))
        XCTAssertFalse(record.valid(for: origin, now: now.addingTimeInterval(301)))
        XCTAssertEqual(try JSONDecoder().decode(NativeDeviceRecord.self, from: JSONEncoder().encode(record)), record)
    }
    func testRenewedAccessStillRequiresShortLifetime() throws {
        XCTAssertEqual(try NativeRenewedAccess(accessToken: "a.b.c", tokenType: "Bearer", expiresIn: 1800).access(name: "Fixture").name, "Fixture")
        XCTAssertThrowsError(try NativeRenewedAccess(accessToken: "a.b.c", tokenType: "Bearer", expiresIn: 1801).access(name: "Fixture"))
        XCTAssertThrowsError(try NativeRenewedAccess(accessToken: "a.b.c", tokenType: "Other", expiresIn: 1800).access(name: "Fixture"))
    }
}

extension ContractTests {
    func testNativeOrderBookRequiresExactVerifiedReadyReceipt() throws {
        let scope = UUID(), other = UUID(), pair = "12345678-1234-4234-8234-123456789abc"
        let track = Track(providerTrackId: "42", title: "Song", artist: "Artist")
        var book = NativeOrderBook(); book.bind(scope)
        let token = try XCTUnwrap(book.begin(track, scope: scope))
        XCTAssertNil(book.begin(track, scope: scope))
        XCTAssertNil(book.entry("42", scope: other))
        func job(_ value: String) throws -> NativeJob { try JSONDecoder().decode(NativeJob.self, from: Data(value.utf8)) }
        book.apply(id: "42", scope: scope, requestID: token, job: try job(#"{"state":"running"}"#), receipt: nil)
        XCTAssertEqual(book.entry("42", scope: scope)?.phase, .queued)
        book.apply(id: "42", scope: scope, requestID: token, job: try job(#"{"state":"running","processingStarted":true}"#), receipt: nil)
        XCTAssertEqual(book.entry("42", scope: scope)?.phase, .processing)
        book.apply(id: "42", scope: scope, requestID: token, job: try job(#"{"state":"running","stage":"publishing"}"#), receipt: nil)
        XCTAssertEqual(book.entry("42", scope: scope)?.phase, .publishing)
        let ready = try job("{\"state\":\"ready\",\"pairOperationId\":\"\(pair)\",\"lyricsFormat\":\"LRC\"}")
        let wrong = Track(providerTrackId: "43", title: "Song", artist: "Artist", pairOperationId: pair, lyricsFormat: "LRC")
        book.apply(id: "42", scope: scope, requestID: token, job: ready, receipt: wrong)
        XCTAssertEqual(book.entry("42", scope: scope)?.phase, .lyricsUnknown)
        var verified = Track(providerTrackId: "42", title: "Song", artist: "Artist", pairOperationId: pair, lyricsFormat: "LRC")
        verified.karaokeAvailable = false
        book.apply(id: "42", scope: scope, requestID: token, job: ready, receipt: verified)
        XCTAssertEqual(book.entry("42", scope: scope)?.phase, .lyricsUnknown)
        verified.karaokeAvailable = true
        book.apply(id: "42", scope: scope, requestID: token, job: try job(#"{"state":"ready","lyricsPreparationState":"pending","lyricsFormat":"TEXT"}"#), receipt: verified)
        XCTAssertEqual(book.entry("42", scope: scope)?.phase, .lyricsPending)
        book.apply(id: "42", scope: scope, requestID: token, job: ready, receipt: verified)
        XCTAssertEqual(book.entry("42", scope: scope)?.phase, .ready)
        XCTAssertTrue(book.batch(scope: scope, offset: 0).isEmpty)
        book.bind(other)
        book.apply(id: "42", scope: scope, requestID: token, job: ready, receipt: verified)
        XCTAssertTrue(book.entries.isEmpty)
    }
    func testNativeOrderBookDoesNotRetryAmbiguousPostOrCrossSession() throws {
        let scope = UUID(), track = Track(providerTrackId: "42", title: "Song", artist: "Artist"), now = Date(timeIntervalSince1970: 100)
        var book = NativeOrderBook(); book.bind(scope)
        let token = try XCTUnwrap(book.begin(track, scope: scope, now: now))
        book.remove(id: track.id, scope: scope); XCTAssertNotNil(book.entry(track.id, scope: scope))
        book.uncertain(id: track.id, scope: scope, requestID: token, message: "timeout")
        XCTAssertEqual(book.entry(track.id, scope: scope)?.phase, .uncertain)
        book.remove(id: track.id, scope: scope); XCTAssertNil(book.begin(track, scope: scope))
        let none = try JSONDecoder().decode(NativeJob.self, from: Data(#"{"state":"none"}"#.utf8))
        book.apply(id: track.id, scope: scope, requestID: token, job: none, receipt: nil, now: now.addingTimeInterval(120))
        XCTAssertNil(book.begin(track, scope: scope))
        book.apply(id: track.id, scope: scope, requestID: token, job: none, receipt: nil, now: now.addingTimeInterval(121))
        XCTAssertEqual(book.entry(track.id, scope: scope)?.phase, .failed)
        let retry = try XCTUnwrap(book.begin(track, scope: scope))
        XCTAssertNotEqual(retry, token)
        book.uncertain(id: track.id, scope: scope, requestID: token, message: "stale")
        XCTAssertEqual(book.entry(track.id, scope: scope)?.phase, .submitting)
        book.bind(nil); XCTAssertTrue(book.entries.isEmpty); XCTAssertNil(book.begin(track, scope: scope))
    }
    func testNativeOrderBookBoundsAndRoundRobin() throws {
        var book = NativeOrderBook(); let scope = UUID(); book.bind(scope)
        let queued = try JSONDecoder().decode(NativeJob.self, from: Data(#"{"state":"queued"}"#.utf8))
        for i in 1...50 {
            let track = Track(providerTrackId: String(i), title: "Song", artist: "Artist")
            let token = try XCTUnwrap(book.begin(track, scope: scope))
            book.apply(id: track.id, scope: scope, requestID: token, job: queued, receipt: nil)
        }
        XCTAssertNil(book.begin(Track(providerTrackId: "51", title: "Song", artist: "Artist"), scope: scope))
        XCTAssertEqual(book.entries.count, 50)
        XCTAssertEqual(book.batch(scope: scope, offset: 0).map(\.id), ["50", "49", "48"])
        XCTAssertEqual(book.batch(scope: scope, offset: 49).map(\.id), ["1", "50", "49"])
        XCTAssertTrue(book.batch(scope: UUID(), offset: 0).isEmpty)
    }
    func testCoachOmitsUnavailableControlsAndGroupsPitchWithSpeed() {
        let steps = AMCoachStep.steps(hasCover: false, timed: false, next: false, video: false)
        XCTAssertEqual(steps, [.artist, .transport, .focus, .mixer, .pitch])
        XCTAssertEqual(AMCoachStep.steps(hasCover: true, timed: true, next: true, video: true), AMCoachStep.allCases)
        XCTAssertEqual(AMCoachStep.allCases.filter(\.expandsMixer), [.mixer, .pitch])
        XCTAssertEqual(AMCoachStep.pitch.title, "Тональность и скорость")
    }
}


extension ContractTests {
    func testNativeCloudScopeRejectsStaleCallbacksAndConcurrentWriters() throws {
        var state = NativeCloudState()
        let a = UUID(), b = UUID(); state.bind(a)
        let op = try XCTUnwrap(state.begin(scope: a))
        XCTAssertNil(state.begin(scope: a))
        try state.accept(cloudSnapshot(revision: 7, favorites: ["1"]), scope: a, operation: op)
        state.bind(b)
        XCTAssertNil(state.snapshot); XCTAssertNil(state.accountID); XCTAssertEqual(state.revisionFloor, 0)
        let next = try XCTUnwrap(state.begin(scope: b))
        XCTAssertThrowsError(try state.accept(cloudSnapshot(revision: 8), scope: a, operation: op))
        state.finish(scope: a, operation: op)
        XCTAssertEqual(state.operation, next)
        try state.accept(cloudSnapshot(revision: 1, account: "22345678-1234-4234-8234-123456789abc"), scope: b, operation: next)
        state.bind(nil); XCTAssertNil(state.snapshot); XCTAssertNil(state.operation)
    }
    func testNativeCloudReceiptAndReadRevisionFence() throws {
        var state = NativeCloudState(); let scope = UUID(); state.bind(scope)
        let op = try XCTUnwrap(state.begin(scope: scope))
        let base = try cloudSnapshot(revision: 7, favorites: ["1", "1", "2"])
        try state.accept(base, scope: scope, operation: op)
        var draft = CloudLibraryDraft(base); draft.toggleFavorite("1"); draft.toggleFavorite("3")
        XCTAssertEqual(draft.favorites, ["2", "3"])
        draft.toggleFavorite("../"); XCTAssertEqual(draft.favorites, ["2", "3"])
        let patch = try CloudLibraryMutation(base: base, draft: draft)
        let receipt = try cloudSnapshot(revision: 8, favorites: ["2", "3"])
        XCTAssertTrue(try patch.accepted(receipt, base: base))
        try state.noteReceipt(receipt, scope: scope, operation: op)
        XCTAssertNil(state.snapshot); XCTAssertEqual(state.revisionFloor, 8)
        state.finish(scope: scope, operation: op)
        let read = try XCTUnwrap(state.begin(scope: scope))
        XCTAssertThrowsError(try state.accept(base, scope: scope, operation: read))
        XCTAssertThrowsError(try state.accept(cloudSnapshot(revision: 9, account: "22345678-1234-4234-8234-123456789abc"), scope: scope, operation: read))
        try state.accept(receipt, scope: scope, operation: read)
        XCTAssertEqual(state.snapshot?.favorites, ["2", "3"])
        state.invalidate(scope: scope, operation: read)
        XCTAssertNil(state.snapshot); XCTAssertEqual(state.revisionFloor, 8)
    }
    func testNativeCloudExplicitBootstrapAndConflictReceipt() throws {
        var state = NativeCloudState(); let scope = UUID(); state.bind(scope)
        let op = try XCTUnwrap(state.begin(scope: scope)); let base = try cloudSnapshot(revision: 0, exists: false)
        try state.accept(base, scope: scope, operation: op)
        let boot = try CloudLibraryMutation(base: base, draft: CloudLibraryDraft(base))
        let winner = try cloudSnapshot(revision: 1, favorites: ["9"], conflict: true)
        XCTAssertFalse(try boot.accepted(winner, base: base))
        try state.noteReceipt(winner, scope: scope, operation: op)
        XCTAssertNil(state.snapshot)
        XCTAssertThrowsError(try state.accept(winner, scope: scope, operation: op))
        try state.accept(cloudSnapshot(revision: 1, favorites: ["9"]), scope: scope, operation: op)
        XCTAssertEqual(state.snapshot?.favorites, ["9"])
    }
}

extension ContractTests {
    func testNativePlaylistShareWireAndBounds() throws {
        let url = try XCTUnwrap(NativeShareLink.playlist(["42", "7", "0003"]))
        let start = try XCTUnwrap(URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.first?.value)
        let encoded = String(start.dropFirst(4)).replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
        let bytes = try XCTUnwrap(Data(base64Encoded: encoded + String(repeating: "=", count: (4 - encoded.count % 4) % 4)))
        XCTAssertEqual(String(decoding: bytes, as: UTF8.self), #"["p",["42","7","0003"]]"#)
        XCTAssertNotNil(NativeShareLink.playlist((1...30).map(String.init)))
        XCTAssertNil(NativeShareLink.playlist([]))
        XCTAssertNil(NativeShareLink.playlist(["42", "42"]))
        XCTAssertNil(NativeShareLink.playlist(["local:1"]))
        XCTAssertNil(NativeShareLink.playlist((1...31).map(String.init)))
        XCTAssertNil(NativeShareLink.playlist((1...30).map { "123456789012345678" + String(format: "%02d", $0) }))
    }
    func testNativeGuestSavedCollectionsMigrationAndExplicitImport() throws {
        let one = Playlist(name: "One"), two = Playlist(name: "Two"), absent = UUID()
        let legacy = try JSONSerialization.data(withJSONObject: ["favorites": [], "playlists": try JSONSerialization.jsonObject(with: JSONEncoder().encode([one, two]))])
        var guest = try JSONDecoder().decode(LibraryData.self, from: legacy)
        XCTAssertTrue(guest.savedPlaylists.isEmpty)
        guest.toggleFavoritePlaylist(absent); XCTAssertTrue(guest.savedPlaylists.isEmpty)
        guest.toggleFavoritePlaylist(two.id); guest.toggleFavoritePlaylist(one.id)
        XCTAssertEqual(guest.savedPlaylists.map(\.id), [two.id, one.id])
        let decoded = try JSONDecoder().decode(LibraryData.self, from: JSONEncoder().encode(guest))
        XCTAssertEqual(decoded.favoritePlaylists, [two.id, one.id])
        XCTAssertEqual(try CloudLibraryDraft(guest: decoded).favoritePlaylists, [two.id, one.id].map { $0.uuidString.lowercased() })
        guest.deletePlaylist(two.id); XCTAssertEqual(guest.favoritePlaylists, [one.id])
        guest.toggleFavoritePlaylist(one.id); XCTAssertTrue(guest.savedPlaylists.isEmpty)
        let invalid = LibraryData(playlists: [one, two], favoritePlaylists: [absent, one.id, one.id, two.id])
        XCTAssertEqual(invalid.favoritePlaylists, [one.id, two.id])
    }
    func testNativeCloudSavedCollectionsResolveOnlyExistingIDs() throws {
        let one = CloudPlaylist(id: "12345678-1234-4234-8234-123456789abc", name: "One", trackIds: ["1"])
        let two = CloudPlaylist(id: "22345678-1234-4234-8234-123456789abc", name: "Two", trackIds: ["2"])
        let values = ["anyminus:real-playlists": String(decoding: try JSONEncoder().encode([one, two]), as: UTF8.self), "anyminus:real-favorite-playlists": String(decoding: try JSONEncoder().encode([two.id.uppercased(), UUID().uuidString, two.id, one.id]), as: UTF8.self)]
        let data = try JSONSerialization.data(withJSONObject: ["exists": true, "accountId": UUID().uuidString, "revision": 1, "values": values, "created": false, "conflict": false])
        let value = try JSONDecoder().decode(CloudLibrarySnapshot.self, from: data)
        XCTAssertEqual(value.savedPlaylists, [two, one])
        var draft = CloudLibraryDraft(value); draft.toggleFavoritePlaylist(two.id)
        XCTAssertFalse(draft.favoritePlaylists.contains { $0.caseInsensitiveCompare(two.id) == .orderedSame })
    }
}

extension ContractTests {
    func testNativeOrderArchiveRevalidatesReadyAndAmbiguousOrders() throws {
        let scope = UUID(), account = UUID(), pair = "12345678-1234-4234-8234-123456789abc"
        let first = Track(providerTrackId: "42", title: "Song", artist: "Artist", pairOperationId: pair, lyricsFormat: "LRC")
        var book = NativeOrderBook(); book.bind(scope)
        let token = try XCTUnwrap(book.begin(first, scope: scope))
        let ready = try JSONDecoder().decode(NativeJob.self, from: Data("{\"state\":\"ready\",\"pairOperationId\":\"\(pair)\",\"lyricsFormat\":\"LRC\"}".utf8))
        book.apply(id: first.id, scope: scope, requestID: token, job: ready, receipt: first)
        XCTAssertEqual(book.entries.first?.phase, .ready)
        _ = book.begin(Track(providerTrackId: "43", title: "Second", artist: "Artist"), scope: scope)
        let data = try JSONEncoder().encode(NativeOrderArchive(accountID: account, orders: book.entries))
        let wire = String(decoding: data, as: UTF8.self)
        XCTAssertFalse(wire.contains(pair)); XCTAssertFalse(wire.contains("requestID")); XCTAssertFalse(wire.contains("phase"))
        XCTAssertThrowsError(try NativeOrderArchive.decode(data, account: UUID()))
        let recovered = try NativeOrderArchive.decode(data, account: account)
        XCTAssertEqual(recovered.map(\.id), ["43", "42"])
        XCTAssertTrue(recovered.allSatisfy { $0.phase == .uncertain && $0.track.pair == nil && $0.job == nil && $0.pollable })
        let newScope = UUID(); book.bind(newScope); book.restore(recovered, scope: scope); XCTAssertTrue(book.entries.isEmpty)
        book.restore(recovered, scope: newScope)
        XCTAssertNil(book.begin(first, scope: newScope)); XCTAssertNotEqual(book.entry(first.id, scope: newScope)?.requestID, token)
    }
    func testNativeOrderArchiveRestoreKeepsLiveRequestAndRejectsBadData() throws {
        let account = UUID(), scope = UUID()
        let track = Track(providerTrackId: "42", title: "Song", artist: "Artist")
        var book = NativeOrderBook(); book.bind(scope)
        let current = try XCTUnwrap(book.begin(track, scope: scope))
        let entry = NativeOrder(requestID: UUID(), track: track, requestedAt: Date())
        let archive = NativeOrderArchive(accountID: account, orders: [entry])
        book.restore(try archive.validated(account: account), scope: scope)
        XCTAssertEqual(book.entries.count, 1); XCTAssertEqual(book.entries.first?.requestID, current)
        XCTAssertThrowsError(try NativeOrderArchive(accountID: account, orders: [entry, entry]).validated(account: account))
        XCTAssertThrowsError(try NativeOrderArchive.decode(Data(repeating: 0, count: NativeOrderArchive.maxBytes + 1), account: account))
        let unsafe = NativeOrder(requestID: UUID(), track: .init(providerTrackId: "../42", title: "Song", artist: "Artist"), requestedAt: Date())
        XCTAssertTrue(try NativeOrderArchive(accountID: account, orders: [unsafe]).validated(account: account).isEmpty)
    }
    func testCloudHistoryReadPreservesRepeatsAndLegacyEntries() throws {
        let raw = #"["42",{"trackId":"7","startedAt":"2026-12-14T19:33:00.123Z"},{"trackId":"42","startedAt":null}]"#
        let history = try XCTUnwrap(CloudPerformance.read(raw))
        XCTAssertEqual(history.map(\.trackId), ["42", "7", "42"])
        XCTAssertNil(history[0].startedAt); XCTAssertNotNil(history[1].startedAt); XCTAssertNil(history[2].startedAt)
        XCTAssertEqual(CloudPerformance.read(nil), [])
        XCTAssertNil(CloudPerformance.read(#"[{"trackId":"../42","startedAt":null}]"#))
        XCTAssertNil(CloudPerformance.read(#"[{"trackId":"42","startedAt":"yesterday"}]"#))
        XCTAssertNil(CloudPerformance.read(#"[{"trackId":"42"}]"#))
        let values = ["anyminus:real-history": raw]
        let data = try JSONSerialization.data(withJSONObject: ["exists": true, "accountId": UUID().uuidString, "revision": 1, "values": values, "created": false, "conflict": false])
        let base = try JSONDecoder().decode(CloudLibrarySnapshot.self, from: data)
        XCTAssertEqual(base.history, history)
        var draft = CloudLibraryDraft(base); draft.toggleFavorite("42")
        let patch = try CloudLibraryMutation(base: base, draft: draft)
        XCTAssertNil(patch.values["anyminus:real-history"])
    }
}

extension ContractTests {
    private func extendedProfile(revision: Int = 1, version: Int? = 1, values: [String: String], exists: Bool = true, conflict: Bool = false) throws -> CloudLibrarySnapshot {
        var object: [String: Any] = ["exists": exists, "accountId": "12345678-1234-4234-8234-123456789abc", "revision": revision, "values": values, "created": false, "conflict": conflict]
        if let version { object["nativeProfileWriteVersion"] = version }
        return try JSONDecoder().decode(CloudLibrarySnapshot.self, from: JSONSerialization.data(withJSONObject: object))
    }
    func testNativeHistoryWriteRequiresAdvertisedRevisionedCapability() throws {
        let history = #"["42",{"trackId":"7","startedAt":"2026-12-14T19:33:00.123Z"}]"#
        let values = [CloudLibraryMutation.historyKey: history]
        let track = Track(providerTrackId: "42", title: "Song", artist: "Artist", pairOperationId: "12345678-1234-4234-8234-123456789abc")
        let event = try CloudPerformance(NativePerformance(track: track, startedAt: Date(timeIntervalSince1970: 1_798_000_000.123)))
        for version in [nil, 2] as [Int?] {
            let base = try extendedProfile(version: version, values: values)
            var draft = CloudLibraryDraft(base); try draft.appendPerformances([event])
            XCTAssertThrowsError(try CloudLibraryMutation(base: base, draft: draft))
        }
        let base = try extendedProfile(values: values)
        var draft = CloudLibraryDraft(base); try draft.appendPerformances([event, event])
        let mutation = try CloudLibraryMutation(base: base, draft: draft)
        XCTAssertEqual(mutation.action, "patch"); XCTAssertEqual(mutation.revision, 1)
        XCTAssertEqual(Set(mutation.values.keys), [CloudLibraryMutation.historyKey])
        let wire = try XCTUnwrap(mutation.values[CloudLibraryMutation.historyKey])
        XCTAssertEqual(CloudPerformance.read(wire)?.map(\.trackId), ["42", "42", "42", "7"])
        let array = try XCTUnwrap(JSONSerialization.jsonObject(with: Data(wire.utf8)) as? [Any]); XCTAssertEqual(array[2] as? String, "42")
        XCTAssertTrue(try mutation.accepted(extendedProfile(revision: 2, values: mutation.values), base: base))
        XCTAssertFalse(try mutation.accepted(extendedProfile(revision: 2, values: values, conflict: true), base: base))
        XCTAssertThrowsError(try mutation.accepted(extendedProfile(revision: 2, version: nil, values: mutation.values), base: base))
        XCTAssertThrowsError(try mutation.accepted(extendedProfile(revision: 2, values: values), base: base))
        let missing = try extendedProfile(revision: 0, values: [:], exists: false)
        var boot = CloudLibraryDraft(missing); try boot.appendPerformances([event]); XCTAssertThrowsError(try CloudLibraryMutation(base: missing, draft: boot))
    }
    func testNativeAppearanceReadsAndWritesOnlyExplicitChangedFields() throws {
        let values = [CloudAppearance.themeKey: #""dark""#, CloudAppearance.fontKey: "32", CloudAppearance.scrollKey: "true"]
        let base = try extendedProfile(values: values)
        XCTAssertEqual(base.appearance, CloudAppearance(theme: "dark", font: 32, autoScroll: true))
        var draft = CloudLibraryDraft(base)
        draft.appearance?.theme = "light"; draft.appearance?.autoScroll = false
        let patch = try CloudLibraryMutation(base: base, draft: draft)
        XCTAssertEqual(patch.values, [CloudAppearance.themeKey: #""light""#, CloudAppearance.scrollKey: "false"])
        var result = values; result.merge(patch.values) { _, value in value }
        XCTAssertTrue(try patch.accepted(extendedProfile(revision: 2, values: result), base: base))
        XCTAssertThrowsError(try patch.accepted(extendedProfile(revision: 2, values: values), base: base))
        draft.appearance?.font = 99; XCTAssertThrowsError(try CloudLibraryMutation(base: base, draft: draft))
        draft = CloudLibraryDraft(base); draft.appearance?.theme = nil; XCTAssertThrowsError(try CloudLibraryMutation(base: base, draft: draft))
        let old = try extendedProfile(version: nil, values: values)
        XCTAssertEqual(old.appearance?.font, 32); XCTAssertFalse(old.supportsExtendedWrites)
        var oldDraft = CloudLibraryDraft(old); oldDraft.appearance?.theme = "light"; XCTAssertThrowsError(try CloudLibraryMutation(base: old, draft: oldDraft))
        let bad = try extendedProfile(values: [CloudAppearance.fontKey: "999"])
        XCTAssertNil(bad.appearance); XCTAssertEqual(bad.history, [])
        var libraryOnly = CloudLibraryDraft(bad); libraryOnly.toggleFavorite("42")
        XCTAssertEqual(try CloudLibraryMutation(base: bad, draft: libraryOnly).values.keys.sorted(), [CloudLibraryMutation.favoritesKey])
    }
}

extension ContractTests {
    func testNativeRouteCompensationModesAndFallback() throws {
        let standard = NativeRecordingRoute(kind: .standard, outputSeconds: 0.012, inputSeconds: 0.004, bufferSeconds: 0.006, sampleRate: 48_000)
        let long = NativeRecordingRoute(kind: .standard, outputSeconds: 0.060, inputSeconds: 0.010, bufferSeconds: 0.010, sampleRate: 48_000)
        let car = NativeRecordingRoute(kind: .carAudio, outputSeconds: 0.00971, inputSeconds: 0.010, bufferSeconds: 0.010, sampleRate: 48_000)
        var sync = NativeRecordingSync.defaults(for: .standard)
        XCTAssertEqual(sync.resolve(standard), .init(milliseconds: 0, source: .routeEstimate))
        XCTAssertEqual(sync.resolve(long), .init(milliseconds: 80, source: .routeEstimate))
        XCTAssertEqual(NativeRecordingSync.defaults(for: .carAudio).resolve(car), .init(milliseconds: 300, source: .carAudioEstimate))
        sync.mode = .manual; sync.manualMs = -62
        XCTAssertEqual(sync.resolve(car), .init(milliseconds: -60, source: .manual))
        sync.mode = .off; XCTAssertEqual(sync.resolve(car), .init(milliseconds: 0, source: .off))
        let invalid = NativeRecordingRoute(kind: .standard, outputSeconds: .nan, inputSeconds: -1, bufferSeconds: .infinity, sampleRate: .infinity)
        XCTAssertNil(invalid.outputMs); XCTAssertNil(invalid.inputMs); XCTAssertNil(invalid.bufferMs); XCTAssertNil(invalid.sampleRate)
        sync.mode = .auto; XCTAssertEqual(sync.resolve(invalid), .init(milliseconds: 0, source: .unavailable))
        sync.manualMs = 900
        XCTAssertEqual(NativeRecordingSync.decode(try JSONEncoder().encode(sync), kind: .standard).manualMs, 500)
        XCTAssertEqual(NativeRecordingSync.decode(Data("{}".utf8), kind: .carAudio).manualMs, 300)
    }
    func testNativeVoiceEchoAndGainDoNotMoveDirectPath() throws {
        let rate = 8000.0
        var p = try XCTUnwrap(NativeVoiceProcessor(sampleRate: rate, effects: .init(boostDb: 0, echo: 100, reverb: 0)))
        var samples = [Float]()
        for i in 0...3521 { samples.append(p.process(i == 0 ? 0.5 : 0)) }
        XCTAssertEqual(samples[0], 0.5, accuracy: 0.00001)
        XCTAssertEqual(samples[1759], 0); XCTAssertEqual(samples[1760], 0.16, accuracy: 0.00001)
        XCTAssertEqual(samples[3519], 0); XCTAssertEqual(samples[3520], 0.064, accuracy: 0.00001)
        var gain = try XCTUnwrap(NativeVoiceProcessor(sampleRate: rate, effects: .init(boostDb: 6, echo: 0, reverb: 0)))
        XCTAssertEqual(gain.process(0.1), Float(0.1 * pow(10.0, 6.0 / 20)), accuracy: 0.00001)
        XCTAssertLessThan(abs(gain.process(1)), 0.99)
        XCTAssertEqual(gain.process(.nan), 0)
        XCTAssertEqual(NativeVoiceEffects.preset(headphones: true).boostDb, 0)
        XCTAssertEqual(NativeVoiceEffects.preset(headphones: false).boostDb, 3)
        XCTAssertEqual(NativeVoiceEffects.preset(headphones: true, previous: .off), .off)
        XCTAssertEqual(NativeVoiceEffects.decode(Data(#"{"boostDb":40,"echo":-1,"reverb":101}"#.utf8)), .init(boostDb: 12, echo: 0, reverb: 100))
    }
    func testNativeVoiceRoomIsBoundedAndContinuousAcrossChunks() throws {
        let effects = NativeVoiceEffects(boostDb: 12, echo: 100, reverb: 100)
        var p = try XCTUnwrap(NativeVoiceProcessor(sampleRate: 8000, effects: effects))
        let impulse = (0..<8000).map { p.process($0 == 0 ? 0.1 : 0) }
        XCTAssertEqual(impulse[0], Float(0.1 * pow(10.0, 12.0 / 20)), accuracy: 0.00001)
        XCTAssertTrue(impulse[1...1000].contains { abs($0) > 0.001 })
        XCTAssertTrue(impulse.allSatisfy { $0.isFinite && abs($0) < 0.99 })
        var loud = try XCTUnwrap(NativeVoiceProcessor(sampleRate: 8000, effects: effects))
        for _ in 0..<20_000 { XCTAssertLessThan(abs(loud.process(1)), 0.99) }
        XCTAssertTrue(NativeVoiceProcessor.allowedFrames(43_200_000, channels: 2, sampleRate: 48_000))
        XCTAssertFalse(NativeVoiceProcessor.allowedFrames(86_400_000, channels: 2, sampleRate: 96_000))
        XCTAssertFalse(NativeVoiceProcessor.allowedFrames(Int64.max, channels: 2, sampleRate: 48_000))
        XCTAssertNil(NativeVoiceProcessor(sampleRate: .nan, effects: effects))
    }
}

extension ContractTests {
    func testNativeSmartAudioSettingsAndVocalRider() throws {
        XCTAssertEqual(NativeSmartAudio.decode(Data(#"{"vocal":false,"offsetDb":99,"mastering":true,"target":-99}"#.utf8)), .init(vocal: false, offsetDb: 6, mastering: true, target: -24))
        var rider = NativeVocalRider()
        for _ in 0..<60 { _ = rider.step(voiceDb: -38, peak: 0.025, backingDb: -24, offsetDb: 2, seconds: 0.05) }
        XCTAssertGreaterThan(rider.gainDb, 0)
        XCTAssertLessThanOrEqual(rider.gainDb, 24)
        let silence = rider.step(voiceDb: -100, peak: 0, backingDb: -20, offsetDb: 2, seconds: 0.05)
        XCTAssertLessThanOrEqual(silence.to, 1); XCTAssertLessThanOrEqual(silence.from, 1)
        let clipped = rider.step(voiceDb: -5, peak: 1, backingDb: -20, offsetDb: 2, seconds: 0.05)
        XCTAssertLessThanOrEqual(clipped.to, 0.89)
    }
    func testNativeMasterMeterSilenceAndPeakBound() throws {
        var meter = try XCTUnwrap(NativeMasterMeter(rate: 8000, channelCount: 2))
        XCTAssertFalse(meter.push(left: .nan, right: 0))
        XCTAssertFalse(meter.push(left: 0))
        for _ in 0..<4000 { XCTAssertTrue(meter.push(left: 0, right: 0)) }
        XCTAssertNil(meter.finish(target: -14).lufs)
        for i in 0..<16000 {
            let x = Float(0.08 * sin(Double(i) * 2 * Double.pi * 440 / 8000))
            XCTAssertTrue(meter.push(left: x, right: -x))
        }
        let result = meter.finish(target: -14)
        XCTAssertNotNil(result.lufs); XCTAssertGreaterThan(result.gainDb, 0); XCTAssertLessThanOrEqual(result.gainDb, 12)
        var peak = try XCTUnwrap(NativeMasterMeter(rate: 8000, channelCount: 1))
        for i in 0..<8000 { XCTAssertTrue(peak.push(left: i == 4000 ? 1 : 0.04)) }
        XCTAssertLessThanOrEqual(peak.finish(target: -8).gainDb, -2)
        XCTAssertNil(NativeMasterMeter(rate: 0, channelCount: 2))
    }
}

extension ContractTests {
    func testNativeTakeTransportWallClock() throws {
        let fast = try XCTUnwrap(NativeTakeTransport(pitch: -3, rate: 2))
        XCTAssertTrue(fast.modified)
        XCTAssertEqual(fast.wallDuration(sourceDuration: 100, start: 20), 40)
        XCTAssertEqual(fast.part(sourceDuration: 100, videoDuration: 10, start: 20, delay: -0.5), .init(sourceOffset: 21, destinationOffset: 0, duration: 10))
        XCTAssertEqual(fast.lyricTime(startMs: 24000, start: 20, delay: -0.5), 1.5)
        let slow = try XCTUnwrap(NativeTakeTransport(pitch: 6, rate: 0.5))
        XCTAssertEqual(slow.part(sourceDuration: 25, videoDuration: 20, start: 20, delay: 0.5), .init(sourceOffset: 20, destinationOffset: 0.5, duration: 10))
        XCTAssertEqual(slow.lyricTime(startMs: 24000, start: 20, delay: 0.5), 8.5)
        XCTAssertNil(NativeTakeTransport(pitch: 7, rate: 1))
        XCTAssertNil(NativeTakeTransport(pitch: 0, rate: .nan))
        XCTAssertNil(fast.part(sourceDuration: 10, videoDuration: 1, start: 10, delay: 0))
    }
    func testNativeBleedReductionRejectsUncorrelatedVoice() {
        let reference = (0..<200).map { Float(sin(Double($0) * 0.17)) * 0.2 }
        let leakage = reference.map { $0 * 0.5 }
        var filter = NativeBleedReduction()
        for _ in 0..<10 { _ = filter.step(reference: reference, microphone: leakage) }
        XCTAssertGreaterThan(filter.gain, 0.2)
        XCTAssertLessThan(filter.gain, 0.35)
        let voice = (0..<200).map { Float(cos(Double($0) * 0.73)) * 0.2 }
        XCTAssertEqual(filter.step(reference: reference, microphone: voice).to, 0)
        XCTAssertEqual(filter.step(reference: reference, microphone: Array(repeating: 1, count: 200)).to, 0)
        XCTAssertEqual(filter.step(reference: reference, microphone: []).to, 0)
    }
}

extension ContractTests {

    func testNativeAcousticProbePairAndFallback() throws {
        let plan = NativeAcousticProbe(extended: false)
        func sample(_ delays: [Int]) -> [Float] {
            var output = [Float](repeating: 0, count: plan.count)
            for (index, offset) in plan.offsets.enumerated() {
                for j in plan.reference.indices { output[offset + delays[index] + j] = plan.reference[j] * 0.35 }
            }
            return output
        }
        let result = try XCTUnwrap(plan.analyze(sample([320, 324])))
        XCTAssertEqual(result.milliseconds, 80.5, accuracy: 0.5)
        XCTAssertGreaterThan(result.confidence, 0.95)
        XCTAssertNil(plan.analyze(sample([320, 480])))
        XCTAssertNil(plan.analyze(Array(repeating: 0, count: plan.count)))
        XCTAssertNil(plan.analyze([0]))
        let route = NativeRecordingRoute(kind: .carAudio, outputSeconds: 0.009, inputSeconds: 0.01, bufferSeconds: 0.01, sampleRate: 48_000)
        var sync = NativeRecordingSync.defaults(for: .carAudio)
        XCTAssertEqual(sync.resolve(route, acoustic: 80.5), .init(milliseconds: 80.5, source: .acoustic))
        XCTAssertEqual(sync.resolve(route, acoustic: 2001), sync.resolve(route))
        sync.mode = .manual
        XCTAssertEqual(sync.resolve(route, acoustic: 80.5), .init(milliseconds: 300, source: .manual))
        sync.mode = .off
        XCTAssertEqual(sync.resolve(route, acoustic: 80.5), .init(milliseconds: 0, source: .off))
    }
}

extension ContractTests {
    func testNativeFeedbackExactWireAndReceipt() throws {
        let pair = "123e4567-e89b-42d3-a456-426614174000", request = UUID()
        let body = try NativeFeedbackBody(trackId: "123", pairId: pair, requestID: request, rating: 3, reasons: [.textAhead, .badAudio], comment: " test ", positionMs: nil)
        let json = try XCTUnwrap(JSONSerialization.jsonObject(with: JSONEncoder().encode(body)) as? [String: Any])
        XCTAssertEqual(Set(json.keys), ["trackId","pairId","idempotencyKey","rating","reasons","comment","positionMs"])
        XCTAssertEqual(json["trackId"] as? String, "123")
        XCTAssertEqual(json["pairId"] as? String, pair)
        XCTAssertEqual(json["idempotencyKey"] as? String, request.uuidString.lowercased())
        XCTAssertEqual(json["reasons"] as? [String], ["bad_audio","text_ahead"])
        XCTAssertEqual(json["comment"] as? String, "test")
        XCTAssertTrue(json["positionMs"] is NSNull)
        XCTAssertEqual(try NativeFeedbackBody(trackId: "123", pairId: pair, rating: 5, reasons: [.other], comment: "", positionMs: 42).reasons, [])
        XCTAssertThrowsError(try NativeFeedbackBody(trackId: "local", pairId: pair, rating: 3, reasons: [], comment: "", positionMs: nil))
        XCTAssertThrowsError(try NativeFeedbackBody(trackId: "123", pairId: pair, rating: 0, reasons: [], comment: "", positionMs: nil))
        XCTAssertThrowsError(try NativeFeedbackBody(trackId: "123", pairId: pair, rating: 3, reasons: [], comment: String(repeating: "😀", count: 501), positionMs: nil))
        XCTAssertEqual(NativeFeedbackBody.position(15.7, duration: 10), 10000)
        XCTAssertNil(NativeFeedbackBody.position(.nan, duration: 10))
        XCTAssertEqual(try NativeFeedbackReceipt(accepted: true, number: 42).validated(), 42)
        XCTAssertThrowsError(try NativeFeedbackReceipt(accepted: false, number: 42).validated())
        XCTAssertThrowsError(try NativeFeedbackReceipt(accepted: true, number: 0).validated())
    }
}

extension ContractTests {
    func testNativeDualLayoutFitsPortraitFrame() throws {
        let rect = try XCTUnwrap(NativeDualLayout.rect(width: 540, height: 960))
        XCTAssertEqual(rect.x, 24.3, accuracy: 0.001)
        XCTAssertEqual(rect.width, 156.6, accuracy: 0.001)
        XCTAssertEqual(rect.height, 187.92, accuracy: 0.001)
        XCTAssertEqual(960 - rect.y - rect.height, 182.4, accuracy: 0.001)
        XCTAssertGreaterThan(rect.y, 0)
        XCTAssertLessThan(rect.x + rect.width, 540)
        XCTAssertNil(NativeDualLayout.rect(width: .nan, height: 960))
        XCTAssertNil(NativeDualLayout.rect(width: 540, height: 0))
    }
}

extension ContractTests {
    func testNativeRevocationUsesDistinctProofAndLegacyRecordDecodes() throws {
        let token = "a.b.c", at = 123456
        let renewal = try Contract.nativeRenewProofMessage(token: token, at: at)
        let revocation = try Contract.nativeRevokeProofMessage(token: token, at: at)
        XCTAssertNotEqual(renewal, revocation)
        XCTAssertEqual(String(decoding: revocation, as: UTF8.self), "anyminus-native-revoke-v1\na.b.c\n123456")
        XCTAssertThrowsError(try Contract.nativeRevokeProofMessage(token: token, at: 0))
        XCTAssertThrowsError(try Contract.nativeRevokeProofMessage(token: "bad", at: at))
        let legacy = Data(#"{"renewalToken":"a.b.c","expiresIn":300}"#.utf8)
        XCTAssertNil(try JSONDecoder().decode(NativeRenewalGrant.self, from: legacy).revocable)
        let next = Data(#"{"renewalToken":"a.b.c","expiresIn":300,"revocable":true}"#.utf8)
        XCTAssertEqual(try JSONDecoder().decode(NativeRenewalGrant.self, from: next).validated().revocable, true)
        XCTAssertNoThrow(try JSONDecoder().decode(NativeRevocationReceipt.self, from: Data(#"{"revoked":true}"#.utf8)).validated())
        XCTAssertThrowsError(try JSONDecoder().decode(NativeRevocationReceipt.self, from: Data(#"{"revoked":false}"#.utf8)).validated())
        let oldRecord = NativeDeviceRecord(origin: "https://example.com", name: "Fixture", renewalToken: token, privateKey: Data(repeating: 1, count: 32), expiresAt: 123756)
        let roundTrip = try JSONDecoder().decode(NativeDeviceRecord.self, from: JSONEncoder().encode(oldRecord))
        XCTAssertEqual(roundTrip, oldRecord)
        XCTAssertNil(roundTrip.revocable)
    }
}

extension ContractTests {
    func testNativeStoryLaunchBoundedURL() throws {
        let now = Date(timeIntervalSince1970: 1_800_000_000)
        let code = "iosstory_" + String(repeating: "A", count: 112)
        let receipt = NativeStoryHandoffReceipt(launch: code, expiresAt: 1_800_000_900_000)
        let url = try XCTUnwrap(receipt.telegramURL(now: now))
        XCTAssertEqual(url.host, "t.me")
        XCTAssertEqual(url.path, "/anyminusbot")
        XCTAssertEqual(URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems, [.init(name: "startapp", value: code)])
        XCTAssertNil(receipt.telegramURL(now: now.addingTimeInterval(900)))
        XCTAssertNil(NativeStoryHandoffReceipt(launch: code + "&x=y", expiresAt: receipt.expiresAt).telegramURL(now: now))
        XCTAssertNil(NativeStoryHandoffReceipt(launch: code, expiresAt: receipt.expiresAt + 100_000).telegramURL(now: now))
        XCTAssertEqual(NativeStoryHandoffReceipt.maxBytes, 30_000_000)
    }
}

extension ContractTests {
    func testNativeIncomingShareRoundTripAndBounds() throws {
        let settings = NativeSharePlayback(music: 80, vocals: 15, musicMuted: false, vocalsMuted: true, pitch: -2, speed: 1.2)
        let song = try XCTUnwrap(NativeShareLink.track("123", playback: settings, time: 42))
        XCTAssertEqual(NativeSharedDestination.parse(song.absoluteString), .track("123", settings, 42))
        XCTAssertEqual(NativeSharedDestination.parse("https://t.me/anyminusbot?startapp=track_123"), .track("123", nil, nil))
        XCTAssertEqual(NativeSharedDestination.parse(try XCTUnwrap(NativeShareLink.artist("Исполнитель", id: "42")).absoluteString), .artist("Исполнитель", "42"))
        XCTAssertEqual(NativeSharedDestination.parse(try XCTUnwrap(NativeShareLink.playlist(["2", "1"])).absoluteString), .playlist(["2", "1"]))
        func link(_ raw: String) -> String {
            "https://t.me/anyminusbot?startapp=am1_" + Data(raw.utf8).base64EncodedString().replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
        }
        XCTAssertNil(NativeSharedDestination.parse(link(#"["t","1",null,true]"#)))
        XCTAssertNil(NativeSharedDestination.parse(link(#"["t","1",{"music":true,"vocals":1,"musicMuted":false,"vocalsMuted":false,"pitch":0,"speed":1},null]"#)))
        XCTAssertNil(NativeSharedDestination.parse(link(#"["t","1",null,901]"#)))
        XCTAssertNil(NativeSharedDestination.parse(link(#"["p",["1","1"]]"#)))
        XCTAssertNil(NativeSharedDestination.parse(link(#"["t","1",null,null]"#)))
        XCTAssertNil(NativeSharedDestination.parse("https://t.me/otherbot?startapp=track_123"))
        XCTAssertNil(NativeSharedDestination.parse("https://t.me/anyminusbot?startapp=track_123&startapp=track_4"))
        XCTAssertNil(NativeSharedDestination.parse("anyminus-native://telegram-login?code=secret"))
    }
}

extension ContractTests {
    func testNativeAccountIdentityValidatesBoundedJPEGAndPrivateWire() throws {
        func avatar(_ width: Int, _ height: Int) -> String {
            let bytes: [UInt8] = [255,216,255,192,0,17,8,UInt8(height>>8),UInt8(height&255),UInt8(width>>8),UInt8(width&255),3,1,17,0,2,17,0,3,17,0,255,218,0,12,3,1,0,2,0,3,0,0,63,0,255,217]
            return "data:image/jpeg;base64," + Data(bytes).base64EncodedString()
        }
        func decode(_ name: Any, _ image: Any) throws -> NativeAccountIdentity {
            try JSONDecoder().decode(NativeAccountIdentity.self, from: JSONSerialization.data(withJSONObject: ["username":name,"avatar":image]))
        }
        let value = try decode("Singer_42", avatar(512,512))
        XCTAssertEqual(value.username, "Singer_42")
        XCTAssertNotNil(value.avatar)
        XCTAssertNil(try decode(NSNull(), NSNull()).avatar)
        XCTAssertThrowsError(try decode("four", NSNull()))
        XCTAssertThrowsError(try decode("Имя_123", NSNull()))
        XCTAssertThrowsError(try decode("Singer", avatar(513,1)))
        XCTAssertThrowsError(try decode("Singer", "https://example.test/avatar.jpg"))
        XCTAssertThrowsError(try decode("Singer", "data:image/jpeg;base64,AAAA"))
        XCTAssertThrowsError(try JSONDecoder().decode(NativeAccountIdentity.self, from: Data(#"{"username":null}"#.utf8)))
    }
}

extension ContractTests {
    func testNativeIdentityEditOnlyChangedFieldsAndReceipt() throws {
        func identity(_ name: String?) throws -> NativeAccountIdentity {
            try JSONDecoder().decode(NativeAccountIdentity.self, from: JSONSerialization.data(withJSONObject: ["username": name.map { $0 as Any } ?? NSNull(), "avatar": NSNull()]))
        }
        let baseline = try identity("Singer_42")
        let same = try NativeIdentityEdit(baseline: baseline, username: "Singer_42", avatar: nil)
        XCTAssertFalse(same.changed)
        XCTAssertThrowsError(try same.body())
        let change = try NativeIdentityEdit(baseline: baseline, username: "Singer_43", avatar: nil)
        let wire = try XCTUnwrap(JSONSerialization.jsonObject(with: change.body()) as? [String: Any])
        XCTAssertEqual(Set(wire.keys), ["username"])
        XCTAssertEqual(wire["username"] as? String, "Singer_43")
        XCTAssertTrue(change.confirmed(by: try identity("Singer_43")))
        XCTAssertFalse(change.confirmed(by: baseline))
        let clear = try NativeIdentityEdit(baseline: baseline, username: nil, avatar: nil)
        let removed = try XCTUnwrap(JSONSerialization.jsonObject(with: clear.body()) as? [String: Any])
        XCTAssertTrue(removed["username"] is NSNull)
        XCTAssertThrowsError(try NativeIdentityEdit(baseline: baseline, username: "bad", avatar: nil))
        XCTAssertThrowsError(try NativeIdentityEdit(baseline: baseline, username: "Singer_42", avatar: Data([1,2,3])))
    }
}

extension ContractTests {
    func testNativeStoryCopyRejectsTruncationAndOversize() {
        XCTAssertTrue(NativeStoryHandoffReceipt.acceptsUpload(bytes: 30_000_000))
        XCTAssertFalse(NativeStoryHandoffReceipt.acceptsUpload(bytes: 30_000_001))
        XCTAssertFalse(NativeStoryHandoffReceipt.acceptsUpload(bytes: 15))
        XCTAssertTrue(NativeStoryHandoffReceipt.completeDuration(original: 180, copy: 179.85))
        XCTAssertFalse(NativeStoryHandoffReceipt.completeDuration(original: 180, copy: 179))
        XCTAssertFalse(NativeStoryHandoffReceipt.completeDuration(original: 1, copy: 0.9))
        XCTAssertFalse(NativeStoryHandoffReceipt.completeDuration(original: .nan, copy: 1))
        XCTAssertFalse(NativeStoryHandoffReceipt.completeDuration(original: 180, copy: 0))
    }
}

extension ContractTests {
    func testNativeReadyInboxScopeAndAcknowledgement() {
        let a = UUID(), b = UUID(), first = UUID(), second = UUID()
        var inbox = NativeReadyInbox()
        inbox.reconcile(scope: a, ready: [first])
        XCTAssertEqual(inbox.unread(scope: a), 1)
        inbox.acknowledge(scope: b)
        XCTAssertEqual(inbox.unread(scope: a), 1)
        inbox.acknowledge(scope: a)
        inbox.reconcile(scope: a, ready: [first, second])
        XCTAssertEqual(inbox.unread(scope: a), 1)
        inbox.reconcile(scope: a, ready: [first])
        XCTAssertEqual(inbox.unread(scope: a), 0)
        inbox.reconcile(scope: b, ready: [first])
        XCTAssertEqual(inbox.unread(scope: a), 0)
        XCTAssertEqual(inbox.unread(scope: b), 1)
        inbox.reconcile(scope: nil, ready: [first])
        XCTAssertEqual(inbox.unread(scope: b), 0)
        XCTAssertEqual(inbox.unread(scope: nil), 0)
    }
}

extension ContractTests {
    func testNativeAutomaticAppearanceIsAccountScopedAndDeferred() {
        let scope = UUID(), account = UUID(), other = UUID()
        let initial = CloudAppearance(theme: "dark", font: 32)
        let changed = CloudAppearance(theme: "light", font: 32)
        var policy = NativeAppearanceAutoApply()
        func input(_ appearance: CloudAppearance?, active: Bool = true, preferred: String? = nil, current: UUID? = nil, session: UUID? = nil) -> NativeAppearanceAutoInput {
            .init(scope: session ?? scope, preference: preferred ?? account.uuidString, account: (current ?? account).uuidString.lowercased(), appearance: appearance, active: active)
        }
        XCTAssertNil(policy.next(input(initial, preferred: "")))
        XCTAssertNil(policy.next(input(initial, current: other)))
        XCTAssertNil(policy.next(input(initial, active: false)))
        XCTAssertEqual(policy.next(input(initial)), initial)
        XCTAssertNil(policy.next(input(initial)))
        XCTAssertNil(policy.next(input(changed, active: false)))
        XCTAssertEqual(policy.next(input(changed)), changed)
        XCTAssertNil(policy.next(input(CloudAppearance(font: 90))))
        XCTAssertNil(policy.next(input(CloudAppearance())))
        XCTAssertNil(policy.next(input(nil)))
        XCTAssertNil(policy.next(input(changed)))
        XCTAssertEqual(policy.next(input(changed, session: UUID())), changed)
        XCTAssertNil(policy.next(.init(scope: nil, preference: account.uuidString, account: account.uuidString, appearance: changed, active: true)))
    }
}

extension ContractTests {
    func testNativeDisplayNameValidationAndRevisionedMutation() throws {
        XCTAssertEqual(CloudDisplayName.read([:]), "")
        XCTAssertEqual(CloudDisplayName.normalize("  Анна 🎤  "), "Анна 🎤")
        XCTAssertNil(CloudDisplayName.normalize("a\nb"))
        XCTAssertNil(CloudDisplayName.normalize(String(repeating: "🎤", count: 51)))
        XCTAssertNil(CloudDisplayName.read([CloudDisplayName.key: "false"]))
        func snapshot(_ name: String?, revision: Int = 1, capability: Int? = 1, conflict: Bool = false) throws -> CloudLibrarySnapshot {
            var object: [String: Any] = ["exists": true, "accountId": "12345678-1234-4234-8234-123456789abc", "revision": revision, "values": name.map { [CloudDisplayName.key: $0] } ?? [:], "created": false, "conflict": conflict]
            if let capability { object["nativeProfileNameWriteVersion"] = capability }
            return try JSONDecoder().decode(CloudLibrarySnapshot.self, from: JSONSerialization.data(withJSONObject: object))
        }
        let base = try snapshot(#""Старое""#)
        XCTAssertTrue(base.supportsNameWrites)
        var draft = CloudLibraryDraft(base); draft.displayName = "Новое"
        let mutation = try CloudLibraryMutation(base: base, draft: draft)
        XCTAssertEqual(mutation.values, [CloudDisplayName.key: #""Новое""#])
        XCTAssertTrue(try mutation.accepted(snapshot(#""Новое""#, revision: 2), base: base))
        XCTAssertFalse(try mutation.accepted(snapshot(#""Старое""#, revision: 2, conflict: true), base: base))
        XCTAssertThrowsError(try mutation.accepted(snapshot(#""Старое""#, revision: 2), base: base))
        XCTAssertThrowsError(try mutation.accepted(snapshot(#""Новое""#, revision: 2, capability: nil), base: base))
        draft.displayName = ""
        XCTAssertEqual(try CloudLibraryMutation(base: base, draft: draft).values, [CloudDisplayName.key: #""""#])
        let old = try snapshot(nil, capability: nil)
        var oldDraft = CloudLibraryDraft(old); oldDraft.displayName = "Name"
        XCTAssertThrowsError(try CloudLibraryMutation(base: old, draft: oldDraft))
        let malformed = try snapshot("false")
        XCTAssertNil(malformed.displayName)
        var bad = CloudLibraryDraft(malformed); bad.displayName = "Name"
        XCTAssertThrowsError(try CloudLibraryMutation(base: malformed, draft: bad))
    }
}

extension ContractTests {
    func testNativeAppearanceDeltaPreservesUneditedFieldsAndRejectsConflict() {
        let original = CloudAppearance(theme: "dark", font: 32, autoScroll: true)
        var pending = NativeAppearanceDelta(baseline: original)
        XCTAssertTrue(pending.record(.init(theme: "light"), current: original))
        XCTAssertTrue(pending.record(.init(theme: "dark"), current: original))
        XCTAssertTrue(pending.record(.init(theme: "light"), current: original))
        let remote = CloudAppearance(theme: "dark", font: 36, autoScroll: true, brightBackground: false)
        XCTAssertTrue(pending.record(.init(autoScroll: false), current: remote))
        XCTAssertEqual(pending.merged(with: remote), CloudAppearance(theme: "light", font: 36, autoScroll: false, brightBackground: false))
        XCTAssertNil(pending.merged(with: .init(theme: "dark", font: 36, autoScroll: nil)))
        XCTAssertEqual(pending.merged(with: .init(theme: "light", font: 36, autoScroll: false)), .init(theme: "light", font: 36, autoScroll: false))
        XCTAssertFalse(pending.record(.init(font: 90), current: remote))
        var absent = NativeAppearanceDelta(baseline: .init())
        XCTAssertTrue(absent.record(.init(font: 32), current: .init()))
        XCTAssertNil(absent.merged(with: .init(font: 36)))
        XCTAssertEqual(absent.merged(with: .init(theme: "dark")), .init(theme: "dark", font: 32))
    }
}

extension ContractTests {
    func testNativeInvitationNavigationNeverUsesReferralCodeAsIdentity() throws {
        let code = String(repeating: "a1", count: 16)
        XCTAssertEqual(NativeSharedDestination.parse("https://t.me/anyminusbot?startapp"), .home)
        XCTAssertEqual(NativeSharedDestination.parse("https://t.me/anyminusbot?startapp=sh1_\(code)"), .home)
        XCTAssertEqual(NativeSharedDestination.parse("https://t.me/anyminusbot?startapp=sh1_\(code)_t_42"), .track("42", nil, nil))
        let playlist = try XCTUnwrap(NativeShareLink.playlist(["2", "1"]))
        let token = try XCTUnwrap(URLComponents(url: playlist, resolvingAgainstBaseURL: false)?.queryItems?.first?.value)
        XCTAssertEqual(NativeSharedDestination.parse("https://t.me/anyminusbot?startapp=sh2_\(code)_\(token)"), .playlist(["2", "1"]))
        XCTAssertNil(NativeSharedDestination.parse("https://t.me/anyminusbot?startapp=sh1_\(code.uppercased())_t_42"))
        XCTAssertNil(NativeSharedDestination.parse("https://t.me/anyminusbot?startapp=sh1_\(code)_t_invalid"))
        XCTAssertNil(NativeSharedDestination.parse("https://t.me/anyminusbot?startapp=sh2_\(code)_track_42"))
        XCTAssertNil(NativeSharedDestination.parse("https://t.me/anyminusbot?startapp=sh1_\(code)_t_42&ref=bad"))
    }
}
