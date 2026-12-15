import SwiftUI
@preconcurrency import AVFoundation
import UniformTypeIdentifiers
import MediaPlayer
import Darwin
import UIKit

@MainActor final class Player: ObservableObject {
    @Published private(set) var track: Track?
    @Published private(set) var bundle: MediaBundle?
    @Published private(set) var duration: Double = 0
    @Published private(set) var position: Double = 0
    @Published private(set) var playing = false
    @Published private(set) var loading = false
    @Published private(set) var lyricsLoading = false
    private var lyricsTask: Task<Void, Never>?
    @Published var error: String?
    @Published var music: Double = 100 { didSet { updateVolumes() } }
    @Published var vocals: Double = NativePlayerParity.defaultVocals { didSet { updateVolumes() } }
    @Published var musicMuted = false { didSet { updateVolumes() } }
    @Published var vocalsMuted = false { didSet { updateVolumes() } }
    @Published private(set) var isOriginal = false
    @Published private(set) var playWhenReady = false
    @Published private(set) var naturalFinish: UUID?
    @Published private(set) var performanceEvent: NativePerformance?
    private var performanceGate = NativePerformanceGate()
    var effectiveMusic: Double { NativePlayerParity.effectiveVolume(music, muted: musicMuted) }
    var effectiveVocals: Double { NativePlayerParity.effectiveVolume(vocals, muted: vocalsMuted) }
    var playingOrWaiting: Bool { playing || playWhenReady }
    var originalBuffering: Bool { isOriginal && playWhenReady && !playing }
    private var originalAPI: API?
    private var originalStream: AVPlayer?
    private var originalLoader: OriginalStreamLoader?
    private var originalSeek: UUID?
    private var originalStartedAt: Date?
    private func updateVolumes() { backing.volume = Float(effectiveMusic / 100); voice.volume = Float(effectiveVocals / 100) }
    @Published var pitch: Double = 0 { didSet { effects.pitch = Float(pitch * 100) } }
    @Published var speed: Double = 1 { didSet { effects.rate = Float(speed); publishNowPlaying() } }
    @Published private(set) var recording = false
    private let engine = AVAudioEngine()
    private let backing = AVAudioPlayerNode(), voice = AVAudioPlayerNode()
    private let mixer = AVAudioMixerNode(), effects = AVAudioUnitTimePitch()
    private var musicFile: AVAudioFile?, voiceFile: AVAudioFile?
    private var anchor: Double = 0
    private var loadTask: Task<Void, Never>?
    private var generation = UUID()
    private var timer: Timer?
    private var observers: [NSObjectProtocol] = []
    private var remoteTargets: [(MPRemoteCommand, Any)] = []
    var lyrics: [LyricLine] { bundle?.lyrics ?? [] }
    var canRetryLyrics: Bool { !recording && !isOriginal && !loading && bundle?.canonicalTrack != nil && bundle?.lyricsState?.retryable == true }
    func retryLyrics(api: API) {
        guard canRetryLyrics, !lyricsLoading, let media = bundle, let track = media.canonicalTrack,
              let pair = track.pair, let expected = media.expectedDuration else { return }
        let token = generation; lyricsLoading = true
        lyricsTask = Task { [weak self] in
            let result: NativeLyricsPresentation
            do { result = try await api.retryLyrics(track: track, pair: pair, expectedDuration: expected) }
            catch { result = .failure(error) }
            guard let self, self.generation == token, !Task.isCancelled, !self.recording,
                  var current = self.bundle, current.directory == media.directory else { return }
            current.lyrics = result.lines; current.lyricsState = result.state; self.bundle = current
            self.lyricsLoading = false; self.lyricsTask = nil
        }
    }
    private func cancelLyrics() { lyricsTask?.cancel(); lyricsTask = nil; lyricsLoading = false }
    var activeLine: Int? { lyrics.lastIndex { Double($0.startMs) <= position * 1000 } }
    var hasVocals: Bool { voiceFile != nil }
    init() {
        engine.attach(backing); engine.attach(voice); engine.attach(mixer); engine.attach(effects)
        engine.connect(mixer, to: effects, format: nil); engine.connect(effects, to: engine.mainMixerNode, format: nil)
        timer = Timer.scheduledTimer(withTimeInterval: 0.08, repeats: true) { [weak self] _ in Task { @MainActor in self?.tick() } }
        let center = NotificationCenter.default
        observers.append(center.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: .main) { [weak self] note in
            if (note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt) == AVAudioSession.InterruptionType.began.rawValue { Task { @MainActor in self?.pause() } }
        })
        observers.append(center.addObserver(forName: AVAudioSession.routeChangeNotification, object: nil, queue: .main) { [weak self] note in
            if (note.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt) == AVAudioSession.RouteChangeReason.oldDeviceUnavailable.rawValue { Task { @MainActor in self?.pause() } }
        })
        observers.append(center.addObserver(forName: .AVAudioEngineConfigurationChange, object: engine, queue: .main) { [weak self] _ in Task { @MainActor in if self?.playing == true { self?.pause() } } })
        let commands = MPRemoteCommandCenter.shared()
        for (command, action) in [(commands.playCommand, 0), (commands.pauseCommand, 1), (commands.togglePlayPauseCommand, 2)] {
            let target = command.addTarget { [weak self] _ in Task { @MainActor in guard let self, !self.recording else { return }; if action == 0 { self.play() } else if action == 1 { self.pause() } else { self.toggle() } }; return .success }
            remoteTargets.append((command, target))
        }
        let seekTarget = commands.changePlaybackPositionCommand.addTarget { [weak self] event in
            guard let e = event as? MPChangePlaybackPositionCommandEvent else { return .commandFailed }
            let time = e.positionTime; Task { @MainActor in self?.seek(time) }; return .success
        }; remoteTargets.append((commands.changePlaybackPositionCommand, seekTarget))
    }
    func open(_ item: Track, api: API, original: Bool = false, sharedPlayback: NativeSharePlayback? = nil, sharedTime: Int? = nil) {
        guard !recording else { return }
        if original && isOriginal && track?.id == item.id { toggle(); return }
        close(); track = item; isOriginal = original; playWhenReady = true; loading = true
        if original { originalAPI = api; startOriginalStream(item, api: api); return }
        download(item, api: api, original: false, sharedPlayback: sharedPlayback, sharedTime: sharedTime)
    }
    private func download(_ item: Track, api: API, original: Bool, sharedPlayback: NativeSharePlayback? = nil, sharedTime: Int? = nil) {
        let token = generation
        loadTask = Task { [weak self] in
            do {
                let result = try await api.prepare(item, original: original)
                guard let self, self.generation == token, !Task.isCancelled else { try? FileManager.default.removeItem(at: result.directory); return }
                do { try self.install(result, track: item) } catch { try? FileManager.default.removeItem(at: result.directory); throw error }
                let shouldPlay = self.playWhenReady && UIApplication.shared.applicationState == .active
                if !original, let value = sharedPlayback, value.valid {
                    self.music = Double(value.music); self.vocals = Double(value.vocals)
                    self.musicMuted = value.musicMuted; self.vocalsMuted = value.vocalsMuted
                    self.pitch = Double(value.pitch); self.speed = value.speed
                }
                if !original, let time = sharedTime, (0...900).contains(time) {
                    self.position = min(Double(time), self.duration); self.anchor = self.position
                }
                self.loading = false; self.playWhenReady = false
                if shouldPlay && (sharedTime == nil || self.position < self.duration - 0.02) { self.play() }
                else { self.publishNowPlaying() }
            } catch { guard let self, self.generation == token, !Task.isCancelled else { return }; self.loading = false; self.playWhenReady = false; self.error = error.localizedDescription }
        }
    }
    private func startOriginalStream(_ item: Track, api: API) {
        do {
            _ = try NativeOriginalRange.endpoint(api.origin, trackID: item.id)
            let loader = OriginalStreamLoader(api: api, trackID: item.id)
            let asset = AVURLAsset(url: loader.url)
            asset.resourceLoader.setDelegate(loader, queue: .main)
            let stream = AVPlayer(playerItem: AVPlayerItem(asset: asset))
            stream.automaticallyWaitsToMinimizeStalling = true
            originalLoader = loader; originalStream = stream; originalStartedAt = Date()
            let estimate = item.durationSeconds ?? item.durationMs.map { $0 / 1000 } ?? 0
            duration = estimate.isFinite && estimate > 0 && estimate <= 900 ? estimate : 0
            playOriginal()
        } catch { originalFailed() }
    }
    private func playOriginal() {
        guard let stream = originalStream else { return }
        do {
            let audio = AVAudioSession.sharedInstance()
            try audio.setCategory(.playback, mode: .default); try audio.setActive(true)
            error = nil; playWhenReady = true
            if duration > 0 && position >= duration - 0.025 { seekOriginal(0) }
            stream.play()
            publishNowPlaying()
        } catch { originalFailed() }
    }
    private func seekOriginal(_ value: Double) {
        guard let stream = originalStream, duration > 0, value.isFinite else { return }
        let target = min(duration, max(0, value)), token = UUID()
        originalSeek = token; position = target
        stream.seek(to: CMTime(seconds: target, preferredTimescale: 600), toleranceBefore: .zero, toleranceAfter: .zero) { [weak self] _ in
            Task { @MainActor in
                guard let self, self.originalSeek == token else { return }
                self.originalSeek = nil; self.tickOriginal(); self.publishNowPlaying()
            }
        }
        publishNowPlaying()
    }
    private func disposeOriginal() {
        originalStream?.pause(); originalStream?.replaceCurrentItem(with: nil); originalStream = nil
        originalLoader?.close(); originalLoader = nil; originalSeek = nil; originalStartedAt = nil
    }
    private func originalFailed() {
        disposeOriginal(); loading = false; playWhenReady = false; playing = false
        error = "Оригинал недоступен. Нажмите Play для повторной попытки."
        publishNowPlaying()
    }
    private func tickOriginal() {
        guard let stream = originalStream, let item = stream.currentItem else { return }
        let oldPlaying = playing, oldDuration = duration
        if item.status == .failed || stream.status == .failed { originalFailed(); return }
        let length = item.duration.seconds
        if length.isFinite && length > 0 {
            guard length <= 900 else { originalFailed(); return }
            duration = length
        }
        loading = item.status != .readyToPlay
        let durationKnown = length.isFinite && length > 0 && length <= 900
        if (loading || !durationKnown), let start = originalStartedAt, Date().timeIntervalSince(start) > 40 { originalFailed(); return }
        if stream.currentTime().seconds > 900 { originalFailed(); return }
        let t = stream.currentTime().seconds
        if originalSeek == nil, t.isFinite { position = max(0, duration > 0 ? min(duration, t) : t) }
        playing = playWhenReady && stream.timeControlStatus == .playing
        if originalSeek == nil, item.status == .readyToPlay, length.isFinite, length > 0,
           position >= length - 0.025, stream.timeControlStatus == .paused {
            position = length; playing = false; playWhenReady = false
        }
        if oldPlaying != playing || oldDuration != duration { publishNowPlaying() }
    }
    private func retryOriginal() {
        guard isOriginal, let item = track, let api = originalAPI, !loading else { return }
        // Retry by the existing bounded whole-file path only after the user
        // explicitly presses Play. Never issue an automatic second download.
        close(); track = item; isOriginal = true; originalAPI = api
        loading = true; playWhenReady = true
        download(item, api: api, original: true)
    }
    func openLocal(music: URL, vocals: URL?, lrc: URL?) throws {
        guard !recording else { return }
        let folder = try makeTempFolder()
        do {
            func copy(_ source: URL, _ name: String) throws -> URL {
                let scoped = source.startAccessingSecurityScopedResource(); defer { if scoped { source.stopAccessingSecurityScopedResource() } }
                let size = try source.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0
                guard size > 0, size <= 100 * 1024 * 1024 else { throw AppError.tooLarge }
                let dest = folder.appendingPathComponent(name).appendingPathExtension(source.pathExtension)
                try FileManager.default.copyItem(at: source, to: dest); return dest
            }
            let m = try copy(music, "music"), v = try vocals.map { try copy($0, "vocals") }
            var lines: [LyricLine] = []
            if let lrc {
                let file = try copy(lrc, "lyrics")
                let data = try Data(contentsOf: file); guard data.count <= 1024 * 1024 else { throw AppError.tooLarge }
                if let text = String(data: data, encoding: .utf8) { lines = parseLRC(text) }
            }
            let item = Track(providerTrackId: "local-\(UUID().uuidString)", title: music.deletingPathExtension().lastPathComponent, artist: "Локальная фонограмма")
            close(); try install(.init(directory: folder, music: m, vocals: v, lyrics: lines, expectedDuration: nil), track: item)
        } catch { try? FileManager.default.removeItem(at: folder); throw error }
    }
    private func install(_ data: MediaBundle, track: Track) throws {
        let m = try AVAudioFile(forReading: data.music), v = try data.vocals.map { try AVAudioFile(forReading: $0) }
        let d = Double(m.length) / m.processingFormat.sampleRate
        guard d.isFinite, d > 0, d <= 900, m.length <= Int64(UInt32.max) else { throw AppError.incompatibleAudio }
        if let v { let vd = Double(v.length) / v.processingFormat.sampleRate; guard abs(d - vd) <= 0.1, v.length <= Int64(UInt32.max) else { throw AppError.incompatibleAudio } }
        if let expected = data.expectedDuration, abs(expected - d) > 1 { throw AppError.incompatibleAudio }
        engine.stop(); engine.disconnectNodeOutput(backing); engine.disconnectNodeOutput(voice)
        engine.connect(backing, to: mixer, format: m.processingFormat)
        if let v { engine.connect(voice, to: mixer, format: v.processingFormat) }
        musicFile = m; voiceFile = v; bundle = data; self.track = data.canonicalTrack ?? track; duration = d; position = 0; anchor = 0; error = nil
        musicMuted = false; vocalsMuted = false; music = 100; vocals = NativePlayerParity.defaultVocals; pitch = 0; speed = 1; naturalFinish = nil; performanceGate.reset(); publishNowPlaying()
    }
    func toggle() {
        guard !recording else { return }
        if originalStream != nil { playWhenReady ? pause() : play(); return }
        if loading { playWhenReady.toggle(); return }
        playing ? pause() : play()
    }
    func play() {
        if originalStream != nil { playOriginal(); return }
        if isOriginal && musicFile == nil && !loading { retryOriginal(); return }
        guard let m = musicFile, !playing, duration > 0 else { return }
        naturalFinish = nil
        if position >= duration - 0.02 { position = 0; performanceGate.reset() }
        do {
            let session = AVAudioSession.sharedInstance()
            if !recording { try session.setCategory(.playback, mode: .default); try session.setActive(true) }
            if !engine.isRunning { try engine.start() }
            backing.stop(); voice.stop(); anchor = position
            func schedule(_ node: AVAudioPlayerNode, _ file: AVAudioFile) {
                let start = min(file.length - 1, max(0, AVAudioFramePosition(position * file.processingFormat.sampleRate)))
                let count = file.length - start
                if count > 0 { node.scheduleSegment(file, startingFrame: start, frameCount: AVAudioFrameCount(count), at: nil) }
            }
            schedule(backing, m); if let v = voiceFile { schedule(voice, v) }
            let time = AVAudioTime(hostTime: mach_absolute_time() + AVAudioTime.hostTime(forSeconds: NativeRecordingTimeline.scheduledLeadSeconds))
            backing.play(at: time); if voiceFile != nil { voice.play(at: time) }
            playing = true; error = nil; publishNowPlaying()
            if let event = performanceGate.start(track: track, original: isOriginal) { performanceEvent = event }
        } catch { playing = false; self.error = error.localizedDescription }
    }
    func pause() {
        naturalFinish = nil; playWhenReady = false
        if let stream = originalStream { stream.pause(); tickOriginal(); playing = false; publishNowPlaying(); return }
        tick(natural: false); playing = false; backing.stop(); voice.stop(); anchor = position; publishNowPlaying()
    }
    func seek(_ value: Double) {
        guard !recording, value.isFinite else { return }
        if originalStream != nil { seekOriginal(value); return }
        let was = playing, target = max(0, min(duration, value))
        let restarting = duration > 0 && position >= duration - 0.025 && target < duration - 0.025
        pause(); position = target; anchor = position
        if restarting { performanceGate.reset() }
        if was && position < duration { play() }
        publishNowPlaying()
    }
    var canRecord: Bool { !isOriginal && !recording && !loading && bundle != nil && duration > 0 && NativeTakeTransport(pitch: pitch, rate: speed) != nil }
    func beginRecording() throws {
        guard canRecord else { throw AppError.unsupportedRecording }
        cancelLyrics(); pause(); engine.stop(); position = NativeRecordingTimeline.startingPosition(position, duration: duration); anchor = position; recording = true; publishNowPlaying()
    }
    func positionForRecording(_ value: Double) {
        guard recording else { return }
        pause(); position = NativeRecordingTimeline.startingPosition(value, duration: duration); anchor = position; publishNowPlaying()
    }
    func endRecording() { pause(); engine.stop(); recording = false; try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation) }
    func close() {
        guard !recording else { return }; generation = UUID(); loadTask?.cancel(); loadTask = nil; cancelLyrics(); pause(); disposeOriginal(); originalAPI = nil; engine.stop(); musicFile = nil; voiceFile = nil
        if let folder = bundle?.directory { try? FileManager.default.removeItem(at: folder) }
        bundle = nil; track = nil; duration = 0; position = 0; loading = false; isOriginal = false; playWhenReady = false; naturalFinish = nil; error = nil
        MPNowPlayingInfoCenter.default().nowPlayingInfo = nil
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }
    private func tick(natural: Bool = true) {
        if originalStream != nil { tickOriginal(); return }
        guard playing, let nodeTime = backing.lastRenderTime, let time = backing.playerTime(forNodeTime: nodeTime), time.sampleRate > 0 else { return }
        position = min(duration, max(anchor, anchor + Double(time.sampleTime) / time.sampleRate))
        if position >= duration - 0.025 { position = duration; playing = false; backing.stop(); voice.stop(); publishNowPlaying(); if natural && !recording && !isOriginal { naturalFinish = UUID() } }
    }
    private func publishNowPlaying() {
        guard let track, duration > 0 else { return }
        MPNowPlayingInfoCenter.default().nowPlayingInfo = [MPMediaItemPropertyTitle: track.title, MPMediaItemPropertyArtist: track.artist, MPMediaItemPropertyPlaybackDuration: duration, MPNowPlayingInfoPropertyElapsedPlaybackTime: position, MPNowPlayingInfoPropertyPlaybackRate: playing ? (isOriginal ? 1 : speed) : 0]
    }
}



// AVFoundation uses a private, non-network URL for this asset. The delegate
// services only bounded MP3 byte ranges via the existing no-redirect API.
// All delegate state lives on the main queue; no URL from a media request is
// ever turned into a network destination. A four-page memory cache coalesces
// overlapping reads without persisting original audio.
@MainActor private final class OriginalStreamLoader: NSObject, AVAssetResourceLoaderDelegate {
    let url = URL(string: "anyminus-original://audio/\(UUID().uuidString)/original.mp3")!
    private let api: API
    private let trackID: String
    private var closed = false
    private var total: Int64?
    private var cache: [Int64: (NativeOriginalRange, Data)] = [:]
    private var recent: [Int64] = []
    private var pending: [Int64: Task<(NativeOriginalRange, Data), Error>] = [:]
    private var requests: [ObjectIdentifier: Task<Void, Never>] = [:]
    private var networkReads = 0
    init(api: API, trackID: String) { self.api = api; self.trackID = trackID; super.init() }
    nonisolated func resourceLoader(_ resourceLoader: AVAssetResourceLoader, shouldWaitForLoadingOfRequestedResource request: AVAssetResourceLoadingRequest) -> Bool {
        MainActor.assumeIsolated { begin(request) }
    }
    nonisolated func resourceLoader(_ resourceLoader: AVAssetResourceLoader, didCancel request: AVAssetResourceLoadingRequest) {
        MainActor.assumeIsolated {
            requests.removeValue(forKey: ObjectIdentifier(request))?.cancel()
        }
    }
    private func begin(_ request: AVAssetResourceLoadingRequest) -> Bool {
        guard !closed, request.request.url == url, requests.count < 8 else { return false }
        let key = ObjectIdentifier(request)
        guard requests[key] == nil else { return false }
        requests[key] = Task { [weak self] in
            guard let self else { return }
            defer { self.requests.removeValue(forKey: key) }
            do {
                try await self.fill(request)
                guard !Task.isCancelled, !request.isCancelled, !self.closed else { return }
                request.finishLoading()
            } catch {
                guard !Task.isCancelled, !request.isCancelled, !self.closed else { return }
                request.finishLoading(with: error)
            }
        }
        return true
    }
    private func fill(_ request: AVAssetResourceLoadingRequest) async throws {
        if total == nil { _ = try await page(0) }
        guard let total, !closed else { throw AppError.invalidResponse }
        try Task.checkCancellation()
        if let info = request.contentInformationRequest {
            info.contentType = UTType.mp3.identifier; info.contentLength = total; info.isByteRangeAccessSupported = true
        }
        guard let data = request.dataRequest else { return }
        guard let end = NativeOriginalRange.requestEnd(offset: data.requestedOffset, length: data.requestedLength, total: total, allToEnd: data.requestsAllDataToEndOfResource) else { throw AppError.invalidResponse }
        var current = max(data.requestedOffset, data.currentOffset)
        guard current <= end else { throw AppError.invalidResponse }
        while current < end {
            try Task.checkCancellation()
            guard !closed, !request.isCancelled, let start = NativeOriginalRange.pageStart(current) else { throw CancellationError() }
            let (range, bytes) = try await page(start)
            try Task.checkCancellation()
            guard !closed, !request.isCancelled else { throw CancellationError() }
            let from = Int(current - range.start), until = Int(min(end, range.end + 1) - range.start)
            guard from >= 0, until > from, until <= bytes.count else { throw AppError.invalidResponse }
            data.respond(with: bytes.subdata(in: from..<until)); current = range.start + Int64(until)
        }
    }
    private func page(_ start: Int64) async throws -> (NativeOriginalRange, Data) {
        guard !closed else { throw CancellationError() }
        if let existing = cache[start] { touch(start); return existing }
        let task: Task<(NativeOriginalRange, Data), Error>
        if let existing = pending[start] { task = existing }
        else {
            guard networkReads < 256, pending.count < 4 else { throw AppError.invalidResponse }
            networkReads += 1
            let expected = total
            task = Task { [api, trackID] in try await api.originalChunk(trackID: trackID, start: start, knownTotal: expected) }
            pending[start] = task
        }
        // The task can have multiple waiters. Cancellation of one loading
        // request must not cancel a shared range needed by another request.
        let result: (NativeOriginalRange, Data)
        do { result = try await task.value }
        catch { pending.removeValue(forKey: start); throw error }
        pending.removeValue(forKey: start)
        guard !closed, total.map({ $0 == result.0.total }) != false else { throw AppError.invalidResponse }
        total = result.0.total; cache[start] = result; touch(start)
        while recent.count > 4, let first = recent.first { recent.removeFirst(); cache.removeValue(forKey: first) }
        return result
    }
    private func touch(_ start: Int64) { recent.removeAll { $0 == start }; recent.append(start) }
    private func cancelPending() { for task in pending.values { task.cancel() }; pending.removeAll() }
    func close() {
        closed = true; for task in requests.values { task.cancel() }; requests.removeAll()
        cancelPending(); cache.removeAll(); recent.removeAll()
    }
}
