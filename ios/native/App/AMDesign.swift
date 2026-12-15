import SwiftUI
import UIKit
import ImageIO

// Semantic palette from the shared AnyMinus DS 2.0 tokens. UIKit resolves the
// colors in the actual trait environment, including presented sheets.
enum AMPalette {
    private static func color(_ rgb: UInt32) -> UIColor {
        UIColor(red: CGFloat((rgb >> 16) & 255) / 255, green: CGFloat((rgb >> 8) & 255) / 255, blue: CGFloat(rgb & 255) / 255, alpha: 1)
    }
    private static func adaptive(_ dark: UInt32, _ light: UInt32) -> Color {
        Color(uiColor: UIColor { traits in color(traits.userInterfaceStyle == .dark ? dark : light) })
    }
    static let base = adaptive(0x101019, 0xf8f7fc)
    static let card = adaptive(0x191925, 0xffffff)
    static let raised = adaptive(0x242434, 0xedeaf4)
    static let text = adaptive(0xf7f6fc, 0x1b1727)
    static let muted = adaptive(0xa8a6bc, 0x656176)
    static let accent = adaptive(0xc5b4ff, 0x6241c8)
    static let onAccent = adaptive(0x171027, 0xffffff)
    static let border = adaptive(0x333244, 0xdcd7e8)
    static let success = adaptive(0x79d6aa, 0x176a49)
    static let record = adaptive(0xa72e4b, 0xa72e4b)
}

struct AMCard: ViewModifier {
    var radius: CGFloat = 16
    var padding: CGFloat = 12
    func body(content: Content) -> some View {
        content.padding(padding)
            .background(AMPalette.card, in: RoundedRectangle(cornerRadius: radius))
            .overlay { RoundedRectangle(cornerRadius: radius).strokeBorder(AMPalette.border, lineWidth: 1).allowsHitTesting(false) }
    }
}

struct AMNavigationSurface: ViewModifier {
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency
    @Environment(\.colorSchemeContrast) private var contrast
    @ViewBuilder func body(content: Content) -> some View {
        if reduceTransparency || contrast == .increased {
            content.background(AMPalette.card, in: RoundedRectangle(cornerRadius: 24))
                .overlay { RoundedRectangle(cornerRadius: 24).strokeBorder(AMPalette.border, lineWidth: 1).allowsHitTesting(false) }
        } else {
            // Compiling with an older Xcode must still support the iOS 17 target.
            #if compiler(>=6.2)
            if #available(iOS 26.0, *) {
                content.glassEffect(.regular, in: .rect(cornerRadius: 24))
            } else {
                fallback(content)
            }
            #else
            fallback(content)
            #endif
        }
    }
    private func fallback(_ content: Content) -> some View {
        content.background(.regularMaterial, in: RoundedRectangle(cornerRadius: 24))
            .overlay { RoundedRectangle(cornerRadius: 24).strokeBorder(AMPalette.border, lineWidth: 1).allowsHitTesting(false) }
    }
}

extension View {
    func amCard(radius: CGFloat = 16, padding: CGFloat = 12) -> some View { modifier(AMCard(radius: radius, padding: padding)) }
    func amNavigationSurface() -> some View { modifier(AMNavigationSurface()) }
    func amScreen() -> some View { foregroundStyle(AMPalette.text).background(AMPalette.base.ignoresSafeArea()).tint(AMPalette.accent) }
    func amList() -> some View { scrollContentBackground(.hidden).listStyle(.insetGrouped).amScreen() }
}

struct AMActionStyle: ButtonStyle {
    enum Kind { case primary, secondary, plain, record }
    var kind: Kind = .primary
    @Environment(\.isEnabled) private var enabled
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    private var background: Color {
        switch kind { case .primary: return AMPalette.accent; case .secondary: return AMPalette.raised; case .plain: return .clear; case .record: return AMPalette.record }
    }
    private var foreground: Color {
        switch kind { case .primary: return AMPalette.onAccent; case .record: return .white; case .secondary: return AMPalette.text; case .plain: return AMPalette.accent }
    }
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.font(.body.weight(.semibold)).multilineTextAlignment(.center)
            .padding(.horizontal, 12).padding(.vertical, 8).frame(minHeight: 44)
            .foregroundStyle(foreground)
            .background(background, in: RoundedRectangle(cornerRadius: 12))
            .opacity(enabled ? (configuration.isPressed ? 0.76 : 1) : 0.48)
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.985 : 1)
    }
}

struct AMIconButton: View {
    let symbol: String
    let title: String
    var selected = false
    var action: () -> Void
    @Environment(\.isEnabled) private var enabled
    var body: some View {
        Button(action: action) {
            Image(systemName: symbol).font(.system(size: 20, weight: .medium))
                .foregroundStyle(selected ? AMPalette.accent : AMPalette.text)
                .frame(minWidth: 44, minHeight: 44).contentShape(Rectangle())
        }.buttonStyle(.plain).opacity(enabled ? 1 : 0.45).accessibilityLabel(title)
    }
}

private struct AMTabActiveKey: EnvironmentKey { static let defaultValue = true }
extension EnvironmentValues {
    var amTabActive: Bool {
        get { self[AMTabActiveKey.self] }
        set { self[AMTabActiveKey.self] = newValue }
    }
}

enum AMRoute: Hashable {
    case track(Track), artist(String), artistCredit(ArtistCredit), playlist(UUID), cloudPlaylist(String, UUID), sharedPlaylist([String])
}

enum AMTab: String, CaseIterable, Identifiable {
    case home, search, favorites, profile
    var id: String { rawValue }
    var title: String {
        switch self { case .home: return "Главная"; case .search: return "Поиск"; case .favorites: return "Любимое"; case .profile: return "Профиль" }
    }
    var symbol: String {
        switch self { case .home: return "house"; case .search: return "magnifyingglass"; case .favorites: return "heart"; case .profile: return "person.crop.circle" }
    }
}

struct AMTabBar: View {
    @Binding var selected: AMTab
    var select: ((AMTab) -> Void)? = nil
    var profileUnread: Int = 0
    @Environment(\.dynamicTypeSize) private var textSize
    var body: some View {
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 4), count: textSize.isAccessibilitySize ? 2 : 4), spacing: 4) {
            ForEach(AMTab.allCases) { tab in
                Button { if let select { select(tab) } else { selected = tab } } label: {
                    VStack(spacing: 3) {
                        HStack(spacing: 3) {
                            Image(systemName: tab.symbol).font(.system(size: 20, weight: selected == tab ? .semibold : .regular))
                            if tab == .profile && profileUnread > 0 {
                                Text(String(min(profileUnread, 50))).font(.caption2.weight(.bold)).monospacedDigit()
                                    .padding(.horizontal, 4).padding(.vertical, 1)
                                    .foregroundStyle(AMPalette.onAccent).background(AMPalette.accent, in: Capsule())
                                    .accessibilityHidden(true)
                            }
                        }
                        Text(tab.title).font(.caption2.weight(.medium)).multilineTextAlignment(.center)
                    }.foregroundStyle(selected == tab ? AMPalette.accent : AMPalette.muted)
                        .frame(maxWidth: .infinity, minHeight: 48)
                        .padding(.vertical, 2)
                        .background(selected == tab ? AMPalette.accent.opacity(0.13) : Color.clear, in: RoundedRectangle(cornerRadius: 16))
                        .contentShape(Rectangle())
                }.buttonStyle(.plain).accessibilityLabel(tab.title)
                    .accessibilityValue(tab == .profile && profileUnread > 0 ? "Новых караоке: \(profileUnread)" : "")
                    .accessibilityAddTraits(selected == tab ? .isSelected : [])
                    .accessibilityIdentifier("am.tab.\(tab.rawValue)")
            }
        }.padding(6).amNavigationSurface()
            .accessibilityElement(children: .contain).accessibilityLabel("Навигация")
            .sensoryFeedback(.selection, trigger: selected)
    }
}

struct AMBrandHeader: View {
    let profile: () -> Void
    var body: some View {
        HStack(spacing: 8) {
            Image("BrandMark").resizable().scaledToFit().frame(width: 32, height: 32).clipShape(RoundedRectangle(cornerRadius: 8)).accessibilityHidden(true)
            Text("ANYMINUS").font(.headline.weight(.black)).tracking(1) + Text(".").font(.headline.weight(.black)).foregroundColor(AMPalette.accent)
            Spacer(minLength: 4)
            if let url = URL(string: "https://t.me/anyminusbot") {
                ShareLink(item: url) { Image(systemName: "square.and.arrow.up").font(.system(size: 20, weight: .medium)).frame(minWidth: 44, minHeight: 44) }.buttonStyle(.plain).accessibilityLabel("Поделиться приложением")
            }
            AMIconButton(symbol: "person.crop.circle", title: "Профиль", action: profile)
        }.accessibilityElement(children: .contain)
    }
}

struct AMSearchField: View {
    @Binding var text: String
    var submitted: () -> Void
    var focusRequest: UUID? = nil
    @FocusState private var focused: Bool
    var body: some View {
        HStack(spacing: 8) {
            Image(systemName: "magnifyingglass").foregroundStyle(AMPalette.muted).accessibilityHidden(true)
            TextField("Название песни или артист", text: $text).font(.body)
                .submitLabel(.search).onSubmit(submitted).autocorrectionDisabled().focused($focused)
                .accessibilityIdentifier("am.search.field")
            if !text.isEmpty { AMIconButton(symbol: "xmark.circle.fill", title: "Очистить поиск") { text = "" } }
        }.padding(.leading, 14).padding(.trailing, 4).frame(minHeight: 48).amCard(radius: 12, padding: 0)
            .onChange(of: focusRequest) { _, value in if value != nil { focused = true } }
    }
}

struct AMFavoriteButton: View {
    let api: API
    let track: Track
    @EnvironmentObject private var library: Library
    @EnvironmentObject private var session: NativeSession
    @EnvironmentObject private var cloud: NativeCloudLibrary
    @State private var feedback = 0
    @State private var failed = false
    var body: some View {
        let signedIn = session.bearer != nil
        let renderedScope = session.version
        let liked = signedIn ? cloud.snapshot(session)?.favorites.contains(track.id) == true : library.contains(track)
        AMIconButton(symbol: liked ? "heart.fill" : "heart", title: liked ? "Убрать из избранного" : "В избранное", selected: liked) {
            guard renderedScope == session.version, signedIn == (session.bearer != nil) else { return }
            if signedIn {
                let scope = renderedScope
                Task {
                    let ok = await cloud.change(api: api, session: session, expectedScope: scope) { $0.toggleFavorite(track.id) }
                    guard scope == session.version else { return }
                    if ok { feedback += 1 } else { failed = true }
                }
            } else { library.toggle(track); feedback += 1 }
        }
        .disabled(!track.valid || (signedIn && !cloud.editable(session)))
        .sensoryFeedback(.selection, trigger: feedback)
        .alert("Медиатека", isPresented: $failed) {
            Button("Обновить") { Task { await cloud.reload(api: api, session: session) } }
            Button("Закрыть", role: .cancel) {}
        } message: { Text(cloud.failure ?? "Не удалось подтвердить изменение медиатеки.") }
    }
}

struct AMMiniPlayer: View {
    let api: API
    let track: Track
    @ObservedObject var player: Player
    let open: () -> Void
    var body: some View {
        VStack(spacing: 3) {
            HStack(spacing: 4) {
                Button(action: open) {
                    HStack(spacing: 8) {
                        Artwork(api: api, track: track, size: 40)
                        VStack(alignment: .leading, spacing: 2) {
                            Text(track.title).font(.subheadline.weight(.semibold)).lineLimit(1)
                            Text(track.artist).font(.caption).foregroundStyle(AMPalette.muted).lineLimit(1)
                        }
                        Spacer(minLength: 0)
                    }.contentShape(Rectangle())
                }.buttonStyle(.plain).accessibilityLabel("Открыть песню: \(track.title)")
                AMFavoriteButton(api: api, track: track)
                Button { player.toggle() } label: {
                    Group {
                        if player.originalBuffering { ProgressView().tint(AMPalette.accent) }
                        else { Image(systemName: player.playingOrWaiting ? "pause.fill" : "play.fill").font(.system(size: 20, weight: .semibold)) }
                    }.frame(width: 44, height: 44).contentShape(Rectangle())
                }.buttonStyle(.plain).accessibilityLabel(player.playingOrWaiting ? "Пауза оригинала" : "Воспроизвести оригинал").disabled(player.recording)
                AMIconButton(symbol: "xmark", title: "Закрыть плеер оригинала") { player.close() }.disabled(player.recording)
            }
            HStack(spacing: 8) {
                Text(time(player.position)).fixedSize()
                Slider(value: Binding(get: { min(player.position, max(0.01, player.duration)) }, set: { player.seek($0) }), in: 0...max(0.01, player.duration)).tint(AMPalette.accent).disabled(player.duration <= 0).accessibilityLabel("Позиция оригинала")
                Text(time(player.duration)).fixedSize()
            }.font(.caption2.monospacedDigit()).foregroundStyle(AMPalette.muted)
            if let error = player.error { Text(error).font(.caption).foregroundStyle(AMPalette.muted) }
        }.padding(.horizontal, 12).padding(.vertical, 4).background(AMPalette.card)
    }
    private func time(_ t: Double) -> String { let seconds = Int(max(0, t.isFinite ? t : 0)); return String(format: "%d:%02d", seconds / 60, seconds % 60) }
}

struct AMGainRow: View {
    let title: String
    let symbol: String
    @Binding var value: Double
    @Binding var muted: Bool
    var body: some View {
        HStack(spacing: 2) {
            AMIconButton(symbol: muted ? "speaker.slash" : symbol, title: muted ? "Включить: \(title)" : "Выключить: \(title)", selected: !muted) { muted.toggle() }
            VStack(alignment: .leading, spacing: 0) {
                HStack(spacing: 6) {
                    ViewThatFits(in: .horizontal) {
                        Text(title).lineLimit(1).fixedSize(horizontal: true, vertical: false)
                        ScrollView(.horizontal, showsIndicators: false) { Text(title).lineLimit(1).fixedSize(horizontal: true, vertical: false) }
                    }
                    Spacer(minLength: 0)
                    Text("\(Int(NativePlayerParity.effectiveVolume(value, muted: muted)))%").monospacedDigit().fixedSize()
                }.font(.caption.weight(.medium)).foregroundStyle(AMPalette.text).accessibilityHidden(true)
                Slider(value: Binding(get: { NativePlayerParity.effectiveVolume(value, muted: muted) }, set: { if !muted { value = $0 } }), in: 0...100, step: 1).tint(AMPalette.accent).disabled(muted)
                    .accessibilityLabel(title).accessibilityValue("\(Int(NativePlayerParity.effectiveVolume(value, muted: muted)))%")
            }
        }
    }
}

struct AMParameterStepper: View {
    let title: String
    @Binding var value: Double
    let bounds: ClosedRange<Double>
    let step: Double
    let format: (Double) -> String
    var body: some View {
        VStack(spacing: 2) {
            Text(title).font(.caption).foregroundStyle(AMPalette.muted)
            HStack(spacing: 0) {
                AMIconButton(symbol: "minus", title: "Уменьшить: \(title)") { value = max(bounds.lowerBound, (value / step - 1).rounded() * step) }.disabled(value <= bounds.lowerBound + 0.0001)
                Text(format(value)).font(.body.weight(.semibold)).monospacedDigit().fixedSize().accessibilityLabel("\(title): \(format(value))")
                AMIconButton(symbol: "plus", title: "Увеличить: \(title)") { value = min(bounds.upperBound, (value / step + 1).rounded() * step) }.disabled(value >= bounds.upperBound - 0.0001)
            }.frame(maxWidth: .infinity)
        }.padding(4).background(AMPalette.raised, in: RoundedRectangle(cornerRadius: 12))
    }
}

struct AMStudioMixer: View {
    @ObservedObject var player: Player
    @Environment(\.dynamicTypeSize) private var typeSize
    @Binding var expanded: Bool
    var coachStep: AMCoachStep? = nil
    private func pitch(_ value: Double) -> String { value > 0 ? "+\(Int(value))" : "\(Int(value))" }
    private func speed(_ value: Double) -> String { String(format: "%.1f×", value) }
    var body: some View {
        VStack(spacing: 8) {
            if expanded {
                VStack(spacing: 8) {
                    AMGainRow(title: "Музыка", symbol: "speaker.wave.2", value: $player.music, muted: $player.musicMuted)
                    if player.hasVocals { AMGainRow(title: "Голос артиста", symbol: "mic", value: $player.vocals, muted: $player.vocalsMuted) }
                }.amCoachHighlight(coachStep == .mixer)
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 8) { pitchControl; speedControl }
                    VStack(spacing: 8) { pitchControl; speedControl }
                }.amCoachHighlight(coachStep == .pitch)
                // No extra reset button: the original keeps the mixer compact.
            }
            HStack(spacing: 6) {
                LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 4), count: typeSize.isAccessibilitySize ? 2 : 4), spacing: 4) {
                    summary("Музыка", "\(Int(player.effectiveMusic))%")
                    summary("Голос артиста", player.hasVocals ? "\(Int(player.effectiveVocals))%" : "—")
                    summary("Тон", pitch(player.pitch)); summary("Скорость", speed(player.speed))
                }

            }
        }.amCard().accessibilityElement(children: .contain).accessibilityLabel("Микшер")
    }
    private var pitchControl: some View { AMParameterStepper(title: "Тональность", value: $player.pitch, bounds: -6...6, step: 1, format: pitch) }
    private var speedControl: some View { AMParameterStepper(title: "Скорость", value: $player.speed, bounds: 0.5...2.0, step: 0.1, format: speed) }
    private func summary(_ name: String, _ value: String) -> some View {
        VStack(spacing: 3) {
            Text(name).font(.caption2).foregroundStyle(AMPalette.muted)
            Text(value).font(.caption.weight(.semibold)).monospacedDigit().foregroundStyle(AMPalette.text)
        }.frame(maxWidth: .infinity).accessibilityElement(children: .combine)
    }
}

// Public covers only. No account data, media stems or credentials are cached.
@MainActor final class AMArtworkCache {
    private final class Entry {
        let image: UIImage
        let expires: Date
        init(_ image: UIImage) { self.image = image; expires = Date().addingTimeInterval(600) }
    }
    static let shared = AMArtworkCache()
    private let cache = NSCache<NSString, Entry>()
    private init() { cache.totalCostLimit = 16 * 1024 * 1024; cache.countLimit = 128 }
    func thumbnail(api: API, track: Track, pixels: Int) async throws -> UIImage? {
        guard let url = api.artwork(track) else { return nil }
        return try await thumbnail(url: url, pixels: pixels) { try await api.artworkBytes(track) }
    }
    func thumbnail(api: API, artist: ArtistCredit, pixels: Int) async throws -> UIImage? {
        guard let url = api.artistArtwork(artist) else { return nil }
        return try await thumbnail(url: url, pixels: pixels) { try await api.artistArtworkBytes(artist) }
    }
    private func thumbnail(url: URL, pixels: Int, load: () async throws -> Data) async throws -> UIImage? {
        let bucket = [128, 256, 512, 1024].first { $0 >= pixels } ?? 1024
        let key = "\(url.absoluteString)|\(bucket)" as NSString
        if let entry = cache.object(forKey: key), entry.expires > Date() { return entry.image }
        let bytes = try await load()
        let cgImage = await Task.detached(priority: .utility) { () -> CGImage? in
            guard let source = CGImageSourceCreateWithData(bytes as CFData, [kCGImageSourceShouldCache: false] as CFDictionary) else { return nil }
            return CGImageSourceCreateThumbnailAtIndex(source, 0, [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true, kCGImageSourceThumbnailMaxPixelSize: bucket, kCGImageSourceShouldCacheImmediately: true] as CFDictionary)
        }.value
        try Task.checkCancellation()
        guard let cgImage else { return nil }
        let image = UIImage(cgImage: cgImage)
        cache.setObject(Entry(image), forKey: key, cost: cgImage.bytesPerRow * cgImage.height)
        return image
    }
}


// The original share surface asks whether to include current settings/time;
// neither option is pre-selected and nothing private is serialized.
struct AMSharePayload: Identifiable {
    enum Subject { case song(Track), artist(String, String?), playlist(String, [String]) }
    let id = UUID()
    let subject: Subject
    var playback: NativeSharePlayback? = nil
    var time: Int? = nil
    var promotional = false
    var title: String { switch subject { case .song: return "Поделиться песней"; case .artist: return "Поделиться артистом"; case .playlist: return "Поделиться подборкой" } }
    func url(includePlayback: Bool, includeTime: Bool) -> URL? {
        switch subject {
        case .song(let track): return NativeShareLink.track(track.id, playback: includePlayback ? playback : nil, time: includeTime ? time : nil)
        case .artist(let name, let id): return NativeShareLink.artist(name, id: id)
        case .playlist(_, let ids): return NativeShareLink.playlist(ids)
        }
    }
}
struct AMShareButton<Label: View>: View {
    let api: API
    let payload: () -> AMSharePayload
    let label: () -> Label
    @State private var presented: AMSharePayload?
    init(api: API, payload: @escaping () -> AMSharePayload, @ViewBuilder label: @escaping () -> Label) { self.api = api; self.payload = payload; self.label = label }
    var body: some View {
        Button { presented = payload() } label: { label() }
            .sheet(item: $presented) { item in AMShareSheet(api: api, item: item) }
    }
}
struct AMShareSheet: View {
    let api: API
    let item: AMSharePayload
    @Environment(\.dismiss) private var dismiss
    @State private var includePlayback = false
    @State private var includeTime = false
    @State private var copied = false
    private var url: URL? { item.url(includePlayback: includePlayback, includeTime: includeTime) }
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                HStack { Text(item.title).font(.title2.bold()); Spacer(); AMIconButton(symbol: "xmark", title: "Закрыть") { dismiss() } }
                preview
                if item.promotional {
                    Text("Пригласите друзей спеть эту песню в AnyMinus. Отправляется только ссылка, без записи и личных данных.").font(.subheadline).foregroundStyle(AMPalette.muted)
                    Text("Обычная ссылка без статистики приглашений.").font(.caption).foregroundStyle(AMPalette.muted)
                }
                if let playback = item.playback {
                    Toggle(isOn: $includePlayback) {
                        VStack(alignment: .leading, spacing: 4) {
                            Text("Передать настройки воспроизведения").font(.subheadline.weight(.semibold))
                            Text(includePlayback ? "Музыка \(playback.musicMuted ? 0 : playback.music)% · Голос \(playback.vocalsMuted ? 0 : playback.vocals)% · Тональность \(playback.pitch > 0 ? "+" : "")\(playback.pitch) · \(String(format: "%.1f", playback.speed))×" : "Громкость аудиодорожек, тональность и скорость").font(.caption).foregroundStyle(AMPalette.muted)
                        }
                    }.amCard(padding: 10)
                }
                if let time = item.time {
                    Toggle(isOn: $includeTime) {
                        VStack(alignment: .leading, spacing: 4) {
                            Text("Передать таймкод песни").font(.subheadline.weight(.semibold))
                            Text("Начать воспроизведение с \(time / 60):\(String(format: "%02d", time % 60))").font(.caption).foregroundStyle(AMPalette.muted)
                        }
                    }.amCard(padding: 10)
                }
                if let url {
                    VStack(alignment: .leading, spacing: 5) {
                        Text("Ссылка для отправки").font(.caption).foregroundStyle(AMPalette.muted)
                        Text(url.absoluteString).font(.footnote).lineLimit(3).textSelection(.enabled)
                    }.frame(maxWidth: .infinity, alignment: .leading).amCard()
                    Button { UIPasteboard.general.string = url.absoluteString; copied = true } label: { Label(copied ? "Ссылка скопирована" : "Копировать ссылку", systemImage: copied ? "checkmark" : "doc.on.doc").frame(maxWidth: .infinity) }.buttonStyle(AMActionStyle(kind: .secondary))
                    ShareLink(item: url) { Label("Отправить…", systemImage: "square.and.arrow.up").frame(maxWidth: .infinity) }.buttonStyle(AMActionStyle())
                } else {
                    if case .playlist = item.subject { Text("Подборка слишком длинная, пуста или содержит недоступные песни. Поделитесь меньшим списком уникальных песен.").font(.footnote).foregroundStyle(AMPalette.muted) }
                    else { Text("Не удалось сформировать ссылку").font(.footnote).foregroundStyle(AMPalette.muted) }
                }
            }.padding(16).frame(maxWidth: 540).frame(maxWidth: .infinity)
        }.amScreen().presentationDragIndicator(.visible)
            .onChange(of: includePlayback) { _, _ in copied = false }
            .onChange(of: includeTime) { _, _ in copied = false }
    }
    @ViewBuilder private var preview: some View {
        switch item.subject {
        case .song(let track):
            if item.promotional {
                VStack(spacing: 14) {
                    HStack { Text("ANYMINUS").font(.headline.weight(.black)).tracking(1) + Text(".").foregroundColor(AMPalette.accent); Spacer(); Text("KARAOKE").font(.caption.weight(.semibold)).foregroundStyle(AMPalette.muted) }
                    Artwork(api: api, track: track, size: 160)
                    Text(track.title).font(.title2.bold()).multilineTextAlignment(.center)
                    Text(track.artist).font(.subheadline).foregroundStyle(AMPalette.muted).multilineTextAlignment(.center)
                }.frame(maxWidth: .infinity).amCard(padding: 16)
            } else {
                HStack(spacing: 12) { Artwork(api: api, track: track, size: 76); VStack(alignment: .leading, spacing: 4) { Text(track.title).font(.headline); Text(track.artist).font(.subheadline).foregroundStyle(AMPalette.muted) }; Spacer(minLength: 0) }.amCard()
            }
        case .artist(let name, let id):
            HStack(spacing: 12) { AMArtistPortrait(api: api, artist: id.map { ArtistCredit(author_id: $0, name: name) }, size: 76); VStack(alignment: .leading, spacing: 4) { Text(name).font(.headline); Text("Артист").font(.subheadline).foregroundStyle(AMPalette.muted) }; Spacer(minLength: 0) }.amCard()
        case .playlist(let name, let ids):
            HStack(spacing: 12) { Image(systemName: "music.note.list").font(.title).foregroundStyle(AMPalette.accent).frame(width: 76, height: 76).background(AMPalette.raised, in: RoundedRectangle(cornerRadius: 12)); VStack(alignment: .leading, spacing: 4) { Text(name).font(.headline); Text("Треков: \(ids.count)").font(.subheadline).foregroundStyle(AMPalette.muted) }; Spacer(minLength: 0) }.amCard()
        }
    }
}


extension View {
    func amCoachHighlight(_ active: Bool) -> some View {
        overlay {
            if active { RoundedRectangle(cornerRadius: 10).strokeBorder(AMPalette.accent, lineWidth: 2).allowsHitTesting(false).accessibilityHidden(true) }
        }
    }
}
struct AMPlayerCoachPanel: View {
    let step: AMCoachStep
    let index: Int
    let count: Int
    let back: () -> Void
    let next: () -> Void
    let close: () -> Void
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text("Подсказки плеера · \(index + 1)/\(count)").font(.caption).foregroundStyle(AMPalette.muted)
                Spacer(minLength: 0)
                AMIconButton(symbol: "xmark", title: "Закрыть подсказки", action: close)
            }
            Text(step.title).font(.headline)
            Text(step.message).font(.subheadline).foregroundStyle(AMPalette.muted).fixedSize(horizontal: false, vertical: true)
            HStack(spacing: 4) {
                ForEach(0..<count, id: \.self) { i in Circle().fill(i == index ? AMPalette.accent : AMPalette.border).frame(width: 6, height: 6) }
            }.accessibilityHidden(true)
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 8) { actions }
                VStack(alignment: .leading, spacing: 8) { actions }
            }
        }.amCard(padding: 12).accessibilityElement(children: .contain).accessibilityLabel("Подсказки плеера")
    }
    @ViewBuilder private var actions: some View {
        if index > 0 { AMIconButton(symbol: "chevron.left", title: "Предыдущая подсказка", action: back) }
        Button("Пропустить обучение", action: close).buttonStyle(AMActionStyle(kind: .plain))
        Button(index == count - 1 ? "Завершить обучение" : "Далее", action: next).buttonStyle(AMActionStyle())
    }
}
