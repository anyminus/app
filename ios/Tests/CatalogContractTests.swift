import XCTest
@testable import AnyMinus

final class CatalogContractTests: XCTestCase {
    func testSearchUsesEncodedQueryAndBoundedLimit() throws {
        let origin = try XCTUnwrap(URL(string: "https://example.test"))
        let url = try CatalogContract.url(origin: origin, search: "  A & Б  ")
        let parts = try XCTUnwrap(URLComponents(url: url, resolvingAgainstBaseURL: false))
        XCTAssertEqual(parts.path, "/demo/search")
        XCTAssertEqual(parts.queryItems, [.init(name: "q", value: "A & Б"), .init(name: "limit", value: "15")])
    }
    func testRejectsUnsafeOriginAndCursor() throws {
        XCTAssertThrowsError(try CatalogContract.url(origin: XCTUnwrap(URL(string: "http://example.test"))))
        XCTAssertThrowsError(try CatalogContract.url(origin: XCTUnwrap(URL(string: "https://example.test/path"))))
        XCTAssertThrowsError(try CatalogContract.url(origin: XCTUnwrap(URL(string: "https://example.test")), cursor: "../x"))
        XCTAssertThrowsError(try CatalogContract.url(origin: XCTUnwrap(URL(string: "https://example.test")), search: "a"))
    }
    func testCatalogPaginationRetainsSeed() throws {
        let url = try CatalogContract.url(origin: XCTUnwrap(URL(string: "https://example.test")), cursor: "123", seed: "test-seed")
        let parts = try XCTUnwrap(URLComponents(url: url, resolvingAgainstBaseURL: false))
        XCTAssertEqual(parts.path, "/demo/catalog")
        XCTAssertEqual(parts.queryItems, [.init(name: "limit", value: "100"), .init(name: "seed", value: "test-seed"), .init(name: "cursor", value: "123")])
    }
    func testFiltersInvalidAndDuplicateIDs() throws {
        let data = Data("""
        {"items":[{"providerTrackId":"1","title":"Test","artist":"Fixture"},{"providerTrackId":"1","title":"Duplicate","artist":"Fixture"},{"providerTrackId":"../","title":"Invalid","artist":"Fixture"}],"nextCursor":null}
        """.utf8)
        let page = try JSONDecoder().decode(CatalogPage.self, from: data)
        XCTAssertEqual(page.validItems.map(\.id), ["1"])
    }
}
