import SwiftUI
@preconcurrency import AVFoundation
import AVKit
import QuartzCore
import UIKit

struct CameraPreview: UIViewRepresentable {
    let session: AVCaptureSession
    final class Preview: UIView {
        override class var layerClass: AnyClass { AVCaptureVideoPreviewLayer.self }
        var preview: AVCaptureVideoPreviewLayer { layer as! AVCaptureVideoPreviewLayer }
    }
    func makeUIView(context: Context) -> Preview { let view = Preview(); view.preview.session = session; view.preview.videoGravity = .resizeAspectFill; return view }
    func updateUIView(_ uiView: Preview, context: Context) {}
}

@MainActor final class Recorder: NSObject, ObservableObject, AVCaptureFileOutputRecordingDelegate {
    let capture = AVCaptureSession()
    private let movie = AVCaptureMovieFileOutput()
    private let queue = DispatchQueue(label: "com.anyminus.capture")
    @Published var status = "Подготовка камеры…"
    @Published private(set) var ready = false
    @Published private(set) var busy = true
    @Published private(set) var recording = false
    @Published private(set) var raw: URL?
    @Published private(set) var result: URL?
    @Published var musicLevel = 0.55
    @Published var micLevel = 1.0
    @Published var compensation = 0.0
    @Published var overlay = true
    private weak var player: Player?
    private var folder: URL?
    private var configured = false
    private var active = true
    private var playbackOffset = 0.0
    private var rawStartedAt = 0.0
    private var savedLevels: (Float, Float) = (1, 0)
    private var interruption: NSObjectProtocol?
    init(player: Player) { self.player = player; super.init() }
    func prepare() async {
        guard active, !configured else { return }
        defer { busy = false }
        guard await AVCaptureDevice.requestAccess(for: .video), await AVCaptureDevice.requestAccess(for: .audio), active else { status = AppError.permission.localizedDescription; return }
        do {
            guard let player else { throw AppError.invalidResponse }
            try player.beginRecording()
            let audio = AVAudioSession.sharedInstance()
            try audio.setCategory(.playAndRecord, mode: .default, options: [.defaultToSpeaker, .allowBluetoothA2DP])
            try audio.setActive(true)
            let camera = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .front)
            guard let camera, let mic = AVCaptureDevice.default(for: .audio) else { throw AppError.permission }
            let videoInput = try AVCaptureDeviceInput(device: camera), audioInput = try AVCaptureDeviceInput(device: mic)
            capture.beginConfiguration()
            capture.automaticallyConfiguresApplicationAudioSession = false
            if capture.canSetSessionPreset(.hd1280x720) { capture.sessionPreset = .hd1280x720 }
            guard capture.canAddInput(videoInput), capture.canAddInput(audioInput), capture.canAddOutput(movie) else { capture.commitConfiguration(); throw AppError.invalidResponse }
            capture.addInput(videoInput); capture.addInput(audioInput); capture.addOutput(movie)
            movie.maxRecordedDuration = CMTime(seconds: min(900, player.duration + 5), preferredTimescale: 600)
            movie.maxRecordedFileSize = 400 * 1024 * 1024
            // Preserve portrait output using the iOS 17 rotation API.
            if let connection = movie.connection(with: .video), connection.isVideoRotationAngleSupported(90) { connection.videoRotationAngle = 90 }
            capture.commitConfiguration(); configured = true
            let s = capture
            await withCheckedContinuation { (c: CheckedContinuation<Void, Never>) in queue.async { s.startRunning(); c.resume() } }
            guard active else { await stopSession(); return }
            ready = s.isRunning; status = ready ? "Камера готова. Рекомендуются наушники." : "Камера не запустилась."
            interruption = NotificationCenter.default.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: .main) { [weak self] _ in Task { @MainActor in self?.stop() } }
        } catch { status = error.localizedDescription; player?.endRecording() }
    }
    func start() {
        guard ready, !busy, !recording, let player, player.bundle != nil else { return }
        do {
            if let folder { try? FileManager.default.removeItem(at: folder) }
            let dir = try makeTempFolder(); folder = dir; raw = nil; result = nil
            player.rewindForRecording(); savedLevels = (Float(player.effectiveMusic / 100), Float(player.effectiveVocals / 100)); playbackOffset = 0; busy = true
            status = "Запуск записи…"
            movie.startRecording(to: dir.appendingPathComponent("recording.mov"), recordingDelegate: self)
        } catch { status = error.localizedDescription }
    }
    func stop() { if movie.isRecording { busy = true; player?.pause(); movie.stopRecording(); status = "Сохранение…" } }
    nonisolated func fileOutput(_ output: AVCaptureFileOutput, didStartRecordingTo fileURL: URL, from connections: [AVCaptureConnection]) {
        Task { @MainActor in
            guard self.active else { self.movie.stopRecording(); return }
            self.rawStartedAt = max(0, self.movie.recordedDuration.seconds.isFinite ? self.movie.recordedDuration.seconds : 0)
            self.playbackOffset = self.rawStartedAt + 0.06
            self.recording = true; self.busy = false; self.status = "Идёт запись"; self.player?.play()
            if self.player?.playing != true { self.stop() }
        }
    }
    nonisolated func fileOutput(_ output: AVCaptureFileOutput, didFinishRecordingTo outputFileURL: URL, from connections: [AVCaptureConnection], error: Error?) {
        Task { @MainActor in
            self.player?.pause(); self.recording = false; self.busy = true
            let ns = error as NSError?
            guard error == nil || ns?.userInfo[AVErrorRecordingSuccessfullyFinishedKey] as? Bool == true else { self.status = error?.localizedDescription ?? "Ошибка записи"; self.busy = false; return }
            self.raw = outputFileURL; self.status = "Создание MP4…"
            do { self.result = try await self.export(outputFileURL); self.status = "Видео готово. Проверьте синхронизацию." }
            catch { self.status = "Исходник сохранён. Экспорт: \(error.localizedDescription)" }
            self.busy = false
        }
    }
    private func export(_ input: URL) async throws -> URL {
        guard let player, let media = player.bundle, let folder else { throw AppError.invalidResponse }
        let source = AVURLAsset(url: input), composition = AVMutableComposition()
        let duration = try await source.load(.duration)
        guard duration.seconds.isFinite, duration.seconds > 0, let video = try await source.loadTracks(withMediaType: .video).first,
              let destVideo = composition.addMutableTrack(withMediaType: .video, preferredTrackID: kCMPersistentTrackID_Invalid) else { throw AppError.invalidResponse }
        let videoRange = try await video.load(.timeRange)
        try destVideo.insertTimeRange(videoRange, of: video, at: .zero)
        let transform = try await video.load(.preferredTransform)
        destVideo.preferredTransform = transform
        var params: [AVAudioMixInputParameters] = []
        let denom = max(1, micLevel + musicLevel * Double(savedLevels.0 + savedLevels.1))
        if let mic = try await source.loadTracks(withMediaType: .audio).first, let dest = composition.addMutableTrack(withMediaType: .audio, preferredTrackID: kCMPersistentTrackID_Invalid) {
            let range = try await mic.load(.timeRange)
            let start = CMTimeMaximum(.zero, range.start - videoRange.start)
            let length = CMTimeMinimum(range.duration, videoRange.duration - start)
            if length.seconds > 0 { try dest.insertTimeRange(CMTimeRange(start: range.start, duration: length), of: mic, at: start); let p = AVMutableAudioMixInputParameters(track: dest); p.setVolume(Float(micLevel / denom), at: .zero); params.append(p) }
        }
        let shift = playbackOffset + compensation / 1000
        for (url, level) in [(Optional(media.music), savedLevels.0), (media.vocals, savedLevels.1)] {
            guard let url, level > 0 else { continue }
            let asset = AVURLAsset(url: url)
            guard let stem = try await asset.loadTracks(withMediaType: .audio).first, let dest = composition.addMutableTrack(withMediaType: .audio, preferredTrackID: kCMPersistentTrackID_Invalid) else { continue }
            let range = try await stem.load(.timeRange)
            let sourceOffset = max(0, -shift), destOffset = max(0, shift)
            let length = min(range.duration.seconds - sourceOffset, videoRange.duration.seconds - destOffset)
            guard length > 0 else { continue }
            let rangeStart = range.start + CMTime(seconds: sourceOffset, preferredTimescale: 60000)
            try dest.insertTimeRange(CMTimeRange(start: rangeStart, duration: CMTime(seconds: length, preferredTimescale: 60000)), of: stem, at: CMTime(seconds: destOffset, preferredTimescale: 60000))
            let p = AVMutableAudioMixInputParameters(track: dest); p.setVolume(level * Float(musicLevel / denom), at: .zero); params.append(p)
        }
        let mix = AVMutableAudioMix(); mix.inputParameters = params
        guard let exporter = AVAssetExportSession(asset: composition, presetName: AVAssetExportPresetHighestQuality) else { throw AppError.invalidResponse }
        let output = folder.appendingPathComponent("AnyMinus.mp4")
        exporter.outputURL = output; exporter.outputFileType = .mp4; exporter.audioMix = mix
        exporter.timeRange = CMTimeRange(start: .zero, duration: videoRange.duration)
        if overlay {
            let size = try await video.load(.naturalSize)
            let bounds = CGRect(origin: .zero, size: size).applying(transform).standardized
            let renderSize = CGSize(width: abs(bounds.width), height: abs(bounds.height))
            guard renderSize.width > 0, renderSize.height > 0 else { throw AppError.invalidResponse }
            let adjusted = transform.concatenating(CGAffineTransform(translationX: -bounds.minX, y: -bounds.minY))
            destVideo.preferredTransform = .identity
            let layerInstruction = AVMutableVideoCompositionLayerInstruction(assetTrack: destVideo); layerInstruction.setTransform(adjusted, at: .zero)
            let instruction = AVMutableVideoCompositionInstruction(); instruction.timeRange = CMTimeRange(start: .zero, duration: videoRange.duration); instruction.layerInstructions = [layerInstruction]
            let videoComposition = AVMutableVideoComposition(); videoComposition.renderSize = renderSize; videoComposition.frameDuration = CMTime(value: 1, timescale: 30); videoComposition.instructions = [instruction]
            let parent = CALayer(); parent.frame = CGRect(origin: .zero, size: renderSize)
            let videoLayer = CALayer(); videoLayer.frame = parent.bounds; parent.addSublayer(videoLayer)
            func textLayer(_ value: String, frame: CGRect, fontSize: CGFloat) -> CATextLayer {
                let layer = CATextLayer(); layer.frame = frame; layer.string = value; layer.fontSize = fontSize; layer.foregroundColor = UIColor.white.cgColor; layer.backgroundColor = UIColor.black.withAlphaComponent(0.55).cgColor; layer.alignmentMode = .center; layer.isWrapped = true; layer.contentsScale = 1; return layer
            }
            let w = renderSize.width, h = renderSize.height
            let brand = textLayer("AnyMinus · \(player.track?.title ?? "Караоке")", frame: CGRect(x: 0, y: h * 0.90, width: w, height: h * 0.10), fontSize: w * 0.038); parent.addSublayer(brand)
            let valid = media.lyrics.filter { Double($0.startMs) / 1000 + shift < videoRange.duration.seconds }
            for i in valid.indices {
                let begin = max(0, Double(valid[i].startMs) / 1000 + shift)
                let end = i + 1 < valid.count ? min(videoRange.duration.seconds, Double(valid[i+1].startMs) / 1000 + shift) : videoRange.duration.seconds
                guard end > begin else { continue }
                let l = textLayer(valid[i].text, frame: CGRect(x: w * 0.035, y: h * 0.09, width: w * 0.93, height: h * 0.16), fontSize: w * 0.052)
                l.opacity = 0; let fade = CABasicAnimation(keyPath: "opacity"); fade.fromValue = 1; fade.toValue = 1; fade.beginTime = AVCoreAnimationBeginTimeAtZero + begin; fade.duration = end - begin; fade.isRemovedOnCompletion = false; l.add(fade, forKey: "visible"); parent.addSublayer(l)
            }
            videoComposition.animationTool = AVVideoCompositionCoreAnimationTool(postProcessingAsVideoLayer: videoLayer, in: parent); exporter.videoComposition = videoComposition
        }
        await exporter.export()
        guard exporter.status == .completed else { throw exporter.error ?? AppError.invalidResponse }; return output
    }
    private func stopSession() async { let s = capture; await withCheckedContinuation { (c: CheckedContinuation<Void, Never>) in queue.async { if s.isRunning { s.stopRunning() }; c.resume() } } }
    func shutdown() async {
        active = false; if movie.isRecording { movie.stopRecording() }; await stopSession(); player?.endRecording()
        if let interruption { NotificationCenter.default.removeObserver(interruption) }
        if let folder { try? FileManager.default.removeItem(at: folder) }
    }
}

struct RecordingView: View {
    @ObservedObject var player: Player
    @StateObject private var recorder: Recorder
    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var scenePhase
    @State private var closing = false
    @State private var headphones = false
    @State private var confirmed = false
    @State private var preview: URL?
    init(player: Player) { self.player = player; _recorder = StateObject(wrappedValue: Recorder(player: player)) }
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 16) {
                    if confirmed {
                        CameraPreview(session: recorder.capture).aspectRatio(3/4, contentMode: .fit).clipShape(RoundedRectangle(cornerRadius: 20))
                            .overlay(alignment: .bottom) { LyricsPanel(player: player).padding(10).background(AMPalette.card.opacity(0.92), in: RoundedRectangle(cornerRadius: 16)).padding(8) }
                            .overlay(alignment: .topTrailing) { if recorder.recording { Label("REC", systemImage: "circle.fill").foregroundStyle(.white).padding(8).background(AMPalette.record, in: Capsule()).padding() } }
                        Text(recorder.status).font(.footnote)
                        Button { if recorder.recording { recorder.stop() } else { recorder.start() } } label: { Label(recorder.recording ? "Остановить" : "Записать", systemImage: recorder.recording ? "stop.fill" : "record.circle").frame(maxWidth: .infinity) }
                            .buttonStyle(AMActionStyle(kind: .record)).disabled(!recorder.ready || recorder.busy)
                        VStack(alignment: .leading, spacing: 10) {
                            Text("Настройки экспорта").font(.headline)
                            VStack(alignment: .leading) {
                                Text("Музыка: \(Int(recorder.musicLevel * 100))%")
                                Slider(value: $recorder.musicLevel, in: 0...1, step: 0.01).accessibilityLabel("Громкость музыки в видео")
                                Text("Голос: \(Int(recorder.micLevel * 100))%")
                                Slider(value: $recorder.micLevel, in: 0...1, step: 0.01).accessibilityLabel("Громкость голоса в видео")
                                Text("Смещение музыки: \(Int(recorder.compensation)) мс")
                                Slider(value: $recorder.compensation, in: -500...500, step: 5).accessibilityLabel("Компенсация задержки музыки")
                                Toggle("Текст и логотип на видео", isOn: $recorder.overlay)
                            }.disabled(recorder.busy || recorder.recording)
                        }.amCard()
                        if let raw = recorder.raw { ShareLink(item: raw) { Label("Сохранить / поделиться исходником", systemImage: "square.and.arrow.up") } }
                        if let result = recorder.result {
                            Button("Просмотреть MP4") { preview = result }
                            ShareLink(item: result) { Label("Сохранить / поделиться MP4", systemImage: "square.and.arrow.up") }
                        }
                    } else {
                        Image(systemName: "headphones").font(.system(size: 56)).padding()
                        Text("Вы в наушниках?").font(.title2.bold())
                        Text("Наушники уменьшают попадание фонограммы в микрофон. При записи через динамик возможен повторный захват музыки.").foregroundStyle(.secondary)
                        Button { headphones = true; begin() } label: { Text("Да").frame(maxWidth: .infinity) }.buttonStyle(AMActionStyle())
                        Button { begin() } label: { Text("Нет").frame(maxWidth: .infinity) }.buttonStyle(AMActionStyle(kind: .secondary))
                    }
                }.padding(16).frame(maxWidth: 540).frame(maxWidth: .infinity)
            }.amScreen().navigationTitle("Видеокараоке").navigationBarTitleDisplayMode(.inline)
                .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Закрыть") { closing = true; Task { await recorder.shutdown(); dismiss() } }.disabled(recorder.recording || (confirmed && recorder.busy) || closing) } }
        }.interactiveDismissDisabled(true)
            .onChange(of: scenePhase) { _, phase in if phase != .active { recorder.stop() } }
            .sheet(isPresented: Binding(get: { preview != nil }, set: { if !$0 { preview = nil } })) { if let preview { VideoPlayer(player: AVPlayer(url: preview)) } }
    }
    private func begin() { confirmed = true; Task { await recorder.prepare() } }
}
