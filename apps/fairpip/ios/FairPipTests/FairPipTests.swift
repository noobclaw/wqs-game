import XCTest
@testable import FairPip

final class FairPipTests: XCTestCase {
    private let root = Bundle.main.bundleURL.appendingPathComponent("www", isDirectory: true)

    private func resolve(_ address: String) throws -> URL? {
        let url = try XCTUnwrap(URL(string: address))
        return OfflineFiles.file(for: url, root: root)
    }

    func testPackagedHomeAndScripts() throws {
        for name in ["index.html", "i18n.js", "style.css", "coast.svg"] {
            let url = try XCTUnwrap(resolve("fairpip://local/" + name))
            XCTAssertEqual(url.lastPathComponent, name)
            XCTAssertFalse(try Data(contentsOf: url).isEmpty)
        }
    }
    func testRejectsTraversal() throws {
        for path in ["../index.html", "sub/../../index.html", "%2e%2e/secret.js",
                     "..%2Fsecret.js", "%252e%252e%252fsecret.js", "..%5Csecret.js"] {
            XCTAssertNil(try resolve("fairpip://local/" + path), path)
        }
    }
    func testRejectsOtherOriginsAndFileTypes() throws {
        for address in ["fairpip://other/app.js", "https://local/app.js", "fairpip://local/Info.plist"] {
            XCTAssertNil(try resolve(address))
        }
    }
    func testPermanentUnlock() {
        XCTAssertTrue(Unlock.valid("com.wqs.fairpip.full_unlock", revoked: nil))
    }
    func testUnrelatedProductIsNotAnUnlock() {
        XCTAssertFalse(Unlock.valid("com.wqs.fairpip.full_unlock.extra", revoked: nil))
    }
    func testRevokedPurchaseIsNotAnUnlock() {
        XCTAssertFalse(Unlock.valid(Unlock.sku, revoked: Date(timeIntervalSince1970: 1)))
    }
}
