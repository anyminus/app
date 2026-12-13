import Foundation

struct CatalogTrack: Decodable, Identifiable, Hashable {
    let providerTrackId: String
    let title: String
    let artist: String
    let pairOperationId: String?
    let karaokeAvailable: Bool?
    var id: String { providerTrackId }
    var isValid: Bool {
        CatalogContract.validID(id) && !title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty &&
        !artist.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }
}
struct CatalogPage: Decodable {
    let items: [CatalogTrack]
    let nextCursor: String?
    let catalogOnly: Bool?
    var validItems: [CatalogTrack] {
        var seen = Set<String>()
        return items.filter { $0.isValid && seen.insert($0.id).inserted }
    }
}

enum CatalogError: LocalizedError {
    case configuration, invalidQuery, invalidResponse, tooLarge, http(Int)
    var errorDescription: String? {
        switch self {
        case .configuration: return "Сервер каталога не настроен."
        case .invalidQuery: return "Введите от 2 до 200 символов."
        case .invalidResponse: return "Не удалось прочитать ответ каталога."
        case .tooLarge: return "Ответ каталога слишком большой."
        case .http(429): return "Слишком много запросов. Повторите позже."
        case .http: return "Каталог временно недоступен."
        }
    }
}

enum CatalogContract {
    static func validID(_ value: String) -> Bool {
        (1...20).contains(value.utf8.count) && value.utf8.allSatisfy { (48...57).contains($0) }
    }
    static func url(origin: URL, search: String? = nil, cursor: String? = nil, seed: String? = nil) throws -> URL {
        guard var parts = URLComponents(url: origin, resolvingAgainstBaseURL: false),
              parts.scheme == "https", parts.host != nil, parts.user == nil, parts.password == nil,
              parts.query == nil, parts.fragment == nil, parts.path.isEmpty || parts.path == "/" else {
            throw CatalogError.configuration
        }
        if let search {
            let query = search.trimmingCharacters(in: .whitespacesAndNewlines)
            guard (2...200).contains(query.utf16.count), cursor == nil, seed == nil else { throw CatalogError.invalidQuery }
            parts.path = "/demo/search"
            parts.queryItems = [URLQueryItem(name: "q", value: query), URLQueryItem(name: "limit", value: "15")]
        } else {
            parts.path = "/demo/catalog"
            parts.queryItems = [URLQueryItem(name: "limit", value: "100")]
            if let seed { parts.queryItems?.append(URLQueryItem(name: "seed", value: seed)) }
            if let cursor {
                guard validID(cursor) else { throw CatalogError.invalidResponse }
                parts.queryItems?.append(URLQueryItem(name: "cursor", value: cursor))
            }
        }
        guard let url = parts.url else { throw CatalogError.configuration }
        return url
    }
}

private final class NoRedirect: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}

final class CatalogClient {
    private let origin: URL?
    private let session: URLSession
    init(origin: URL?) {
        self.origin = origin
        let config = URLSessionConfiguration.ephemeral
        config.timeoutIntervalForRequest = 12
        config.timeoutIntervalForResource = 20
        config.httpShouldSetCookies = false
        config.httpCookieStorage = nil
        config.urlCache = nil
        session = URLSession(configuration: config, delegate: NoRedirect(), delegateQueue: nil)
    }
    deinit { session.invalidateAndCancel() }
    func load(search: String? = nil, cursor: String? = nil, seed: String? = nil) async throws -> CatalogPage {
        guard let origin else { throw CatalogError.configuration }
        let url = try CatalogContract.url(origin: origin, search: search, cursor: cursor, seed: seed)
        var request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData)
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        let (bytes, response) = try await session.bytes(for: request)
        guard let http = response as? HTTPURLResponse else { throw CatalogError.invalidResponse }
        guard http.statusCode == 200 else { throw CatalogError.http(http.statusCode) }
        guard http.mimeType == "application/json" else { throw CatalogError.invalidResponse }
        let limit = 2 * 1024 * 1024
        guard response.expectedContentLength <= Int64(limit) else { throw CatalogError.tooLarge }
        var data = Data()
        for try await byte in bytes {
            guard data.count < limit else { throw CatalogError.tooLarge }
            data.append(byte)
        }
        try Task.checkCancellation()
        do {
            let page = try JSONDecoder().decode(CatalogPage.self, from: data)
            guard page.items.count <= (search == nil ? 100 : 15) else { throw CatalogError.invalidResponse }
            return page
        } catch { throw CatalogError.invalidResponse }
    }
}
