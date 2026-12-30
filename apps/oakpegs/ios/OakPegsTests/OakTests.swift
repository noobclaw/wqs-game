import XCTest
@testable import OakPegs

final class OakTests: XCTestCase {
    func testVerified() { XCTAssertTrue(Unlock.valid(Unlock.sku, verified: true, revoked: false)) }
    func testRevoked() { XCTAssertFalse(Unlock.valid(Unlock.sku, verified: true, revoked: true)) }
    func testForged() { XCTAssertFalse(Unlock.valid(Unlock.sku, verified: false, revoked: false)) }
    func testOtherProduct() { XCTAssertFalse(Unlock.valid("unknown", verified: true, revoked: false)) }
    func testFiles() {
        let base = URL(fileURLWithPath: "/app/www/")
        XCTAssertNil(Files.file(URL(string:"oak://local/")!, root: base))
        XCTAssertEqual(Files.file(URL(string:"oak://local///style.css")!, root: base)?.path, "/app/www/style.css")
        XCTAssertNil(Files.file(URL(string:"oak://local/../bad")!, root: base))
        XCTAssertEqual(Files.file(URL(string:"oak://local/index.html")!,root: base)?.path, "/app/www/index.html")
    }
}
