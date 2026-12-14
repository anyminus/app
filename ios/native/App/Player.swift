import SwiftUI
import AVFoundation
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
    var playingOrWaiting: Bool { playing || (loading && playWhenReady) }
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
    func open(_ item: Track, api: API, original: Bool = false) {
        guard !recording else { return }
        if original && isOriginal && track?.id == item.id && (loading || bundle != nil) { toggle(); return }
        close(); track = item; isOriginal = original; playWhenReady = true; loading = true
        let token = generation
        loadTask = Task { [weak self] in
            do {
                let result = try await api.prepare(item, original: original)
                guard let self, self.generation == token, !Task.isCancelled else { try? FileManager.default.removeItem(at: result.directory); return }
                do { try self.install(result, track: item) } catch { try? FileManager.default.removeItem(at: result.directory); throw error }
                let shouldPlay = self.playWhenReady && UIApplication.shared.applicationState == .active
                self.loading = false; self.playWhenReady = false
                if shouldPlay { self.play() }
            } catch { guard let self, self.generation == token, !Task.isCancelled else { return }; self.loading = false; self.playWhenReady = false; self.error = error.localizedDescription }
        }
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
        musicFile = m; voiceFile = v; bundle = data; self.track = track; duration = d; position = 0; anchor = 0; error = nil
        musicMuted = false; vocalsMuted = false; music = 100; vocals = NativePlayerParity.defaultVocals; pitch = 0; speed = 1; naturalFinish = nil; performanceGate.reset(); publishNowPlaying()
    }
    func toggle() {
        guard !recording else { return }
        if loading { playWhenReady.toggle(); return }
        playing ? pause() : play()
    }
    func play() {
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
    func pause() { naturalFinish = nil; playWhenReady = false; tick(natural: false); playing = false; backing.stop(); voice.stop(); anchor = position; publishNowPlaying() }
    func seek(_ value: Double) {
        guard !recording, value.isFinite else { return }
        let was = playing, target = max(0, min(duration, value))
        let restarting = duration > 0 && position >= duration - 0.025 && target < duration - 0.025
        pause(); position = target; anchor = position
        if restarting { performanceGate.reset() }
        if was && position < duration { play() }
        publishNowPlaying()
    }
    func beginRecording() throws {
        guard !recording, pitch == 0, abs(speed - 1) < 0.001, bundle != nil, duration > 0 else { throw AppError.unsupportedRecording }
        pause(); engine.stop(); position = NativeRecordingTimeline.startingPosition(position, duration: duration); anchor = position; recording = true; publishNowPlaying()
    }
    func positionForRecording(_ value: Double) {
        guard recording else { return }
        pause(); position = NativeRecordingTimeline.startingPosition(value, duration: duration); anchor = position; publishNowPlaying()
    }
    func endRecording() { pause(); engine.stop(); recording = false; try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation) }
    func close() {
        guard !recording else { return }; generation = UUID(); loadTask?.cancel(); loadTask = nil; pause(); engine.stop(); musicFile = nil; voiceFile = nil
        if let folder = bundle?.directory { try? FileManager.default.removeItem(at: folder) }
        bundle = nil; track = nil; duration = 0; position = 0; loading = false; isOriginal = false; playWhenReady = false; naturalFinish = nil; error = nil
        MPNowPlayingInfoCenter.default().nowPlayingInfo = nil
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }
    private func tick(natural: Bool = true) {
        guard playing, let nodeTime = backing.lastRenderTime, let time = backing.playerTime(forNodeTime: nodeTime), time.sampleRate > 0 else { return }
        position = min(duration, max(anchor, anchor + Double(time.sampleTime) / time.sampleRate))
        if position >= duration - 0.025 { position = duration; playing = false; backing.stop(); voice.stop(); publishNowPlaying(); if natural && !recording && !isOriginal { naturalFinish = UUID() } }
    }
    private func publishNowPlaying() {
        guard let track, duration > 0 else { return }
        MPNowPlayingInfoCenter.default().nowPlayingInfo = [MPMediaItemPropertyTitle: track.title, MPMediaItemPropertyArtist: track.artist, MPMediaItemPropertyPlaybackDuration: duration, MPNowPlayingInfoPropertyElapsedPlaybackTime: position, MPNowPlayingInfoPropertyPlaybackRate: playing ? speed : 0]
    }
}

