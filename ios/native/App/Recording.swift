import SwiftUI
@preconcurrency import AVFoundation
import AVKit
import QuartzCore
import UIKit
import Darwin
import CoreImage
import Photos

struct CameraPreview: UIViewRepresentable {
    let session: AVCaptureSession
    let front: Bool
    final class Preview: UIView {
        override class var layerClass: AnyClass { AVCaptureVideoPreviewLayer.self }
        var preview: AVCaptureVideoPreviewLayer { layer as! AVCaptureVideoPreviewLayer }
    }
    func makeUIView(context: Context) -> Preview { let view = Preview(); view.preview.session = session; view.preview.videoGravity = .resizeAspectFill; return view }
    func updateUIView(_ uiView: Preview, context: Context) {
        if let connection = uiView.preview.connection {
            if connection.isVideoRotationAngleSupported(90), connection.videoRotationAngle != 90 { connection.videoRotationAngle = 90 }
            if connection.isVideoMirroringSupported {
                if connection.automaticallyAdjustsVideoMirroring { connection.automaticallyAdjustsVideoMirroring = false }
                if connection.isVideoMirrored != front { connection.isVideoMirrored = front }
            }
        }
    }
}

// Input tap writes only into bounded in-memory bins; no monitoring, disk or upload.
private final class NativeProbeCapture: @unchecked Sendable {
    private let lock = NSLock()
    private var start: Double?
    private var sums: [Double]
    private var counts: [Int]
    private var invalid = false
    init(count: Int) {
        sums = .init(repeating: 0, count: count); counts = .init(repeating: 0, count: count)
    }
    func arm(host: UInt64) { lock.lock(); defer { lock.unlock() }; start = AVAudioTime.seconds(forHostTime: host) }
    func push(_ buffer: AVAudioPCMBuffer, time: AVAudioTime) {
        lock.lock(); defer { lock.unlock() }
        guard let start else { return }
        let format = buffer.format, rate = format.sampleRate, channels = Int(format.channelCount)
        guard time.isHostTimeValid, (8_000...192_000).contains(rate), (1...8).contains(channels),
              !format.isInterleaved, let planes = buffer.floatChannelData else { invalid = true; return }
        let base = AVAudioTime.seconds(forHostTime: time.hostTime) - start
        guard base.isFinite, abs(base) < 60 else { invalid = true; return }
        for i in 0..<Int(buffer.frameLength) {
            let bin = Int(floor((base + Double(i) / rate) * Double(NativeAcousticProbe.rate)))
            guard sums.indices.contains(bin) else { continue }
            var value = 0.0
            for c in 0..<channels {
                let x = Double(planes[c][i])
                guard x.isFinite, abs(x) < 0.99 else { invalid = true; return }
                value += x / Double(channels)
            }
            sums[bin] += value; counts[bin] += 1
        }
    }
    func samples() -> [Float]? {
        lock.lock(); defer { lock.unlock() }
        // Reject incomplete capture, rather than silently filling a discontinuity.
        guard !invalid, counts.allSatisfy({ $0 > 0 }) else { return nil }
        return sums.indices.map { Float(sums[$0] / Double(counts[$0])) }
    }
}



// Isolated MultiCam path; the existing AVCaptureMovieFileOutput path is unchanged.
// Capture, pairing, frame composition and writer state are serialized on this queue.
private final class NativeDualCapture: NSObject, AVCaptureDataOutputSynchronizerDelegate, AVCaptureAudioDataOutputSampleBufferDelegate, @unchecked Sendable {
    private let queue = DispatchQueue(label: "com.anyminus.dual-capture")
    private let session = AVCaptureMultiCamSession()
    private let frontOutput = AVCaptureVideoDataOutput(), backOutput = AVCaptureVideoDataOutput(), audioOutput = AVCaptureAudioDataOutput()
    private var synchronizer: AVCaptureDataOutputSynchronizer?
    private let renderer = CIContext(options: [.cacheIntermediates: false])
    private let colorSpace = CGColorSpaceCreateDeviceRGB()
    private var mainFront = true
    private var configured = false
    private var preview: ((UIImage) -> Void)?
    private var lastPairHost = 0.0
    private var lastPreviewHost = 0.0
    private var previewPending = false
    private var writer: AVAssetWriter?
    private var videoInput: AVAssetWriterInput?
    private var audioInput: AVAssetWriterInput?
    private var adaptor: AVAssetWriterInputPixelBufferAdaptor?
    private var firstPTS: CMTime?
    private var lastVideoPTS: CMTime?
    private var lastAudioPTS: CMTime?
    private var outputURL: URL?
    private var startCallback: ((Double) -> Void)?
    private var finishCallback: ((URL, Error?) -> Void)?
    private var finishing = false
    private var maximumDuration = 900.0
    private var generation = UUID()
    private var videoFrames = 0, audioFrames = 0

    static var supported: Bool {
        guard AVCaptureMultiCamSession.isMultiCamSupported else { return false }
        let discovery = AVCaptureDevice.DiscoverySession(deviceTypes: [.builtInWideAngleCamera], mediaType: .video, position: .unspecified)
        return discovery.supportedMultiCamDeviceSets.contains { set in
            set.contains { $0.position == .front } && set.contains { $0.position == .back }
        }
    }

    private func configure() throws {
        guard !configured, Self.supported,
              let front = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .front),
              let back = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back),
              let mic = AVCaptureDevice.default(for: .audio) else { throw AppError.permission }
        session.beginConfiguration()
        defer { session.commitConfiguration() }
        session.automaticallyConfiguresApplicationAudioSession = false
        func camera(_ device: AVCaptureDevice, output: AVCaptureVideoDataOutput) throws {
            // Prefer a small MultiCam-supported 24fps format to limit thermal and GPU load.
            let choices = device.formats.filter { format in
                let size = CMVideoFormatDescriptionGetDimensions(format.formatDescription)
                return format.isMultiCamSupported && size.width >= 640 && size.height >= 480 && size.width <= 1280 && size.height <= 720
                    && format.videoSupportedFrameRateRanges.contains { $0.minFrameRate <= 24 && $0.maxFrameRate >= 24 }
            }
            guard let format = choices.min(by: { a, b in
                let x = CMVideoFormatDescriptionGetDimensions(a.formatDescription), y = CMVideoFormatDescriptionGetDimensions(b.formatDescription)
                return Int(x.width) * Int(x.height) < Int(y.width) * Int(y.height)
            }) else { throw AppError.incompatibleAudio }
            try device.lockForConfiguration()
            device.activeFormat = format
            device.activeVideoMinFrameDuration = CMTime(value: 1, timescale: 24)
            device.activeVideoMaxFrameDuration = CMTime(value: 1, timescale: 24)
            device.unlockForConfiguration()
            let input = try AVCaptureDeviceInput(device: device)
            guard session.canAddInput(input) else { throw AppError.invalidResponse }
            session.addInputWithNoConnections(input)
            guard session.canAddOutput(output) else { throw AppError.invalidResponse }
            output.alwaysDiscardsLateVideoFrames = true
            output.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA]
            session.addOutputWithNoConnections(output)
            guard let port = input.ports.first(where: { $0.mediaType == .video }) else { throw AppError.invalidResponse }
            let connection = AVCaptureConnection(inputPorts: [port], output: output)
            guard session.canAddConnection(connection) else { throw AppError.invalidResponse }
            session.addConnection(connection)
            guard connection.isVideoRotationAngleSupported(90) else { throw AppError.invalidResponse }
            connection.videoRotationAngle = 90
            if connection.isVideoMirroringSupported {
                connection.automaticallyAdjustsVideoMirroring = false
                connection.isVideoMirrored = device.position == .front
            } else if device.position == .front { throw AppError.invalidResponse }
        }
        try camera(front, output: frontOutput); try camera(back, output: backOutput)
        let microphone = try AVCaptureDeviceInput(device: mic)
        guard session.canAddInput(microphone) else { throw AppError.invalidResponse }
        session.addInputWithNoConnections(microphone)
        guard session.canAddOutput(audioOutput) else { throw AppError.invalidResponse }
        session.addOutputWithNoConnections(audioOutput)
        guard let port = microphone.ports.first(where: { $0.mediaType == .audio }) else { throw AppError.invalidResponse }
        let connection = AVCaptureConnection(inputPorts: [port], output: audioOutput)
        guard session.canAddConnection(connection) else { throw AppError.invalidResponse }
        session.addConnection(connection)
        audioOutput.setSampleBufferDelegate(self, queue: queue)
        let pair = AVCaptureDataOutputSynchronizer(dataOutputs: [frontOutput, backOutput])
        pair.setDelegate(self, queue: queue); synchronizer = pair
        configured = true
    }
    func startPreview(front: Bool, onFrame: @escaping (UIImage) -> Void) async -> Bool {
        await withCheckedContinuation { continuation in
            queue.async {
                do {
                    if !self.configured { try self.configure() }
                    guard self.session.hardwareCost <= 1, self.session.systemPressureCost <= 1 else { continuation.resume(returning: false); return }
                    self.mainFront = front; self.preview = onFrame
                    self.lastPairHost = 0; self.lastPreviewHost = 0
                    self.session.startRunning()
                    continuation.resume(returning: self.session.isRunning)
                } catch { continuation.resume(returning: false) }
            }
        }
    }
    func swap(front: Bool) { queue.async { if self.writer == nil { self.mainFront = front } } }
    func stopPreview() async {
        await withCheckedContinuation { (continuation: CheckedContinuation<Void, Never>) in
            queue.async {
                self.preview = nil
                if self.session.isRunning { self.session.stopRunning() }
                continuation.resume()
            }
        }
    }

    func begin(url: URL, maxDuration: Double, onStarted: @escaping (Double) -> Void, onFinished: @escaping (URL, Error?) -> Void) {
        queue.async {
            guard self.writer == nil, !self.finishing, self.session.isRunning else { onFinished(url, AppError.invalidResponse); return }
            do {
                guard let audioSettings = self.audioOutput.recommendedAudioSettingsForAssetWriter(writingTo: .mov) else { throw AppError.incompatibleAudio }
                let writer = try AVAssetWriter(outputURL: url, fileType: .mov)
                let video = AVAssetWriterInput(mediaType: .video, outputSettings: [
                    AVVideoCodecKey: AVVideoCodecType.h264,
                    AVVideoWidthKey: NativeDualLayout.width, AVVideoHeightKey: NativeDualLayout.height,
                    AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: 3_000_000]
                ])
                let audio = AVAssetWriterInput(mediaType: .audio, outputSettings: audioSettings)
                video.expectsMediaDataInRealTime = true; audio.expectsMediaDataInRealTime = true
                guard writer.canAdd(video), writer.canAdd(audio) else { throw AppError.invalidResponse }
                writer.add(video); writer.add(audio)
                let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: video, sourcePixelBufferAttributes: [
                    kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
                    kCVPixelBufferWidthKey as String: NativeDualLayout.width, kCVPixelBufferHeightKey as String: NativeDualLayout.height,
                    kCVPixelBufferIOSurfacePropertiesKey as String: [:]
                ])
                self.writer = writer; self.videoInput = video; self.audioInput = audio; self.adaptor = adaptor
                self.outputURL = url; self.startCallback = onStarted; self.finishCallback = onFinished
                self.firstPTS = nil; self.lastVideoPTS = nil; self.lastAudioPTS = nil
                self.videoFrames = 0; self.audioFrames = 0; self.finishing = false
                self.maximumDuration = min(900, max(1, maxDuration))
                self.lastPairHost = CACurrentMediaTime()
                self.generation = UUID(); self.watch(self.generation)
            } catch { onFinished(url, error) }
        }
    }
    private func watch(_ token: UUID) {
        queue.asyncAfter(deadline: .now() + 0.5) { [weak self] in
            guard let self, self.generation == token, self.writer != nil, !self.finishing else { return }
            if CACurrentMediaTime() - self.lastPairHost > 2 || !self.session.isRunning || self.session.systemPressureCost > 1 || self.writer?.status == .failed {
                self.finish(error: AppError.invalidResponse)
            } else { self.watch(token) }
        }
    }

    func end() { queue.async { self.finish(error: nil) } }
    private func finish(error: Error?) {
        guard let writer, let url = outputURL, !finishing else { return }
        finishing = true; generation = UUID()
        let callback = finishCallback
        func completed(_ failure: Error?) {
            self.writer = nil; self.videoInput = nil; self.audioInput = nil; self.adaptor = nil
            self.firstPTS = nil; self.lastVideoPTS = nil; self.lastAudioPTS = nil; self.outputURL = nil
            self.startCallback = nil; self.finishCallback = nil; self.finishing = false
            if let failure { callback?(url, failure) } else { callback?(url, nil) }
        }
        guard error == nil, writer.status == .writing, videoFrames > 0, audioFrames > 0 else {
            if writer.status == .writing || writer.status == .unknown { writer.cancelWriting() }
            completed(error ?? writer.error ?? AppError.invalidResponse); return
        }
        videoInput?.markAsFinished(); audioInput?.markAsFinished()
        writer.finishWriting {
            self.queue.async {
                completed(writer.status == .completed ? nil : (writer.error ?? AppError.invalidResponse))
            }
        }
    }

    private func fill(_ image: CIImage, rect: CGRect) -> CIImage {
        let extent = image.extent
        let factor = max(rect.width / extent.width, rect.height / extent.height)
        let normalized = image.transformed(by: CGAffineTransform(translationX: -extent.minX, y: -extent.minY))
            .transformed(by: CGAffineTransform(scaleX: factor, y: factor))
        return normalized.transformed(by: CGAffineTransform(translationX: rect.midX - extent.width * factor / 2, y: rect.midY - extent.height * factor / 2)).cropped(to: rect)
    }
    func dataOutputSynchronizer(_ synchronizer: AVCaptureDataOutputSynchronizer, didOutput data: AVCaptureSynchronizedDataCollection) {
        guard let front = data.synchronizedData(for: frontOutput) as? AVCaptureSynchronizedSampleBufferData, !front.sampleBufferWasDropped,
              let back = data.synchronizedData(for: backOutput) as? AVCaptureSynchronizedSampleBufferData, !back.sampleBufferWasDropped,
              let f = CMSampleBufferGetImageBuffer(front.sampleBuffer), let b = CMSampleBufferGetImageBuffer(back.sampleBuffer) else { return }
        lastPairHost = CACurrentMediaTime()
        let pts = CMSampleBufferGetPresentationTimeStamp(mainFront ? front.sampleBuffer : back.sampleBuffer)
        guard pts.isValid, pts.seconds.isFinite,
              let layout = NativeDualLayout.rect(width: Double(NativeDualLayout.width), height: Double(NativeDualLayout.height)) else { return }
        let bounds = CGRect(x: 0, y: 0, width: CGFloat(NativeDualLayout.width), height: CGFloat(NativeDualLayout.height))
        let pip = CGRect(x: CGFloat(layout.x), y: CGFloat(layout.y), width: CGFloat(layout.width), height: CGFloat(layout.height))
        let main = CIImage(cvPixelBuffer: mainFront ? f : b)
        let second = CIImage(cvPixelBuffer: mainFront ? b : f)
        let background = fill(main, rect: bounds)
        let border = CIImage(color: CIColor(red: 1, green: 1, blue: 1, alpha: 0.7)).cropped(to: pip.insetBy(dx: -1, dy: -1))
        let composed = fill(second, rect: pip).composited(over: border.composited(over: background)).cropped(to: bounds)
        if let preview, !previewPending, CACurrentMediaTime() - lastPreviewHost >= 0.125,
           let cg = renderer.createCGImage(composed, from: bounds) {
            lastPreviewHost = CACurrentMediaTime(); previewPending = true
            DispatchQueue.main.async {
                preview(UIImage(cgImage: cg))
                self.queue.async { self.previewPending = false }
            }
        }
        guard let writer, let videoInput, let adaptor, !finishing else { return }
        let first = firstPTS == nil
        if first {
            guard writer.startWriting() else { finish(error: writer.error ?? AppError.invalidResponse); return }
            writer.startSession(atSourceTime: pts); firstPTS = pts
        }
        guard let origin = firstPTS else { return }
        if CMTimeCompare(pts, origin) < 0 || lastVideoPTS.map({ CMTimeCompare(pts, $0) <= 0 }) == true { return }
        if (pts - origin).seconds >= maximumDuration { finish(error: nil); return }
        guard videoInput.isReadyForMoreMediaData else {
            if first { finish(error: AppError.invalidResponse) }; return
        }
        guard let pool = adaptor.pixelBufferPool else { finish(error: AppError.invalidResponse); return }
        var pixel: CVPixelBuffer?
        guard CVPixelBufferPoolCreatePixelBuffer(kCFAllocatorDefault, pool, &pixel) == kCVReturnSuccess, let pixel else { finish(error: AppError.invalidResponse); return }
        renderer.render(composed, to: pixel, bounds: bounds, colorSpace: colorSpace)
        guard adaptor.append(pixel, withPresentationTime: pts) else { finish(error: writer.error ?? AppError.invalidResponse); return }
        lastVideoPTS = pts; videoFrames += 1
        if first { startCallback?(lastPairHost); startCallback = nil }
        if videoFrames % 48 == 0, let url = outputURL,
           let size = (try? FileManager.default.attributesOfItem(atPath: url.path)[.size]) as? NSNumber, size.int64Value > 380 * 1024 * 1024 {
            finish(error: nil)
        }
    }
    func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
        guard output === audioOutput, let writer, let audioInput, let firstPTS, !finishing else { return }
        let pts = CMSampleBufferGetPresentationTimeStamp(sampleBuffer)
        guard pts.isValid, CMTimeCompare(pts, firstPTS) >= 0, lastAudioPTS.map({ CMTimeCompare(pts, $0) > 0 }) != false else { return }
        guard audioInput.isReadyForMoreMediaData, audioInput.append(sampleBuffer) else { finish(error: writer.error ?? AppError.invalidResponse); return }
        lastAudioPTS = pts; audioFrames += 1
    }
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
    @Published private(set) var musicFile: URL?
    @Published private(set) var voiceFile: URL?
    @Published private(set) var countdown: Int?
    @Published private(set) var front = true
    @Published private(set) var dual = false
    @Published private(set) var dualPreview: UIImage?
    @Published private(set) var dualUnavailable = false
    private var dualCapture: NativeDualCapture?
    var dualAvailable: Bool { !dualUnavailable && NativeDualCapture.supported }
    @Published private(set) var starting = false
    @Published private(set) var takeStarted: Date?
    @Published var musicLevel = 0.7
    @Published var micLevel = 1.0
    @Published private(set) var sync = NativeRecordingSync.defaults(for: .standard)
    @Published private(set) var route = NativeRecordingRoute(kind: .standard, outputSeconds: nil, inputSeconds: nil, bufferSeconds: nil, sampleRate: nil)
    @Published private(set) var outputName = "Не определён"
    @Published private(set) var routeWarning: String?
    @Published private(set) var effects = NativeVoiceEffects.karaoke
    @Published private(set) var smart = NativeSmartAudio()
    @Published private(set) var reduceBleed = false
    @Published var overlay = true
    @Published private(set) var calibrating = false
    @Published private(set) var acousticReading: NativeAcousticProbe.Reading?
    @Published private(set) var calibrationMessage: String?
    private var takeAcoustic: Double?
    private var calibrationTask: Task<Void, Never>?
    private var headphones = true
    var correction: NativeRecordingSync.Resolution { sync.resolve(takeRoute ?? route, acoustic: takeRoute == nil ? acousticReading?.milliseconds : takeAcoustic) }
    var canCalibrate: Bool { ready && !busy && !dual && !headphones && !recording && !starting && raw == nil && countdown == nil && sync.mode == .auto }
    private var takeRoute: NativeRecordingRoute?
    private var takeTransport: NativeTakeTransport?
    private var routeSignature = ""
    private var routeObserver: NSObjectProtocol?
    private weak var player: Player?
    private var folder: URL?
    private var configured = false
    private var active = true
    private var playbackOffset = 0.0
    private var sourceStart = 0.0
    private var countdownTask: Task<Void, Never>?
    private var cancelStart = false
    private var stopping = false
    private var videoInput: AVCaptureDeviceInput?
    private var ownsPlayer = false
    private var audioSettings: TakeSettings?
    private struct TakeSettings {
        let music: Double; let voice: Double; let compensation: Double; let overlay: Bool; let effects: NativeVoiceEffects; let smart: NativeSmartAudio; let reduceBleed: Bool
    }
    private struct ExportedTake {
        let video: URL; let music: URL?; let voice: URL?
    }
    private struct AudioSegment {
        let track: AVAssetTrack; let range: CMTimeRange; let at: CMTime; let gain: Float
    }
    private var savedLevels: (Float, Float) = (1, 0)
    private var interruption: NSObjectProtocol?
    init(player: Player) { self.player = player; super.init() }
    func prepare(headphones: Bool) async {
        guard active, !configured else { return }
        defer { busy = false }
        guard await AVCaptureDevice.requestAccess(for: .video), await AVCaptureDevice.requestAccess(for: .audio), active else { status = AppError.permission.localizedDescription; return }
        do {
            guard UIApplication.shared.applicationState != .background, let player else { throw AppError.invalidResponse }
            try player.beginRecording(); ownsPlayer = true
            self.headphones = headphones
            sourceStart = player.position; musicLevel = NativeRecordingTimeline.musicLevel(headphones: headphones)
            effects = NativeVoiceEffects.preset(headphones: headphones, previous: NativeVoiceEffects.decode(UserDefaults.standard.data(forKey: "anyminus.native.recording.effects")))
            smart = NativeSmartAudio.decode(UserDefaults.standard.data(forKey: "anyminus.native.recording.smart"))
            reduceBleed = UserDefaults.standard.bool(forKey: "anyminus.native.recording.reduceBleed")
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
            capture.addInput(videoInput); self.videoInput = videoInput; capture.addInput(audioInput); capture.addOutput(movie)
            movie.maxRecordedDuration = CMTime(seconds: 900, preferredTimescale: 600)
            movie.maxRecordedFileSize = 400 * 1024 * 1024
            // Preserve portrait output using the iOS 17 rotation API.
            configureConnection()
            capture.commitConfiguration(); configured = true
            let s = capture
            await withCheckedContinuation { (c: CheckedContinuation<Void, Never>) in queue.async { s.startRunning(); c.resume() } }
            guard active, UIApplication.shared.applicationState != .background else {
                await stopSession(); status = "Камера остановлена. Откройте запись заново."; return
            }
            ready = s.isRunning; status = ready ? "Камера готова" : "Камера не запустилась."
            refreshRoute(initial: true)
            routeObserver = NotificationCenter.default.addObserver(forName: AVAudioSession.routeChangeNotification, object: nil, queue: .main) { [weak self] _ in
                Task { @MainActor in self?.refreshRoute(initial: false) }
            }
            interruption = NotificationCenter.default.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: .main) { [weak self] note in
                if (note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt) == AVAudioSession.InterruptionType.began.rawValue { Task { @MainActor in self?.stop() } }
            }
        } catch { status = error.localizedDescription; if ownsPlayer { player?.endRecording(); ownsPlayer = false } }
    }
    private func syncKey(_ kind: NativeRecordingRoute.Kind) -> String { "anyminus.native.recording.sync." + kind.rawValue }
    func updateSync(mode: NativeRecordingSync.Mode? = nil, manualMs: Double? = nil) {
        guard !busy, !recording, !starting, countdown == nil else { return }
        if let mode { sync.mode = mode }
        if let manualMs { sync.manualMs = NativeRecordingSync.bounded(manualMs) }
        if let data = try? JSONEncoder().encode(sync) { UserDefaults.standard.set(data, forKey: syncKey((takeRoute ?? route).kind)) }
    }
    func updateEffects(boostDb: Int? = nil, echo: Int? = nil, reverb: Int? = nil) {
        guard !busy, !recording, !starting, countdown == nil else { return }
        effects = NativeVoiceEffects(boostDb: boostDb ?? effects.boostDb, echo: echo ?? effects.echo, reverb: reverb ?? effects.reverb)
        if let data = try? JSONEncoder().encode(effects) { UserDefaults.standard.set(data, forKey: "anyminus.native.recording.effects") }
    }
    func updateSmart(vocal: Bool? = nil, offsetDb: Int? = nil, mastering: Bool? = nil, target: Int? = nil) {
        guard !busy, !recording, !starting, countdown == nil else { return }
        smart = .init(vocal: vocal ?? smart.vocal, offsetDb: offsetDb ?? smart.offsetDb, mastering: mastering ?? smart.mastering, target: target ?? smart.target)
        if let data = try? JSONEncoder().encode(smart) { UserDefaults.standard.set(data, forKey: "anyminus.native.recording.smart") }
    }
    func updateBleed(_ value: Bool) {
        guard !busy, !recording, !starting, countdown == nil else { return }
        reduceBleed = value
        UserDefaults.standard.set(value, forKey: "anyminus.native.recording.reduceBleed")
    }
    private func currentRouteSignature() -> String {
        let current = AVAudioSession.sharedInstance().currentRoute
        return (current.inputs + current.outputs).map { $0.portType.rawValue + ":" + $0.uid }.joined(separator: "|")
    }
    private func refreshRoute(initial: Bool) {
        guard active, ready, raw == nil else { return }
        let audio = AVAudioSession.sharedInstance()
        let current = audio.currentRoute
        let signature = currentRouteSignature()
        let changed = !initial && (signature != routeSignature || route.sampleRate != audio.sampleRate)
        if changed && takeRoute == nil {
            acousticReading = nil; calibrationMessage = "Аудиомаршрут изменился. Нужна новая калибровка."
            calibrationTask?.cancel()
        }
        if changed && (recording || starting || countdown != nil) {
            routeWarning = "Аудиовыход изменился. Запись остановлена: прежняя компенсация может быть неточной."
            if starting { cancelStart = true }
            stop()
        }
        // Never replace the frozen route, output name or sync profile after a take starts,
        // including the route notifications raised by capture teardown.
        guard takeRoute == nil else { return }
        let kind: NativeRecordingRoute.Kind = current.outputs.contains { $0.portType == .carAudio } ? .carAudio : .standard
        if initial || route.kind != kind { sync = NativeRecordingSync.decode(UserDefaults.standard.data(forKey: syncKey(kind)), kind: kind) }
        route = NativeRecordingRoute(kind: kind, outputSeconds: current.outputs.isEmpty ? nil : audio.outputLatency,
                                     inputSeconds: current.inputs.isEmpty ? nil : audio.inputLatency, bufferSeconds: audio.ioBufferDuration, sampleRate: audio.sampleRate)
        outputName = current.outputs.map(\.portName).joined(separator: ", ")
        if outputName.isEmpty { outputName = "Не определён" }
        routeSignature = signature
    }
    func calibrate() {
        guard canCalibrate, active, UIApplication.shared.applicationState == .active else { return }
        acousticReading = nil; calibrating = true; busy = true
        calibrationMessage = "Измерение…"; status = "Smart Latency…"
        let signature = currentRouteSignature(), sampleRate = AVAudioSession.sharedInstance().sampleRate
        let extended = route.kind == .carAudio
        calibrationTask = Task { [weak self] in
            guard let self else { return }
            await self.stopSession()
            var reading: NativeAcousticProbe.Reading?
            if self.active, !Task.isCancelled, UIApplication.shared.applicationState == .active,
               self.currentRouteSignature() == signature {
                reading = try? await self.measureProbe(extended: extended, signature: signature)
            }
            let cancelled = Task.isCancelled
            if self.active, UIApplication.shared.applicationState == .active {
                let session = self.capture
                await withCheckedContinuation { (c: CheckedContinuation<Void, Never>) in self.queue.async { session.startRunning(); c.resume() } }
                if UIApplication.shared.applicationState == .active && self.active {
                    self.ready = session.isRunning
                    self.refreshRoute(initial: false)
                } else { await self.stopSession(); self.ready = false }
            } else { self.ready = false }
            let current = AVAudioSession.sharedInstance()
            if !cancelled, !Task.isCancelled, self.ready, self.currentRouteSignature() == signature,
               current.sampleRate == sampleRate, self.active, UIApplication.shared.applicationState == .active {
                self.acousticReading = reading
            }
            if let reading = self.acousticReading { self.calibrationMessage = "Акустический тест: \(Int(reading.milliseconds.rounded())) мс" }
            else { self.calibrationMessage = "Сигнал не подтверждён. Используется обычная компенсация." }
            self.status = self.ready ? "Камера готова" : "Камера остановлена. Откройте запись заново."
            if !self.ready { try? current.setActive(false, options: .notifyOthersOnDeactivation) }
            self.calibrationTask = nil; self.calibrating = false; self.busy = false
        }
    }
    func cancelCalibration() { calibrationTask?.cancel() }
    private func measureProbe(extended: Bool, signature: String) async throws -> NativeAcousticProbe.Reading? {
        let plan = NativeAcousticProbe(extended: extended)
        let engine = AVAudioEngine(), node = AVAudioPlayerNode(), input = engine.inputNode
        let format = input.outputFormat(forBus: 0)
        let outputRate = engine.outputNode.inputFormat(forBus: 0).sampleRate
        guard (8_000...192_000).contains(format.sampleRate), format.channelCount > 0,
              (8_000...192_000).contains(outputRate),
              let playbackFormat = AVAudioFormat(standardFormatWithSampleRate: outputRate, channels: 1) else { throw AppError.incompatibleAudio }
        let frames = AVAudioFrameCount(ceil(Double(plan.count) / Double(NativeAcousticProbe.rate) * outputRate))
        guard let probe = AVAudioPCMBuffer(pcmFormat: playbackFormat, frameCapacity: frames), let plane = probe.floatChannelData?[0] else { throw AppError.incompatibleAudio }
        probe.frameLength = frames
        for i in 0..<Int(frames) { plane[i] = plan.signal(at: Double(i) / outputRate) }
        let captured = NativeProbeCapture(count: plan.count)
        engine.attach(node); engine.connect(node, to: engine.mainMixerNode, format: playbackFormat)
        input.installTap(onBus: 0, bufferSize: 1024, format: nil) { buffer, time in captured.push(buffer, time: time) }
        defer { node.stop(); engine.stop(); input.removeTap(onBus: 0) }
        try engine.start()
        let host = mach_absolute_time() + AVAudioTime.hostTime(forSeconds: 2.3)
        captured.arm(host: host)
        // Schedule before play; the async overload waits for the scheduled buffer.
        node.scheduleBuffer(probe, at: nil, options: [], completionHandler: nil)
        node.play(at: AVAudioTime(hostTime: host))
        let deadline = AVAudioTime.seconds(forHostTime: host) + Double(plan.count) / Double(NativeAcousticProbe.rate) + 0.4
        while AVAudioTime.seconds(forHostTime: mach_absolute_time()) < deadline {
            try Task.checkCancellation()
            guard active, UIApplication.shared.applicationState == .active, currentRouteSignature() == signature, engine.isRunning else { throw AppError.invalidResponse }
            try await Task.sleep(nanoseconds: 50_000_000)
        }
        node.stop(); engine.stop()
        guard let samples = captured.samples() else { return nil }
        return await Task.detached(priority: .utility) { plan.analyze(samples) }.value
    }
    private func snapshotSettings() -> TakeSettings {
        TakeSettings(music: min(1, max(0, musicLevel)), voice: min(1, max(0, micLevel)), compensation: correction.milliseconds, overlay: overlay, effects: effects, smart: smart, reduceBleed: reduceBleed)
    }
    private func configureConnection() {
        guard let connection = movie.connection(with: .video) else { return }
        if connection.isVideoRotationAngleSupported(90) { connection.videoRotationAngle = 90 }
        if connection.isVideoMirroringSupported { connection.automaticallyAdjustsVideoMirroring = false; connection.isVideoMirrored = front }
    }
    func flipCamera() {
        guard active, ready, !busy, !recording, countdown == nil, !starting, raw == nil else { return }
        if dual, let dualCapture { front.toggle(); dualCapture.swap(front: front); return }
        guard
              let old = videoInput, let camera = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: front ? .back : .front) else { return }
        do {
            let next = try AVCaptureDeviceInput(device: camera)
            capture.beginConfiguration(); capture.removeInput(old)
            if capture.canAddInput(next) { capture.addInput(next); videoInput = next; front.toggle(); configureConnection(); status = "Камера готова" }
            else if capture.canAddInput(old) { capture.addInput(old); configureConnection(); status = "Не удалось сменить камеру" }
            else { ready = false; status = "Камера недоступна" }
            capture.commitConfiguration()
        } catch { status = error.localizedDescription }
    }
    func toggleDual() async {
        guard active, ready, !busy, !recording, !starting, countdown == nil, raw == nil, dual || dualAvailable else { return }
        busy = true; ready = false; acousticReading = nil
        calibrationMessage = "Режим камеры изменён. Проверьте синхронизацию."
        defer { busy = false }
        status = "Переключение камер…"
        if dual {
            await dualCapture?.stopPreview()
            dualCapture = nil; dual = false; dualPreview = nil
        } else {
            await stopSession()
            guard active, UIApplication.shared.applicationState == .active else { return }
            let candidate = NativeDualCapture()
            dualCapture = candidate
            let started = await candidate.startPreview(front: front) { [weak self] image in
                Task { @MainActor in
                    guard let self, self.dualCapture === candidate, self.active else { return }
                    self.dualPreview = image
                }
            }
            if started, active, UIApplication.shared.applicationState == .active {
                dual = true; ready = true; refreshRoute(initial: false)
                status = "Две камеры готовы"; return
            }
            await candidate.stopPreview(); dualCapture = nil; dualUnavailable = true; dualPreview = nil
        }
        guard active, UIApplication.shared.applicationState == .active else { return }
        // Restore the original single-camera session on any unsupported configuration.
        if let old = videoInput, old.device.position != (front ? .front : .back) {
            front = old.device.position == .front
        }
        let s = capture
        await withCheckedContinuation { (c: CheckedContinuation<Void, Never>) in queue.async { s.startRunning(); c.resume() } }
        if active, UIApplication.shared.applicationState == .active {
            ready = s.isRunning; refreshRoute(initial: false)
            status = ready ? (dualUnavailable ? "Две камеры недоступны. Обычная камера готова." : "Камера готова") : "Камера не запустилась."
        } else { await stopSession() }
    }
    func seek(_ value: Double) {
        guard ready, !busy, !recording, countdown == nil, !starting, raw == nil, let player else { return }
        player.positionForRecording(value); sourceStart = player.position
    }
    func start() {
        guard active, ready, !busy, !recording, !starting, countdown == nil, raw == nil, let player, player.bundle != nil else { return }
        guard UIApplication.shared.applicationState == .active else { return }
        countdown = NativeRecordingTimeline.countdownSeconds
        status = "Приготовьтесь"
        countdownTask = Task { [weak self] in
            guard let self else { return }
            for n in stride(from: NativeRecordingTimeline.countdownSeconds, through: 1, by: -1) {
                guard self.active, !Task.isCancelled, UIApplication.shared.applicationState == .active else { self.cancelCountdown(); return }
                self.countdown = n
                do { try await Task.sleep(nanoseconds: 1_000_000_000) } catch { return }
            }
            self.countdown = nil; self.countdownTask = nil
            guard self.active, UIApplication.shared.applicationState == .active else { self.status = "Запись отменена"; return }
            self.startTake()
        }
    }
    private func cancelCountdown() {
        countdownTask?.cancel(); countdownTask = nil; countdown = nil; status = "Камера готова"
    }
    private func startTake() {
        guard ready, !busy, !recording, !starting, let player else { return }
        do {
            guard currentRouteSignature() == routeSignature else {
                refreshRoute(initial: false)
                status = "Аудиовыход изменился. Запустите отсчёт заново."; return
            }
            refreshRoute(initial: false)
            guard countdown == nil, active, ready else { throw AppError.invalidResponse }
            if let folder { try? FileManager.default.removeItem(at: folder) }
            let dir = try makeTempFolder(); folder = dir; raw = nil; result = nil; musicFile = nil; voiceFile = nil
            player.positionForRecording(sourceStart); sourceStart = player.position
            savedLevels = (Float(player.effectiveMusic / 100), Float(player.effectiveVocals / 100))
            guard let transport = NativeTakeTransport(pitch: player.pitch, rate: player.speed) else { throw AppError.unsupportedRecording }
            takeTransport = transport
            takeAcoustic = acousticReading?.milliseconds
            takeRoute = route; routeWarning = nil
            audioSettings = snapshotSettings()
            playbackOffset = 0; busy = true; starting = true; cancelStart = false; stopping = false
            let maxDuration = min(900, max(1, transport.wallDuration(sourceDuration: player.duration, start: sourceStart) + 2))
            status = "Запуск записи…"
            let output = dir.appendingPathComponent("recording.mov")
            if dual, let dualCapture {
                dualCapture.begin(url: output, maxDuration: maxDuration, onStarted: { [weak self] host in
                    Task { @MainActor in
                        guard let self, self.folder == dir, self.active, self.starting, !self.stopping else { return }
                        guard !self.cancelStart, UIApplication.shared.applicationState == .active,
                              self.currentRouteSignature() == self.routeSignature else { self.stop(); return }
                        self.startPlaybackForTake(elapsed: max(0, CACurrentMediaTime() - host))
                    }
                }, onFinished: { [weak self] url, error in
                    Task { @MainActor in await self?.completeTake(url, error: error) }
                })
            } else {
                movie.maxRecordedDuration = CMTime(seconds: maxDuration, preferredTimescale: 600)
                movie.startRecording(to: output, recordingDelegate: self)
            }
        } catch { status = error.localizedDescription; starting = false; busy = false }
    }
    func stop() {
        if calibrating { cancelCalibration(); return }
        if countdown != nil { cancelCountdown(); return }
        if starting { cancelStart = true }
        if dual, let dualCapture, (starting || recording), !stopping {
            stopping = true; busy = true; player?.pause(); dualCapture.end(); status = "Сохранение…"; return
        }
        if movie.isRecording && !stopping { stopping = true; busy = true; player?.pause(); movie.stopRecording(); status = "Сохранение…" }
    }
    func suspendPreview() async {
        stop()
        guard ready, !recording, !starting, !busy else { return }
        ready = false; busy = true
        await stopSession()
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
        busy = false; status = "Камера остановлена. Откройте запись заново."
    }
    nonisolated func fileOutput(_ output: AVCaptureFileOutput, didStartRecordingTo fileURL: URL, from connections: [AVCaptureConnection]) {
        Task { @MainActor in
            guard self.active, !self.cancelStart, UIApplication.shared.applicationState == .active,
                  self.currentRouteSignature() == self.routeSignature else { self.cancelStart = true; self.stop(); return }
            self.startPlaybackForTake(elapsed: self.movie.recordedDuration.seconds)
        }
    }
    private func startPlaybackForTake(elapsed: Double) {
        playbackOffset = max(0, elapsed.isFinite ? elapsed : 0) + NativeRecordingTimeline.scheduledLeadSeconds
        starting = false; recording = true; busy = false; takeStarted = Date(); status = "Идёт запись"; player?.play()
        if player?.playing != true { stop() }
    }
    nonisolated func fileOutput(_ output: AVCaptureFileOutput, didFinishRecordingTo outputFileURL: URL, from connections: [AVCaptureConnection], error: Error?) {
        Task { @MainActor in await self.completeTake(outputFileURL, error: error) }
    }
    private func completeTake(_ outputFileURL: URL, error: Error?) async {
        guard active, folder?.standardizedFileURL.path == outputFileURL.deletingLastPathComponent().standardizedFileURL.path else { return }
        player?.pause(); recording = false; starting = false; stopping = false; takeStarted = nil; busy = true
        await stopSession(); ready = false; dualPreview = nil
        let audio = AVAudioSession.sharedInstance()
        try? audio.setActive(false, options: .notifyOthersOnDeactivation)
        try? audio.setCategory(.playback, mode: .default)
        defer { busy = false }
        let ns = error as NSError?
        guard !cancelStart else { status = "Запись отменена"; return }
        guard error == nil || (!dual && ns?.userInfo[AVErrorRecordingSuccessfullyFinishedKey] as? Bool == true) else {
            status = error?.localizedDescription ?? "Ошибка записи"; return
        }
        raw = outputFileURL; status = "Создание MP4…"
        await finishExport(outputFileURL)
    }
    func reexport() async {
        guard active, let raw, !busy, !recording, !starting, takeRoute != nil else { return }
        busy = true; audioSettings = snapshotSettings()
        defer { busy = false }
        await finishExport(raw)
    }
    private func finishExport(_ input: URL) async {
        status = "Создание MP4…"
        do {
            let next = try await export(input)
            let previousFolder = result?.deletingLastPathComponent()
            if result != nil, (musicFile != nil && next.music == nil) || (voiceFile != nil && next.voice == nil) {
                try? FileManager.default.removeItem(at: next.video.deletingLastPathComponent())
                status = "Предыдущий экспорт сохранён: не удалось создать все ранее доступные дорожки."
                return
            }
            result = next.video; musicFile = next.music; voiceFile = next.voice
            if let previousFolder, previousFolder != next.video.deletingLastPathComponent(), previousFolder.deletingLastPathComponent() == folder {
                try? FileManager.default.removeItem(at: previousFolder)
            }
            status = musicFile != nil && voiceFile != nil ? "Видео и дорожки готовы. Проверьте синхронизацию." : "Видео готово; не все отдельные дорожки удалось экспортировать."
        } catch { status = (result == nil ? "Исходник сохранён. Экспорт: " : "Предыдущий экспорт сохранён. Повторный экспорт: ") + error.localizedDescription }
    }
    private func export(_ input: URL) async throws -> ExportedTake {
        guard let player, let media = player.bundle, let folder, let settings = audioSettings, let transport = takeTransport else { throw AppError.invalidResponse }
        let exportFolder = folder.appendingPathComponent("export-" + UUID().uuidString, isDirectory: true)
        try FileManager.default.createDirectory(at: exportFolder, withIntermediateDirectories: false)
        var committed = false
        defer { if !committed { try? FileManager.default.removeItem(at: exportFolder) } }
        let dryFile = exportFolder.appendingPathComponent("dry.m4a")
        let processedFile = exportFolder.appendingPathComponent("processed.caf")
        let backingFile = exportFolder.appendingPathComponent("backing-analysis.m4a")
        let mixFile = exportFolder.appendingPathComponent("master-analysis.m4a")
        let masterFile = exportFolder.appendingPathComponent("master.caf")
        defer { for url in [dryFile, processedFile, backingFile, mixFile, masterFile] { try? FileManager.default.removeItem(at: url) } }
        let source = AVURLAsset(url: input), composition = AVMutableComposition()
        let duration = try await source.load(.duration)
        guard duration.seconds.isFinite, duration.seconds > 0, let video = try await source.loadTracks(withMediaType: .video).first,
              let destVideo = composition.addMutableTrack(withMediaType: .video, preferredTrackID: kCMPersistentTrackID_Invalid) else { throw AppError.invalidResponse }
        let videoRange = try await video.load(.timeRange)
        guard videoRange.duration.seconds.isFinite, videoRange.duration.seconds > 0 else { throw AppError.invalidResponse }
        try destVideo.insertTimeRange(videoRange, of: video, at: .zero)
        let transform = try await video.load(.preferredTransform)
        destVideo.preferredTransform = transform
        var params: [AVAudioMixInputParameters] = []
        var musicBus: [AudioSegment] = [], voiceBus: [AudioSegment] = []
        var transformedAssets: [AVURLAsset] = [], transformedFiles: [URL] = []
        defer { withExtendedLifetime(transformedAssets) {}; for url in transformedFiles { try? FileManager.default.removeItem(at: url) } }
        let denom = max(1, settings.voice + settings.music * Double(savedLevels.0 + savedLevels.1))
        func insert(_ segment: AudioSegment) throws {
            guard let dest = composition.addMutableTrack(withMediaType: .audio, preferredTrackID: kCMPersistentTrackID_Invalid) else { throw AppError.invalidResponse }
            try dest.insertTimeRange(segment.range, of: segment.track, at: segment.at)
            let p = AVMutableAudioMixInputParameters(track: dest); p.setVolume(segment.gain, at: .zero); params.append(p)
        }
        guard let mic = try await source.loadTracks(withMediaType: .audio).first else { throw AppError.invalidResponse }
        let micRange = try await mic.load(.timeRange)
        let micStart = CMTimeMaximum(micRange.start, videoRange.start)
        let micEnd = CMTimeMinimum(micRange.end, videoRange.end)
        guard (micEnd - micStart).seconds > 0 else { throw AppError.invalidResponse }
        let drySegment = AudioSegment(track: mic, range: CMTimeRange(start: micStart, duration: micEnd - micStart), at: micStart - videoRange.start, gain: 1)
        let shift = playbackOffset + settings.compensation / 1000
        // The raw camera includes the microphone. These are separate reconstruction
        // buses, not isolated microphone DSP or acoustic latency measurements.
        for (url, level) in [(Optional(media.music), savedLevels.0), (media.vocals, savedLevels.1)] {
            guard let url else { continue }
            let asset = AVURLAsset(url: url)
            guard let stem = try await asset.loadTracks(withMediaType: .audio).first else { throw AppError.invalidResponse }
            let range = try await stem.load(.timeRange)
            guard let part = transport.part(sourceDuration: range.duration.seconds, videoDuration: videoRange.duration.seconds, start: sourceStart, delay: shift) else { continue }
            let gain = level * Float(settings.music / denom)
            let at = CMTime(seconds: part.destinationOffset, preferredTimescale: 60000)
            if transport.modified {
                status = "Обработка тональности и скорости…"
                let target = exportFolder.appendingPathComponent("transport-\(transformedFiles.count).caf")
                transformedFiles.append(target)
                let offset = part.sourceOffset, length = part.duration
                try await Task.detached(priority: .utility) {
                    try Self.renderTransport(input: url, output: target, start: offset, duration: length, transport: transport)
                }.value
                let processed = AVURLAsset(url: target); transformedAssets.append(processed)
                guard let track = try await processed.loadTracks(withMediaType: .audio).first else { throw AppError.incompatibleAudio }
                let actual = try await track.load(.timeRange)
                guard actual.duration.seconds.isFinite, abs(actual.duration.seconds - part.duration) <= 0.02 else { throw AppError.incompatibleAudio }
                musicBus.append(.init(track: track, range: CMTimeRange(start: actual.start, duration: CMTimeMinimum(actual.duration, CMTime(seconds: part.duration, preferredTimescale: 60000))), at: at, gain: gain))
            } else {
                musicBus.append(.init(track: stem, range: CMTimeRange(start: range.start + CMTime(seconds: part.sourceOffset, preferredTimescale: 60000), duration: CMTime(seconds: part.duration, preferredTimescale: 60000)), at: at, gain: gain))
            }
        }
        var analysisBacking: URL?
        if (settings.smart.vocal || settings.reduceBleed) && settings.voice > 0 && musicBus.contains(where: { $0.gain > 0 }) {
            analysisBacking = try await exportBus(musicBus, duration: videoRange.duration, to: backingFile)
        }
        let micSegment: AudioSegment
        // The extra render works only on the captured microphone, never the source stems.
        // Both video and exported voice use the same processed segment and mix gain.
        var processedAsset: AVURLAsset?
        if (settings.effects.enabled || settings.smart.vocal || settings.reduceBleed) && settings.voice > 0 {
            status = "Обработка голоса…"
            _ = try await exportBus([drySegment], duration: videoRange.duration, to: dryFile)
            let requestedEffects = settings.effects, requestedSmart = settings.smart, expected = videoRange.duration.seconds, backing = analysisBacking, bleed = settings.reduceBleed
            try await Task.detached(priority: .utility) {
                try Self.processVoice(input: dryFile, output: processedFile, effects: requestedEffects, smart: requestedSmart, backing: backing, reduceBleed: bleed, expectedDuration: expected)
            }.value
            let asset = AVURLAsset(url: processedFile); processedAsset = asset
            guard let track = try await asset.loadTracks(withMediaType: .audio).first else { throw AppError.invalidResponse }
            let range = try await track.load(.timeRange)
            guard range.duration.seconds.isFinite, abs(range.duration.seconds - expected) <= 0.08 else { throw AppError.incompatibleAudio }
            micSegment = AudioSegment(track: track, range: CMTimeRange(start: range.start, duration: CMTimeMinimum(range.duration, videoRange.duration)), at: .zero, gain: Float(settings.voice / denom))
        } else {
            micSegment = AudioSegment(track: drySegment.track, range: drySegment.range, at: drySegment.at, gain: Float(settings.voice / denom))
        }
        defer { withExtendedLifetime(processedAsset) {} }
        voiceBus.append(micSegment)
        var masteredAsset: AVURLAsset?
        if settings.smart.mastering {
            status = "Smart Mastering…"
            _ = try await exportBus(musicBus + voiceBus, duration: videoRange.duration, to: mixFile)
            let expected = videoRange.duration.seconds, target = settings.smart.target
            try await Task.detached(priority: .utility) {
                try Self.masterAudio(input: mixFile, output: masterFile, expectedDuration: expected, target: target)
            }.value
            let asset = AVURLAsset(url: masterFile); masteredAsset = asset
            guard let track = try await asset.loadTracks(withMediaType: .audio).first else { throw AppError.invalidResponse }
            let range = try await track.load(.timeRange)
            guard range.duration.seconds.isFinite, abs(range.duration.seconds - expected) <= 0.08 else { throw AppError.incompatibleAudio }
            try insert(AudioSegment(track: track, range: CMTimeRange(start: range.start, duration: CMTimeMinimum(range.duration, videoRange.duration)), at: .zero, gain: 1))
        } else {
            for segment in musicBus + voiceBus { try insert(segment) }
        }
        defer { withExtendedLifetime(masteredAsset) {} }
        let mix = AVMutableAudioMix(); mix.inputParameters = params
        guard let exporter = AVAssetExportSession(asset: composition, presetName: AVAssetExportPresetHighestQuality) else { throw AppError.invalidResponse }
        let output = exportFolder.appendingPathComponent("AnyMinus.mp4")
        exporter.outputURL = output; exporter.outputFileType = .mp4; exporter.audioMix = mix
        exporter.timeRange = CMTimeRange(start: .zero, duration: videoRange.duration)
        do {
            let size = try await video.load(.naturalSize)
            let bounds = CGRect(origin: .zero, size: size).applying(transform).standardized
            guard let pixels = NativeRecordingTimeline.portraitSize(width: Double(bounds.width), height: Double(bounds.height)) else { throw AppError.invalidResponse }
            let renderSize = CGSize(width: CGFloat(pixels.width), height: CGFloat(pixels.height))
            let scale = max(renderSize.width / bounds.width, renderSize.height / bounds.height)
            let adjusted = transform.concatenating(CGAffineTransform(translationX: -bounds.minX, y: -bounds.minY))
                .concatenating(CGAffineTransform(scaleX: scale, y: scale))
                .concatenating(CGAffineTransform(translationX: (renderSize.width - bounds.width * scale) / 2, y: (renderSize.height - bounds.height * scale) / 2))
            destVideo.preferredTransform = .identity
            let layerInstruction = AVMutableVideoCompositionLayerInstruction(assetTrack: destVideo); layerInstruction.setTransform(adjusted, at: .zero)
            let instruction = AVMutableVideoCompositionInstruction(); instruction.timeRange = CMTimeRange(start: .zero, duration: videoRange.duration); instruction.layerInstructions = [layerInstruction]
            let videoComposition = AVMutableVideoComposition(); videoComposition.renderSize = renderSize; videoComposition.frameDuration = CMTime(value: 1, timescale: 30); videoComposition.instructions = [instruction]
            let parent = CALayer(); parent.frame = CGRect(origin: .zero, size: renderSize)
            let videoLayer = CALayer(); videoLayer.frame = parent.bounds; parent.addSublayer(videoLayer)
            func textLayer(_ value: String, frame: CGRect, fontSize: CGFloat, color: UIColor = .white, align: CATextLayerAlignmentMode = .center, wrapped: Bool = false) -> CATextLayer {
                let layer = CATextLayer(); layer.frame = frame; layer.string = value; layer.fontSize = fontSize
                layer.foregroundColor = color.cgColor; layer.alignmentMode = align; layer.isWrapped = wrapped
                layer.truncationMode = .end; layer.contentsScale = 1; layer.font = "HelveticaNeue-Medium" as CFString
                return layer
            }
            let w = renderSize.width, h = renderSize.height, margin = w * 0.045
            let headerShade = CAGradientLayer(); headerShade.frame = CGRect(x: 0, y: h * 0.73, width: w, height: h * 0.27)
            headerShade.colors = [UIColor.clear.cgColor, UIColor.black.withAlphaComponent(0.82).cgColor]; headerShade.locations = [0, 0.72]; parent.addSublayer(headerShade)
            if let icon = UIImage(named: "BrandMark")?.cgImage {
                let logo = CALayer(); logo.frame = CGRect(x: margin, y: h - margin - w * 0.07, width: w * 0.07, height: w * 0.07); logo.contents = icon; logo.cornerRadius = w * 0.013; logo.masksToBounds = true; parent.addSublayer(logo)
            }
            let titleSize = w * 0.0624, artistSize = w * 0.0444
            let titleTop = h * 0.085
            parent.addSublayer(textLayer(player.track?.title ?? "Караоке", frame: CGRect(x: margin, y: h - titleTop - titleSize * 1.3, width: w - margin * 2, height: titleSize * 1.3), fontSize: titleSize, align: .left))
            parent.addSublayer(textLayer(player.track?.artist ?? "", frame: CGRect(x: margin, y: h - titleTop - titleSize * 1.3 - artistSize * 1.45, width: w - margin * 2, height: artistSize * 1.3), fontSize: artistSize, color: UIColor(red: 0.87, green: 0.85, blue: 0.91, alpha: 1), align: .left))
            let lowerShade = CAGradientLayer(); lowerShade.frame = CGRect(x: 0, y: 0, width: w, height: h * (settings.overlay && !media.lyrics.isEmpty ? 0.39 : 0.08))
            lowerShade.colors = [UIColor.black.withAlphaComponent(0.8).cgColor, UIColor.clear.cgColor]; parent.addSublayer(lowerShade)
            parent.addSublayer(textLayer("AnyMinus", frame: CGRect(x: margin, y: margin, width: w - margin * 2, height: w * 0.045), fontSize: w * 0.028, color: UIColor.white.withAlphaComponent(0.78), align: .right))
            let valid = settings.overlay ? media.lyrics : []
            let clipDuration = videoRange.duration.seconds
            let activeFrame = CGRect(x: margin, y: h * 0.23, width: w - margin * 2, height: w * 0.17)
            let nextFrame = CGRect(x: margin, y: h * 0.14, width: w - margin * 2, height: w * 0.13)
            let accent = UIColor(red: 0.886, green: 0.792, blue: 1, alpha: 1)
            func visible(_ layer: CALayer, from: Double, to: Double) {
                guard from.isFinite, to.isFinite, to > from else { return }
                layer.opacity = 0
                let fade = CABasicAnimation(keyPath: "opacity"); fade.fromValue = 1; fade.toValue = 1
                fade.beginTime = AVCoreAnimationBeginTimeAtZero + from; fade.duration = to - from; fade.isRemovedOnCompletion = false
                layer.add(fade, forKey: "visible"); parent.addSublayer(layer)
            }
            func showRows(_ index: Int, from: Double, to: Double, intro: Bool = false) {
                guard valid.indices.contains(index), to > from else { return }
                visible(textLayer(valid[index].text, frame: activeFrame, fontSize: w * 0.066, color: intro ? .white : accent, wrapped: true), from: from, to: to)
                if valid.indices.contains(index + 1) {
                    visible(textLayer(valid[index+1].text, frame: nextFrame, fontSize: w * 0.0504, color: UIColor.white.withAlphaComponent(0.68), wrapped: true), from: from, to: to)
                }
            }
            if let first = valid.first {
                let firstTime = transport.lyricTime(startMs: first.startMs, start: sourceStart, delay: shift)
                let until = min(clipDuration, firstTime)
                let introStart = max(0, Double(first.startMs) / 1000 / transport.rate >= 5 ? firstTime - 5 : 0)
                showRows(0, from: introStart, to: until, intro: true)
                if Double(first.startMs) / 1000 / transport.rate >= 5 {
                    for n in 1...5 {
                        let from = max(0, firstTime - Double(n)), to = min(clipDuration, firstTime - Double(n - 1))
                        visible(textLayer(String(n), frame: CGRect(x: margin, y: h * 0.34, width: w - margin * 2, height: w * 0.09), fontSize: w * 0.066, color: accent), from: from, to: to)
                    }
                }
            }
            for i in valid.indices {
                let begin = max(0, transport.lyricTime(startMs: valid[i].startMs, start: sourceStart, delay: shift))
                let end = i + 1 < valid.count ? min(clipDuration, transport.lyricTime(startMs: valid[i+1].startMs, start: sourceStart, delay: shift)) : clipDuration
                showRows(i, from: begin, to: end)
            }
            videoComposition.animationTool = AVVideoCompositionCoreAnimationTool(postProcessingAsVideoLayer: videoLayer, in: parent); exporter.videoComposition = videoComposition
        }
        await exporter.export()
        guard exporter.status == .completed else { throw exporter.error ?? AppError.invalidResponse }
        let verified = AVURLAsset(url: output)
        let exportedDuration = try await verified.load(.duration)
        guard exportedDuration.seconds.isFinite, exportedDuration.seconds > 0,
              let picture = try await verified.loadTracks(withMediaType: .video).first,
              !(try await verified.loadTracks(withMediaType: .audio)).isEmpty else { throw AppError.invalidResponse }
        let pictureSize = try await picture.load(.naturalSize)
        let pictureTransform = try await picture.load(.preferredTransform)
        let pictureBounds = CGRect(origin: .zero, size: pictureSize).applying(pictureTransform).standardized
        guard pictureBounds.width > 0, pictureBounds.height > 0, abs(pictureBounds.width / pictureBounds.height - 9.0 / 16.0) < 0.01 else { throw AppError.invalidResponse }
        status = "Экспорт аудиодорожек…"
        let music = try? await exportBus(musicBus, duration: videoRange.duration, to: exportFolder.appendingPathComponent("AnyMinus-music.m4a"))
        let voice = try? await exportBus(voiceBus, duration: videoRange.duration, to: exportFolder.appendingPathComponent("AnyMinus-voice.m4a"))
        committed = true
        return .init(video: output, music: music, voice: voice)
    }
    // AVAudioFile performs bounded sequential Float32 PCM reads and writes.
    // No whole-song allocation, acoustic feedback path, network or live monitor.
    nonisolated private static func renderTransport(input: URL, output: URL, start: Double, duration: Double, transport: NativeTakeTransport) throws {
        let source = try AVAudioFile(forReading: input, commonFormat: .pcmFormatFloat32, interleaved: false)
        let format = source.processingFormat, rate = format.sampleRate, channels = Int(format.channelCount)
        guard start.isFinite, start >= 0, duration.isFinite, duration > 0, duration <= 900,
              (8_000...96_000).contains(rate), (1...2).contains(channels) else { throw AppError.incompatibleAudio }
        let first = Int64((start * rate).rounded()), outputFrames = Int64((duration * rate).rounded())
        guard first >= 0, first < source.length, NativeVoiceProcessor.allowedFrames(outputFrames, channels: channels, sampleRate: rate) else { throw AppError.incompatibleAudio }
        let available = source.length - first
        let needed = min(available, Int64(ceil(Double(outputFrames) * transport.rate)))
        guard needed > 0, needed <= Int64(UInt32.max) else { throw AppError.incompatibleAudio }
        let engine = AVAudioEngine(), node = AVAudioPlayerNode(), effect = AVAudioUnitTimePitch()
        engine.attach(node); engine.attach(effect)
        engine.connect(node, to: effect, format: format)
        engine.connect(effect, to: engine.mainMixerNode, format: format)
        effect.pitch = Float(transport.pitch * 100); effect.rate = Float(transport.rate)
        try engine.enableManualRenderingMode(.offline, format: format, maximumFrameCount: 4096)
        defer { node.stop(); engine.stop(); engine.disableManualRenderingMode() }
        guard let buffer = AVAudioPCMBuffer(pcmFormat: engine.manualRenderingFormat, frameCapacity: 4096),
              let diskFormat = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: rate, channels: format.channelCount, interleaved: true) else { throw AppError.incompatibleAudio }
        let destination = try AVAudioFile(forWriting: output, settings: diskFormat.settings, commonFormat: .pcmFormatFloat32, interleaved: false)
        node.scheduleSegment(source, startingFrame: first, frameCount: AVAudioFrameCount(needed), at: nil)
        try engine.start(); node.play()
        var stalls = 0
        while destination.framePosition < outputFrames {
            try Task.checkCancellation()
            let requested = AVAudioFrameCount(min(4096, outputFrames - destination.framePosition))
            let status = try engine.renderOffline(requested, to: buffer)
            if status == .success && buffer.frameLength > 0 && buffer.frameLength <= requested {
                try destination.write(from: buffer); stalls = 0
            } else if status == .cannotDoInCurrentContext || status == .insufficientDataFromInputNode {
                stalls += 1; guard stalls <= 32 else { throw AppError.incompatibleAudio }
            } else { throw AppError.incompatibleAudio }
        }
        guard destination.framePosition == outputFrames else { throw AppError.incompatibleAudio }
    }
    nonisolated private static func processVoice(input: URL, output: URL, effects: NativeVoiceEffects, smart: NativeSmartAudio, backing: URL?, reduceBleed: Bool, expectedDuration: Double) throws {
        let source = try AVAudioFile(forReading: input, commonFormat: .pcmFormatFloat32, interleaved: false)
        let format = source.processingFormat, rate = format.sampleRate, channels = Int(format.channelCount)
        let frames = source.length
        guard NativeVoiceProcessor.allowedFrames(frames, channels: channels, sampleRate: rate),
              expectedDuration.isFinite, abs(Double(frames) / rate - expectedDuration) <= 0.08,
              let fileFormat = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: rate, channels: format.channelCount, interleaved: true),
              let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: 8192) else { throw AppError.incompatibleAudio }
        let destination = try AVAudioFile(forWriting: output, settings: fileFormat.settings, commonFormat: .pcmFormatFloat32, interleaved: false)
        var processors = (0..<channels).compactMap { _ in NativeVoiceProcessor(sampleRate: rate, effects: effects) }
        guard processors.count == channels else { throw AppError.incompatibleAudio }
        let backingReader = try backing.map { try AVAudioFile(forReading: $0, commonFormat: .pcmFormatFloat32, interleaved: false) }
        let backingBuffer = backingReader.flatMap { AVAudioPCMBuffer(pcmFormat: $0.processingFormat, frameCapacity: 8192) }
        if let backingReader {
            guard backingBuffer != nil, NativeVoiceProcessor.allowedFrames(backingReader.length, channels: Int(backingReader.processingFormat.channelCount), sampleRate: backingReader.processingFormat.sampleRate) else { throw AppError.incompatibleAudio }
        }
        var rider = NativeVocalRider()
        var bleed = NativeBleedReduction()
        var remaining = frames
        while remaining > 0 {
            try Task.checkCancellation()
            let count = AVAudioFrameCount(min(remaining, (smart.vocal || reduceBleed) ? Int64((rate * 0.05).rounded()) : 4096))
            try source.read(into: buffer, frameCount: count)
            guard buffer.frameLength > 0, buffer.frameLength <= count, let samples = buffer.floatChannelData else { throw AppError.incompatibleAudio }
            let n = Int(buffer.frameLength)
            var gain: (from: Float, to: Float) = (1, 1)
            if smart.vocal || reduceBleed {
                var backingDb: Double?
                if let reader = backingReader, let scratch = backingBuffer {
                    let backingRate = reader.processingFormat.sampleRate
                    let end = min(reader.length, Int64((Double(frames - remaining + Int64(n)) / rate * backingRate).rounded()))
                    let count = max(0, end - reader.framePosition)
                    guard count <= Int64(scratch.frameCapacity) else { throw AppError.incompatibleAudio }
                    if count > 0 {
                        try reader.read(into: scratch, frameCount: AVAudioFrameCount(count))
                        guard scratch.frameLength == AVAudioFrameCount(count), let planes = scratch.floatChannelData else { throw AppError.incompatibleAudio }
                        var sum = 0.0
                        let channels = Int(scratch.format.channelCount)
                        for c in 0..<channels { for i in 0..<Int(count) {
                            let x = Double(planes[c][i]); guard x.isFinite else { throw AppError.incompatibleAudio }; sum += x * x
                        } }
                        backingDb = NativeSmartAudio.db(sqrt(sum / Double(Int(count) * channels)))
                        // Use the reconstructed stereo downmix only when frame clocks match.
                        // Otherwise bypass subtraction instead of guessing at alignment.
                        if reduceBleed, abs(backingRate - rate) < 0.01, Int(count) == n {
                            var reference = [Float](repeating: 0, count: n)
                            var mic = [Float](repeating: 0, count: n)
                            for i in 0..<n {
                                for c in 0..<channels { reference[i] += planes[c][i] / Float(channels) }
                                for c in 0..<Int(format.channelCount) { mic[i] += samples[c][i] / Float(format.channelCount) }
                            }
                            let amount = bleed.step(reference: reference, microphone: mic)
                            for c in 0..<Int(format.channelCount) { for i in 0..<n {
                                let g = amount.from + (amount.to - amount.from) * Float(i + 1) / Float(n)
                                samples[c][i] -= g * reference[i]
                            } }
                        } else { bleed = NativeBleedReduction() }
                    }
                }
                if smart.vocal {
                    var power = 0.0, peak = 0.0
                    for c in 0..<channels { for i in 0..<n {
                        let x = Double(samples[c][i]); guard x.isFinite else { throw AppError.incompatibleAudio }
                        power += x * x; peak = max(peak, abs(x))
                    } }
                    gain = rider.step(voiceDb: NativeSmartAudio.db(sqrt(power / Double(n * channels))), peak: peak, backingDb: backingDb, offsetDb: smart.offsetDb, seconds: Double(n) / rate)
                }
            }
            for channel in 0..<channels {
                for i in 0..<n {
                    let level = gain.from + (gain.to - gain.from) * Float(i + 1) / Float(n)
                    samples[channel][i] = processors[channel].process(samples[channel][i] * level)
                }
            }
            try destination.write(from: buffer)
            remaining -= Int64(buffer.frameLength)
        }
        guard destination.framePosition == frames else { throw AppError.incompatibleAudio }
    }
    nonisolated private static func masterAudio(input: URL, output: URL, expectedDuration: Double, target: Int) throws {
        let source = try AVAudioFile(forReading: input, commonFormat: .pcmFormatFloat32, interleaved: false)
        let format = source.processingFormat, rate = format.sampleRate, channels = Int(format.channelCount), frames = source.length
        guard NativeVoiceProcessor.allowedFrames(frames, channels: channels, sampleRate: rate),
              expectedDuration.isFinite, expectedDuration <= 600, abs(Double(frames) / rate - expectedDuration) <= 0.08,
              var meter = NativeMasterMeter(rate: rate, channelCount: channels),
              let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: 4096),
              let fileFormat = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: rate, channels: format.channelCount, interleaved: true) else { throw AppError.incompatibleAudio }
        for pass in 0...1 {
            source.framePosition = 0
            let gain = pass == 1 ? Float(NativeSmartAudio.gain(meter.finish(target: target).gainDb)) : 1
            let destination = pass == 1 ? try AVAudioFile(forWriting: output, settings: fileFormat.settings, commonFormat: .pcmFormatFloat32, interleaved: false) : nil
            var remaining = frames
            while remaining > 0 {
                try Task.checkCancellation()
                let count = AVAudioFrameCount(min(remaining, 4096))
                try source.read(into: buffer, frameCount: count)
                guard buffer.frameLength > 0, buffer.frameLength <= count, let samples = buffer.floatChannelData else { throw AppError.incompatibleAudio }
                if let destination {
                    for c in 0..<channels { for i in 0..<Int(buffer.frameLength) { samples[c][i] *= gain } }
                    try destination.write(from: buffer)
                } else {
                    for i in 0..<Int(buffer.frameLength) {
                        guard meter.push(left: samples[0][i], right: channels == 2 ? samples[1][i] : nil) else { throw AppError.incompatibleAudio }
                    }
                }
                remaining -= Int64(buffer.frameLength)
            }
            if let destination, destination.framePosition != frames { throw AppError.incompatibleAudio }
        }
    }
    private func exportBus(_ segments: [AudioSegment], duration: CMTime, to output: URL) async throws -> URL {
        guard !segments.isEmpty else { throw AppError.invalidResponse }
        let composition = AVMutableComposition()
        var params: [AVAudioMixInputParameters] = []
        for segment in segments {
            guard let dest = composition.addMutableTrack(withMediaType: .audio, preferredTrackID: kCMPersistentTrackID_Invalid) else { throw AppError.invalidResponse }
            try dest.insertTimeRange(segment.range, of: segment.track, at: segment.at)
            let end = segment.at + segment.range.duration
            if end < duration { dest.insertEmptyTimeRange(CMTimeRange(start: end, duration: duration - end)) }
            let p = AVMutableAudioMixInputParameters(track: dest); p.setVolume(segment.gain, at: .zero); params.append(p)
        }
        let mix = AVMutableAudioMix(); mix.inputParameters = params
        guard let exporter = AVAssetExportSession(asset: composition, presetName: AVAssetExportPresetAppleM4A), exporter.supportedFileTypes.contains(.m4a) else { throw AppError.invalidResponse }
        exporter.outputURL = output; exporter.outputFileType = .m4a; exporter.audioMix = mix
        exporter.timeRange = CMTimeRange(start: .zero, duration: duration)
        await exporter.export()
        guard exporter.status == .completed else { try? FileManager.default.removeItem(at: output); throw exporter.error ?? AppError.invalidResponse }
        let asset = AVURLAsset(url: output)
        let actualDuration = try await asset.load(.duration)
        guard actualDuration.seconds.isFinite, actualDuration.seconds > 0, !(try await asset.loadTracks(withMediaType: .audio)).isEmpty else {
            try? FileManager.default.removeItem(at: output); throw AppError.invalidResponse
        }
        return output
    }
    private func stopSession() async {
        if let dualCapture { await dualCapture.stopPreview() }
        let s = capture
        await withCheckedContinuation { (c: CheckedContinuation<Void, Never>) in queue.async { if s.isRunning { s.stopRunning() }; c.resume() } }
    }
    func shutdown() async {
        active = false; calibrationTask?.cancel(); countdownTask?.cancel(); countdownTask = nil; dualCapture?.end(); if movie.isRecording { movie.stopRecording() }; await stopSession(); if ownsPlayer { player?.endRecording(); ownsPlayer = false }
        if let interruption { NotificationCenter.default.removeObserver(interruption) }
        if let routeObserver { NotificationCenter.default.removeObserver(routeObserver) }
        if let folder { try? FileManager.default.removeItem(at: folder) }
    }
}

// Keep the temporary take alive while a native export/share controller is open.
// A file picker copies the original files without loading a large video in RAM.
private struct RecordingFileAction: Identifiable {
    let id = UUID(); let urls: [URL]
}
private struct RecordingDocumentPicker: UIViewControllerRepresentable {
    let urls: [URL]; let completed: (Bool) -> Void
    final class Coordinator: NSObject, UIDocumentPickerDelegate {
        let completed: (Bool) -> Void
        init(_ completed: @escaping (Bool) -> Void) { self.completed = completed }
        func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) { completed(!urls.isEmpty) }
        func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) { completed(false) }
    }
    func makeCoordinator() -> Coordinator { Coordinator(completed) }
    func makeUIViewController(context: Context) -> UIDocumentPickerViewController {
        let picker = UIDocumentPickerViewController(forExporting: urls, asCopy: true); picker.delegate = context.coordinator; return picker
    }
    func updateUIViewController(_ controller: UIDocumentPickerViewController, context: Context) {}
}
private struct RecordingMoviePreview: View {
    @State private var movie: AVPlayer
    init(url: URL) { _movie = State(initialValue: AVPlayer(url: url)) }
    var body: some View { VideoPlayer(player: movie).onDisappear { movie.pause() } }
}

struct RecordingView: View {
    @ObservedObject var player: Player
    let api: API
    @EnvironmentObject private var session: NativeSession
    @Environment(\.openURL) private var openURL
    @StateObject private var recorder: Recorder
    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var scenePhase
    @State private var closing = false
    @State private var confirmed = false
    @State private var settings = false
    @State private var confirmDiscard = false
    @State private var fileAction: RecordingFileAction?
    @State private var fileMessage: String?
    @State private var photoSaving = false
    @State private var photoSaved: URL?
    @State private var photoMessage: String?
    @State private var storyAvailable = false
    @State private var storyConsent = false
    @State private var storyBusy = false
    @State private var storyTask: Task<Void, Never>?
    @State private var storyMessage: String?
    init(player: Player, api: API) { self.player = player; self.api = api; _recorder = StateObject(wrappedValue: Recorder(player: player)) }
    private var locked: Bool { closing || photoSaving || storyBusy || recorder.recording || recorder.starting || (confirmed && recorder.busy) }
    private var editing: Bool { recorder.ready && !locked && recorder.countdown == nil && recorder.raw == nil }
    private var editingSound: Bool { editing || (recorder.raw != nil && !locked && fileAction == nil) }
    var body: some View {
        Group {
            if !confirmed { survey }
            else if recorder.raw != nil && !recorder.busy { resultScreen }
            else { captureScreen }
        }.amScreen().interactiveDismissDisabled(true)
            .onChange(of: scenePhase) { _, phase in
                if phase != .active { recorder.stop(); storyTask?.cancel() }
                if phase == .background { Task { await recorder.suspendPreview() } }
            }
            .onChange(of: player.playing) { _, playing in if !playing && recorder.recording { recorder.stop() } }
            .onChange(of: session.version) { _, _ in storyTask?.cancel(); storyAvailable = false; storyMessage = nil }
            .onDisappear { storyTask?.cancel() }
            .confirmationDialog("Передать видео в Telegram?", isPresented: $storyConsent, titleVisibility: .visible) {
                Button("Загрузить видео и открыть Telegram") { beginStory() }
                Button("Отмена", role: .cancel) {}
            } message: { Text("Готовый MP4 будет временно загружен на сервер AnyMinus на 15 минут. Для видео больше 30 МБ приложение попробует подготовить уменьшенную копию без обрезки; оригинал останется без изменений. В Telegram откройте редактор Stories под тем же аккаунтом. Публикация не выполняется автоматически.") }
            .sheet(isPresented: $settings) { soundSettings }
            .sheet(item: $fileAction) { action in
                RecordingDocumentPicker(urls: action.urls) { copied in
                    if copied { fileMessage = "Файлы скопированы" }; fileAction = nil
                }.interactiveDismissDisabled(true)
            }
            .confirmationDialog("Закрыть запись?", isPresented: $confirmDiscard, titleVisibility: .visible) {
                Button("Закрыть и удалить временные файлы", role: .destructive, action: close)
                Button("Продолжить", role: .cancel) {}
            } message: { Text("Сохраните видео и дорожки перед закрытием. Уже скопированные файлы не удаляются.") }
    }
    private var survey: some View {
        VStack {
            HStack { Spacer(); AMIconButton(symbol: "xmark", title: "Закрыть", action: close) }
            Spacer(minLength: 0)
            VStack(alignment: .leading, spacing: 16) {
                Text("Вы в наушниках?").font(.title2.bold())
                Text("Наушники уменьшают попадание фонограммы в микрофон. При записи на iPhone музыка может звучать иначе, чем обычно. Проверьте результат перед сохранением.").foregroundStyle(AMPalette.muted)
                HStack(spacing: 10) {
                    Button { begin(headphones: true) } label: { Text("Да").frame(maxWidth: .infinity) }.buttonStyle(AMActionStyle(kind: .secondary))
                    Button { begin(headphones: false) } label: { Text("Нет").frame(maxWidth: .infinity) }.buttonStyle(AMActionStyle(kind: .secondary))
                }
            }.amCard(radius: 24, padding: 20)
        }.padding(16)
    }
    private var captureScreen: some View {
        GeometryReader { geo in
            ZStack {
                Color.black.ignoresSafeArea()
                if recorder.ready {
                    let width = min(geo.size.width, geo.size.height * 9 / 16)
                    if recorder.dual {
                        if let image = recorder.dualPreview { Image(uiImage: image).resizable().scaledToFit().frame(width: width, height: width * 16 / 9).accessibilityLabel("Предпросмотр двух камер") }
                        else { ProgressView("Две камеры…") }
                    } else {
                        CameraPreview(session: recorder.capture, front: recorder.front)
                            .frame(width: width, height: width * 16 / 9).clipped()
                    }

                }
                VStack(spacing: 8) {
                    HStack {
                        AMIconButton(symbol: "xmark", title: "Закрыть", action: requestClose).disabled(locked || recorder.countdown != nil)
                        Spacer()
                        if let takeStarted = recorder.takeStarted {
                            TimelineView(.periodic(from: takeStarted, by: 1)) { context in
                                let seconds = Int(max(0, context.date.timeIntervalSince(takeStarted)))
                                Label(String(format: "%02d:%02d", seconds / 60, seconds % 60), systemImage: "circle.fill").monospacedDigit().foregroundStyle(.white).padding(8).background(AMPalette.record, in: Capsule())
                            }
                        }
                        Spacer()
                        AMIconButton(symbol: "gearshape", title: "Настройки звука") { settings = true }.disabled(!editing)
                        AMIconButton(symbol: "camera.rotate", title: "Сменить камеру") { recorder.flipCamera() }.disabled(!editing)
                        if recorder.dualAvailable || recorder.dual {
                            AMIconButton(symbol: recorder.dual ? "pip.fill" : "pip", title: "Картинка в картинке") { Task { await recorder.toggleDual() } }
                                .disabled(!editing).accessibilityAddTraits(recorder.dual ? .isSelected : [])
                        }
                    }.padding(8).background(Color.black.opacity(0.68), in: Capsule())
                    Spacer(minLength: 0)
                    if let countdown = recorder.countdown {
                        Text("\(countdown)").font(.system(size: 76, weight: .bold)).monospacedDigit().foregroundStyle(.white).shadow(radius: 8)
                            .accessibilityLabel("До начала записи: \(countdown)")
                    } else if recorder.busy && !recorder.recording {
                        ProgressView(recorder.status).padding(16).background(AMPalette.card, in: RoundedRectangle(cornerRadius: 16))
                    } else if !recorder.ready {
                        Text(recorder.status).multilineTextAlignment(.center).padding(16).background(AMPalette.card, in: RoundedRectangle(cornerRadius: 16))
                    }
                    Spacer(minLength: 0)
                    if recorder.ready && recorder.overlay && !player.lyrics.isEmpty && recorder.countdown == nil {
                        recordingLyrics.frame(maxHeight: max(54, geo.size.height * 0.25)).clipped()
                    }
                    if recorder.ready || recorder.recording || recorder.starting {
                        VStack(spacing: 6) {
                            if editing {
                                HStack { Text(time(player.position)); Spacer(); Text(time(player.duration)) }.font(.caption.monospacedDigit())
                                Slider(value: Binding(get: { player.position }, set: { recorder.seek($0) }), in: 0...max(0.01, player.duration - 0.05)).accessibilityLabel("Начало записи")
                            }
                            Button {
                                if recorder.recording || recorder.starting || recorder.countdown != nil { recorder.stop() } else { recorder.start() }
                            } label: {
                                Image(systemName: recorder.recording || recorder.starting || recorder.countdown != nil ? "stop.fill" : "record.circle")
                                    .font(.system(size: 32, weight: .semibold)).foregroundStyle(.white).frame(width: 68, height: 68)
                                    .background(AMPalette.record, in: Circle()).overlay { Circle().strokeBorder(.white, lineWidth: 3) }
                            }.buttonStyle(.plain).disabled(recorder.busy && !recorder.starting).accessibilityLabel(recorder.recording ? "Остановить запись" : recorder.countdown != nil || recorder.starting ? "Отменить запуск" : "Записать видео")
                            Text(recorder.recording ? "Идёт запись" : recorder.status).font(.caption).multilineTextAlignment(.center)
                            if let warning = recorder.routeWarning { Text(warning).font(.caption).multilineTextAlignment(.center) }
                        }.padding(10).background(Color.black.opacity(0.76), in: RoundedRectangle(cornerRadius: 18))
                    }
                }.padding(12)
            }.environment(\.colorScheme, .dark).foregroundStyle(.white)
        }
    }
    private var recordingLyrics: some View {
        let current = player.activeLine
        let first = current ?? 0
        let end = min(player.lyrics.count, first + 3)
        return VStack(spacing: 3) {
            if current == nil, let line = player.lyrics.first,
               let count = NativePlayerParity.introCountdown(position: player.position, firstStartMs: line.startMs, rate: player.speed) {
                Text("\(count)").font(.title2.bold()).monospacedDigit().foregroundStyle(AMPalette.accent)
            }
            ForEach(first..<end, id: \.self) { i in
                Text(player.lyrics[i].text).font(i == current ? .title2.bold() : .subheadline.weight(.medium))
                    .foregroundStyle(i == current ? AMPalette.accent : .white.opacity(i == first + 2 ? 0.68 : 0.88))
                    .multilineTextAlignment(.center).lineLimit(2)
            }
        }.frame(maxWidth: .infinity).padding(8).background(Color.black.opacity(0.68), in: RoundedRectangle(cornerRadius: 12)).clipped()
    }
    private var resultScreen: some View {
        VStack(spacing: 10) {
            HStack {
                AMIconButton(symbol: "xmark", title: "Закрыть", action: requestClose).disabled(photoSaving || storyBusy)
                Text(recorder.result != nil ? "Видео готово!" : "Исходник записи").font(.title2.bold()).frame(maxWidth: .infinity)
                Color.clear.frame(width: 44, height: 44).accessibilityHidden(true)
            }
            if let url = recorder.result ?? recorder.raw { RecordingMoviePreview(url: url).clipShape(RoundedRectangle(cornerRadius: 16)).frame(maxWidth: .infinity, maxHeight: .infinity).id(url) }
            ScrollView {
                VStack(spacing: 10) {
                    if let result = recorder.result {
                        HStack(spacing: 8) {
                            Button { save([result]) } label: { Label("Сохранить видео", systemImage: "arrow.down.to.line").frame(maxWidth: .infinity) }.buttonStyle(AMActionStyle(kind: .secondary)).disabled(photoSaving || storyBusy)
                            ShareLink(item: result) { Label("Поделиться", systemImage: "square.and.arrow.up").frame(maxWidth: .infinity) }.buttonStyle(AMActionStyle()).disabled(photoSaving || storyBusy)
                        }
                        Button { savePhoto(result) } label: {
                            if photoSaving { ProgressView("Сохранение…").frame(maxWidth: .infinity) }
                            else { Label(photoSaved == result ? "Видео сохранено в Фото" : "Сохранить в Фото", systemImage: photoSaved == result ? "checkmark.circle" : "photo.on.rectangle").frame(maxWidth: .infinity) }
                        }.buttonStyle(AMActionStyle(kind: .secondary)).disabled(photoSaving || storyBusy || photoSaved == result || fileAction != nil)
                        if storyAvailable, session.bearer != nil {
                            Button { storyConsent = true } label: {
                                if storyBusy { ProgressView("Подготовка видео…").frame(maxWidth: .infinity) }
                                else { Label("Открыть редактор Telegram Stories", systemImage: "paperplane").frame(maxWidth: .infinity) }
                            }.buttonStyle(AMActionStyle(kind: .secondary)).disabled(locked || fileAction != nil)
                            if storyBusy { Button("Отменить") { storyTask?.cancel() }.buttonStyle(AMActionStyle(kind: .plain)) }
                        }
                        if let storyMessage { Text(storyMessage).font(.caption).foregroundStyle(AMPalette.muted) }
                        Text("Также можно сохранить видео в Фото и выбрать ролик в Telegram вручную.").font(.caption).foregroundStyle(AMPalette.muted)
                        if let photoMessage { Text(photoMessage).font(.caption).foregroundStyle(AMPalette.muted) }
                        if let music = recorder.musicFile { fileRow("Музыка в записи", url: music) }
                        if let voice = recorder.voiceFile { fileRow("Голос в записи", url: voice) }
                        if let music = recorder.musicFile, let voice = recorder.voiceFile {
                            Button { save([result, music, voice]) } label: { Label("Сохранить видео и дорожки", systemImage: "folder").frame(maxWidth: .infinity) }.buttonStyle(AMActionStyle(kind: .secondary))
                        }
                    }
                    if let raw = recorder.raw {
                        fileRow("Исходник камеры", url: raw)
                        Button { settings = true } label: { Label("Настройки звука", systemImage: "slider.horizontal.3").frame(maxWidth: .infinity) }.buttonStyle(AMActionStyle(kind: .secondary)).disabled(!editingSound)
                        Button { fileMessage = nil; Task { await recorder.reexport() } } label: { Label("Повторить экспорт", systemImage: "arrow.clockwise").frame(maxWidth: .infinity) }.buttonStyle(AMActionStyle(kind: .secondary)).disabled(!editingSound)
                    }
                    if let warning = recorder.routeWarning { Text(warning).font(.caption).foregroundStyle(AMPalette.muted) }
                    Text(recorder.status).font(.caption).foregroundStyle(AMPalette.muted).multilineTextAlignment(.center)
                    if let fileMessage { Text(fileMessage).font(.caption).foregroundStyle(AMPalette.muted) }
                    HStack(spacing: 6) { Image("BrandMark").resizable().frame(width: 24, height: 24).clipShape(RoundedRectangle(cornerRadius: 6)); Text("AnyMinus Karaoke").font(.caption.weight(.medium)) }.foregroundStyle(AMPalette.muted)
                }.padding(.vertical, 4)
            }.frame(maxHeight: 230)
        }.padding(12)
        .onChange(of: recorder.result) { _, _ in photoSaved = nil; photoMessage = nil; storyMessage = nil }
        .task(id: "\(session.version)-\(recorder.result?.absoluteString ?? "")") {
            storyAvailable = false
            guard recorder.result != nil, let bearer = session.bearer, let track = player.track, Contract.validID(track.id) else { return }
            let scope = session.version
            let enabled = (try? await api.nativeStoryAccess(bearer: bearer)) == true
            guard !Task.isCancelled, session.version == scope, session.bearer != nil else { return }
            storyAvailable = enabled
        }
    }
    private func fileRow(_ name: String, url: URL) -> some View {
        HStack(spacing: 6) {
            Text(name).font(.subheadline).frame(maxWidth: .infinity, alignment: .leading)
            AMIconButton(symbol: "arrow.down.to.line", title: "Сохранить: \(name)") { save([url]) }
            ShareLink(item: url) { Image(systemName: "square.and.arrow.up").frame(minWidth: 44, minHeight: 44) }.buttonStyle(.plain).accessibilityLabel("Поделиться: \(name)")
        }.amCard(radius: 12, padding: 6).disabled(photoSaving || storyBusy)
    }
    private var soundSettings: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    Toggle("Текст на видео", isOn: $recorder.overlay).disabled(player.lyrics.isEmpty).amCard()
                    VStack(alignment: .leading, spacing: 10) {
                        Text("Громкость в записи").font(.headline)
                        Text("Музыка: \(Int(recorder.musicLevel * 100))%")
                        Slider(value: $recorder.musicLevel, in: 0...1, step: 0.01).accessibilityLabel("Громкость музыки в записи")
                        Text("Голос: \(Int(recorder.micLevel * 100))%")
                        Slider(value: $recorder.micLevel, in: 0...1, step: 0.01).accessibilityLabel("Громкость голоса в записи")
                    }.amCard()
                    VStack(alignment: .leading, spacing: 10) {
                        Text("Эффекты голоса").font(.headline)
                        Toggle("Удаление музыки из микрофона", isOn: Binding(get: { recorder.reduceBleed }, set: { recorder.updateBleed($0) }))
                        Text("Экспериментальная обработка при экспорте: уменьшает только уверенно совпадающий сигнал. Может оставить часть фонограммы.").font(.caption).foregroundStyle(AMPalette.muted)
                        Toggle("Smart Vocal", isOn: Binding(get: { recorder.smart.vocal }, set: { recorder.updateSmart(vocal: $0) }))
                        if recorder.smart.vocal {
                            Text("Баланс голоса: \(recorder.smart.offsetDb) дБ")
                            Slider(value: Binding(get: { Double(recorder.smart.offsetDb) }, set: { recorder.updateSmart(offsetDb: Int($0)) }), in: -6...6, step: 1).accessibilityLabel("Баланс голоса")
                        }
                        Toggle("Smart Mastering", isOn: Binding(get: { recorder.smart.mastering }, set: { recorder.updateSmart(mastering: $0) }))
                        if recorder.smart.mastering {
                            Text("Цель: \(recorder.smart.target) LUFS")
                            Slider(value: Binding(get: { Double(recorder.smart.target) }, set: { recorder.updateSmart(target: Int($0)) }), in: -24 ... -8, step: 1).accessibilityLabel("Целевая громкость")
                            Text("Мастеринг применяется к видео; отдельные дорожки сохраняются до мастеринг-обработки.").font(.caption).foregroundStyle(AMPalette.muted)
                        }
                        Text("Усиление голоса: +\(recorder.effects.boostDb) дБ")
                        Slider(value: Binding(get: { Double(recorder.effects.boostDb) }, set: { recorder.updateEffects(boostDb: Int($0)) }), in: 0...12, step: 1).accessibilityLabel("Усиление голоса")
                        Text("Эхо: \(recorder.effects.echo)%")
                        Slider(value: Binding(get: { Double(recorder.effects.echo) }, set: { recorder.updateEffects(echo: Int($0)) }), in: 0...100, step: 1).accessibilityLabel("Эхо")
                        Text("Реверберация: \(recorder.effects.reverb)%")
                        Slider(value: Binding(get: { Double(recorder.effects.reverb) }, set: { recorder.updateEffects(reverb: Int($0)) }), in: 0...100, step: 1).accessibilityLabel("Реверберация")
                        HStack {
                            Button("Пресет караоке") { recorder.updateEffects(boostDb: 3, echo: 10, reverb: 10) }.buttonStyle(AMActionStyle(kind: .secondary))
                            Button("Сбросить") { recorder.updateEffects(boostDb: 0, echo: 0, reverb: 0) }.buttonStyle(AMActionStyle(kind: .secondary))
                        }
                        Text("Эффекты применяются к микрофону при экспорте, без мониторинга и изменения исходных дорожек.").font(.caption).foregroundStyle(AMPalette.muted)
                    }.amCard()
                    VStack(alignment: .leading, spacing: 8) {
                        Text("Синхронизация").font(.headline)
                        Picker("Компенсация задержки", selection: Binding(get: { recorder.sync.mode }, set: { recorder.updateSync(mode: $0) })) {
                            ForEach(NativeRecordingSync.Mode.allCases) { mode in Text(mode.title).tag(mode) }
                        }.pickerStyle(.segmented)
                        Text("Поправка музыки: \(Int(recorder.correction.milliseconds)) мс").monospacedDigit()
                        if recorder.sync.mode == .manual {
                            Slider(value: Binding(get: { recorder.sync.manualMs }, set: { recorder.updateSync(manualMs: $0) }), in: -500...500, step: 5).accessibilityLabel("Ручная компенсация задержки музыки")
                            HStack { ForEach([0, 100, 150, 300, 500], id: \.self) { ms in Button("\(ms)") { recorder.updateSync(manualMs: Double(ms)) }.buttonStyle(AMActionStyle(kind: .plain)) } }
                        }
                        Text(syncDescription).font(.caption).foregroundStyle(AMPalette.muted)
                        if recorder.raw == nil && recorder.sync.mode == .auto {
                            Button("Измерить задержку Smart Latency") { recorder.calibrate() }.buttonStyle(AMActionStyle(kind: .secondary)).disabled(!recorder.canCalibrate)
                            Text(recorder.dual ? "Акустическая калибровка доступна в режиме одной камеры. Для двух камер используйте обычную компенсацию." : "Без наушников, в тишине, с комфортной невысокой громкостью. Прозвучат два сигнала; тест не попадёт в видео.").font(.caption).foregroundStyle(AMPalette.muted)
                            if let message = recorder.calibrationMessage { Text(message).font(.caption).foregroundStyle(AMPalette.muted) }
                        }
                        DisclosureGroup("Параметры аудиоустройств") {
                            VStack(alignment: .leading, spacing: 6) {
                                Text("Аудиовыход: \(recorder.outputName)")
                                Text("Задержка выхода: \(latency(recorder.route.outputMs))")
                                Text("Задержка входа: \(latency(recorder.route.inputMs))")
                                Text("Буфер: \(latency(recorder.route.bufferMs))")
                                if let sampleRate = recorder.route.sampleRate { Text("Частота: \(Int(sampleRate)) Гц") }
                            }.font(.caption).foregroundStyle(AMPalette.muted)
                        }
                        if recorder.raw != nil { Text("После изменения настроек нажмите «Повторить экспорт».").font(.caption).foregroundStyle(AMPalette.muted) }
                    }.amCard()
                }.padding(16).disabled(!editingSound)
                if recorder.calibrating { Button("Отменить измерение") { recorder.cancelCalibration() }.buttonStyle(AMActionStyle(kind: .secondary)).padding() }
            }.amScreen().navigationTitle("Настройки звука").navigationBarTitleDisplayMode(.inline)
                .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Готово") { settings = false } } }
        }
    }
    private var syncDescription: String {
        switch recorder.correction.source {
        case .off: return "Дополнительная задержка отключена. Служебный интервал запуска записи сохраняется."
        case .manual: return "Если голос отстаёт, увеличьте задержку музыки. Настройка запоминается отдельно для автомобильного аудиовыхода."
        case .acoustic: return "Измерено двумя тестовыми сигналами на текущем аудиомаршруте. Проверьте синхронизацию итоговой записи."
        case .routeEstimate: return "Оценка по данным AVAudioSession, не акустическая калибровка. Проверьте результат записи."
        case .carAudioEstimate: return "Автомобильный аудиовыход: используется сохранённая оценка. Это не измерение CarPlay."
        case .unavailable: return "Система не сообщает задержку выхода. Уточните вручную."
        }
    }
    private func latency(_ value: Double?) -> String { value.map { "\(Int($0.rounded())) мс" } ?? "Нет данных" }
    private func beginStory() {
        guard !locked, storyAvailable, fileAction == nil, scenePhase == .active, let file = recorder.result,
              let track = player.track, Contract.validID(track.id), let bearer = session.bearer else { return }
        let scope = session.version
        storyBusy = true; storyMessage = nil
        storyTask = Task {
            defer { storyBusy = false; storyTask = nil }
            var temporary: URL?
            defer { if let temporary { try? FileManager.default.removeItem(at: temporary) } }
            do {
                let size = (try FileManager.default.attributesOfItem(atPath: file.path)[.size] as? NSNumber)?.int64Value ?? 0
                var upload = file
                if size > NativeStoryHandoffReceipt.maxBytes {
                    storyMessage = "Подготовка уменьшенной копии без обрезки…"
                    let copy = try await Self.storyCopy(file)
                    temporary = copy; upload = copy
                }
                try Task.checkCancellation()
                guard scenePhase == .active, session.version == scope, session.bearer != nil, recorder.result == file else { return }
                storyMessage = "Загрузка подготовленного видео…"
                let receipt = try await api.prepareNativeStory(file: upload, trackID: track.id, bearer: bearer)
                guard !Task.isCancelled, scenePhase == .active, session.version == scope, session.bearer != nil,
                      recorder.result == file, let url = receipt.telegramURL() else { return }
                storyMessage = "Видео подготовлено. В Telegram откройте редактор Stories и подтвердите публикацию."
                openURL(url) { accepted in
                    if !accepted { storyMessage = "Не удалось открыть Telegram. Сохраните видео в Фото." }
                }
            } catch {
                if Task.isCancelled { storyMessage = "Подготовка отменена." }
                else if case AppError.tooLarge = error { storyMessage = "Не удалось уменьшить видео до 30 МБ без обрезки. Сохраните оригинал в Фото для Stories." }
                else { storyMessage = "Не удалось подготовить Stories. Видео сохранено в приложении." }
            }
        }
    }
    // Never modify the completed export. Validate full media duration and
    // orientation before any reduced copy can leave the device.
    @MainActor private static func storyCopy(_ input: URL) async throws -> URL {
        let asset = AVURLAsset(url: input)
        let duration = try await asset.load(.duration)
        guard duration.seconds.isFinite, duration.seconds > 0, duration.seconds <= 901,
              let originalVideo = try await asset.loadTracks(withMediaType: .video).first,
              let originalAudio = try await asset.loadTracks(withMediaType: .audio).first else { throw AppError.invalidResponse }
        let sourceVideoDuration = try await originalVideo.load(.timeRange).duration.seconds
        let sourceAudioDuration = try await originalAudio.load(.timeRange).duration.seconds
        let sourceSize = try await originalVideo.load(.naturalSize)
        let sourceTransform = try await originalVideo.load(.preferredTransform)
        let sourceBounds = CGRect(origin: .zero, size: sourceSize).applying(sourceTransform).standardized
        guard sourceBounds.width.isFinite, sourceBounds.height.isFinite, sourceBounds.width > 0, sourceBounds.height > 0 else { throw AppError.invalidResponse }
        for preset in [AVAssetExportPresetMediumQuality, AVAssetExportPresetLowQuality] {
            try Task.checkCancellation()
            guard let exporter = AVAssetExportSession(asset: asset, presetName: preset), exporter.supportedFileTypes.contains(.mp4) else { continue }
            let target = input.deletingLastPathComponent().appendingPathComponent("story-copy-" + UUID().uuidString + ".mp4")
            var keep = false
            defer { if !keep { try? FileManager.default.removeItem(at: target) } }
            exporter.outputURL = target; exporter.outputFileType = .mp4
            exporter.shouldOptimizeForNetworkUse = true; exporter.fileLengthLimit = NativeStoryHandoffReceipt.maxBytes
            exporter.timeRange = CMTimeRange(start: .zero, duration: duration)
            await withTaskCancellationHandler(operation: { await exporter.export() }, onCancel: { exporter.cancelExport() })
            try Task.checkCancellation()
            guard exporter.status == .completed,
                  let size = try? FileManager.default.attributesOfItem(atPath: target.path)[.size] as? NSNumber,
                  NativeStoryHandoffReceipt.acceptsUpload(bytes: size.int64Value) else { continue }
            let output = AVURLAsset(url: target)
            guard let copiedDuration = try? await output.load(.duration),
                  NativeStoryHandoffReceipt.completeDuration(original: duration.seconds, copy: copiedDuration.seconds),
                  let copiedVideo = try? await output.loadTracks(withMediaType: .video).first,
                  let copiedAudio = try? await output.loadTracks(withMediaType: .audio).first,
                  let videoRange = try? await copiedVideo.load(.timeRange),
                  let audioRange = try? await copiedAudio.load(.timeRange),
                  NativeStoryHandoffReceipt.completeDuration(original: sourceVideoDuration, copy: videoRange.duration.seconds),
                  NativeStoryHandoffReceipt.completeDuration(original: sourceAudioDuration, copy: audioRange.duration.seconds),
                  let copiedSize = try? await copiedVideo.load(.naturalSize),
                  let copiedTransform = try? await copiedVideo.load(.preferredTransform) else { continue }
            let bounds = CGRect(origin: .zero, size: copiedSize).applying(copiedTransform).standardized
            guard bounds.width.isFinite, bounds.height.isFinite, bounds.width >= 360, bounds.height >= 640,
                  abs((bounds.width / bounds.height) / (sourceBounds.width / sourceBounds.height) - 1) <= 0.05 else { continue }
            try Task.checkCancellation()
            keep = true; return target
        }
        throw AppError.tooLarge
    }
    private func savePhoto(_ url: URL) {
        guard !locked, fileAction == nil, recorder.result == url, url.isFileURL, photoSaved != url else { return }
        photoSaving = true; photoMessage = nil
        Task {
            defer { photoSaving = false }
            let permission = await PHPhotoLibrary.requestAuthorization(for: .addOnly)
            guard permission == .authorized else { photoMessage = "Разрешите добавление в Фото в настройках iOS или сохраните файл через «Поделиться»."; return }
            guard recorder.result == url, FileManager.default.fileExists(atPath: url.path) else { photoMessage = "Видео недоступно. Повторите экспорт."; return }
            do {
                try await PHPhotoLibrary.shared().performChanges {
                    let request = PHAssetCreationRequest.forAsset()
                    let options = PHAssetResourceCreationOptions(); options.shouldMoveFile = false
                    request.addResource(with: .video, fileURL: url, options: options)
                }
                photoSaved = url
                photoMessage = "Видео сохранено в Фото. Публикацию сторис подтвердите в Telegram."
            } catch { photoMessage = "Не удалось сохранить в Фото. Исходное видео сохранено в приложении." }
        }
    }
    private func save(_ urls: [URL]) { guard !photoSaving, !storyBusy, fileAction == nil else { return }; fileAction = .init(urls: urls) }
    private func time(_ value: Double) -> String { let seconds = Int(max(0, value.isFinite ? value : 0)); return String(format: "%d:%02d", seconds / 60, seconds % 60) }
    private func begin(headphones: Bool) { confirmed = true; Task { await recorder.prepare(headphones: headphones) } }
    private func requestClose() { if recorder.raw != nil { confirmDiscard = true } else { close() } }
    private func close() { guard !locked, fileAction == nil else { return }; closing = true; Task { await recorder.shutdown(); dismiss() } }
}
