import SwiftUI

@main
struct AnyMinusApp: App {
    private let client = CatalogClient(origin: (Bundle.main.object(forInfoDictionaryKey: "AnyMinusAPIOrigin") as? String).flatMap { URL(string: $0) })
    var body: some Scene {
        WindowGroup {
            TabView {
                NavigationStack {
                    CatalogScreen(client: client, searching: false)
                }
                .tabItem { Label("Каталог", systemImage: "music.note.list") }
                NavigationStack {
                    CatalogScreen(client: client, searching: true)
                }
                .tabItem { Label("Поиск", systemImage: "magnifyingglass") }
            }
        }
    }
}

struct CatalogScreen: View {
    let client: CatalogClient
    let searching: Bool
    @State private var query = ""
    @State private var items: [CatalogTrack] = []
    @State private var loading = false
    @State private var error: String?
    @State private var cursor: String?
    @State private var seed = UUID().uuidString.lowercased()
    @State private var usedCursors = Set<String>()
    @State private var catalogOnly = false
    @State private var generation = UUID()
    @State private var displayedQuery = ""
    private var trimmed: String { query.trimmingCharacters(in: .whitespacesAndNewlines) }

    var body: some View {
        List {
            if searching && trimmed.utf16.count < 2 {
                ContentUnavailableView("Найдите песню", systemImage: "magnifyingglass", description: Text("Введите название или исполнителя."))
            } else if searching && trimmed.utf16.count > 200 {
                ContentUnavailableView("Слишком длинный запрос", systemImage: "magnifyingglass", description: Text("Введите не более 200 символов."))
            } else if searching && displayedQuery != trimmed {
                ProgressView("Поиск…")
            } else {
                if catalogOnly { Text("Поиск только по готовому каталогу").font(.footnote).foregroundStyle(.secondary) }
                if loading && items.isEmpty { ProgressView("Загрузка…") }
                if let error {
                    Section {
                        Text(error).foregroundStyle(.secondary)
                        Button("Повторить") { Task { await load(reset: items.isEmpty) } }
                            .disabled(loading)
                    }
                }
                if !loading && error == nil && items.isEmpty {
                    ContentUnavailableView("Песни не найдены", systemImage: "music.note")
                }
                ForEach(items) { track in
                    VStack(alignment: .leading, spacing: 4) {
                        Text(track.title).font(.body)
                        Text(track.artist).font(.subheadline).foregroundStyle(.secondary)
                    }
                    .accessibilityElement(children: .combine)
                }
                if !searching && cursor != nil {
                    Button {
                        Task { await load(reset: false) }
                    } label: {
                        if loading { ProgressView() } else { Text("Загрузить ещё") }
                    }.disabled(loading)
                }
            }
        }
        .navigationTitle(searching ? "Поиск" : "AnyMinus")
        .modifier(SearchModifier(enabled: searching, query: $query))
        .refreshable { await load(reset: true) }
        .task(id: searching ? trimmed : "") {
            if searching {
                do { try await Task.sleep(nanoseconds: 350_000_000) } catch { return }
            }
            await load(reset: true)
        }
    }

    @MainActor private func load(reset: Bool) async {
        if !reset && (loading || cursor == nil) { return }
        let requestID = UUID()
        generation = requestID
        let requestedQuery = trimmed
        let requestedCursor = reset ? nil : cursor
        if reset {
            displayedQuery = requestedQuery
            items = []; cursor = nil; usedCursors = []; catalogOnly = false
            seed = UUID().uuidString.lowercased()
        }
        error = nil
        guard !searching || (2...200).contains(requestedQuery.utf16.count) else { loading = false; return }
        loading = true
        defer { if generation == requestID { loading = false } }
        do {
            let page = try await client.load(search: searching ? requestedQuery : nil, cursor: requestedCursor,
                                             seed: searching ? nil : seed)
            guard !Task.isCancelled, generation == requestID, !searching || requestedQuery == trimmed else { return }
            var seen = Set(items.map(\.id))
            items += page.validItems.filter { seen.insert($0.id).inserted }
            if let requestedCursor { usedCursors.insert(requestedCursor) }
            cursor = page.nextCursor.flatMap { CatalogContract.validID($0) && !usedCursors.contains($0) ? $0 : nil }
            catalogOnly = page.catalogOnly == true
        } catch {
            guard !Task.isCancelled, generation == requestID, !searching || requestedQuery == trimmed else { return }
            self.error = (error as? CatalogError)?.errorDescription ?? "Не удалось подключиться к каталогу."
        }
    }
}

private struct SearchModifier: ViewModifier {
    let enabled: Bool
    @Binding var query: String
    func body(content: Content) -> some View {
        if enabled { content.searchable(text: $query, prompt: "Песня или исполнитель") }
        else { content }
    }
}
