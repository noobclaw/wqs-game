import XCTest
import AVFoundation
@testable import PocketRewind

final class WorkshopTests: XCTestCase {
    func testEntitlement() {
        let id = "com.wqs.pocketrewind.full_unlock"
        XCTAssertTrue(Workshop.grants(id, verified: true, revoked: false))
        XCTAssertFalse(Workshop.grants(id, verified: false, revoked: false))
        XCTAssertFalse(Workshop.grants(id, verified: true, revoked: true))
        XCTAssertFalse(Workshop.grants("invalid", verified: true, revoked: false))
    }
    func testPolicyAndAudio() {
        XCTAssertEqual(Workshop.audio, .ambient)
        XCTAssertEqual(AVAudioSession.sharedInstance().category, .ambient)
        XCTAssertEqual(Workshop.privacy.absoluteString, "https://bigpump.cc/privacy/")
        XCTAssertEqual(Bundle.main.bundleIdentifier, "com.wqs.pocketrewind")
    }
    func testReviewPromptGate() {
        let day = 86400.0
        XCTAssertFalse(ReviewPromptGate.allowed(now: 3*day-1, installed: 0, count: 3, last: nil))
        XCTAssertFalse(ReviewPromptGate.allowed(now: 3*day, installed: 0, count: 2, last: nil))
        XCTAssertTrue(ReviewPromptGate.allowed(now: 3*day, installed: 0, count: 3, last: nil))
        XCTAssertFalse(ReviewPromptGate.allowed(now: 33*day-1, installed: 0, count: 3, last: 3*day))
        XCTAssertTrue(ReviewPromptGate.allowed(now: 33*day, installed: 0, count: 3, last: 3*day))
    }
    func testStandardizedResourcePaths() throws {
        let root = try XCTUnwrap(Bundle.main.resourceURL).appendingPathComponent("www").standardizedFileURL
        // Exercise a noncanonical bundle path even on simulators without the /var alias.
        let alias = URL(fileURLWithPath: "/var/mobile/Containers/Bundle/Application/Test.app/tmp/../")
        let expected = alias.appendingPathComponent("www/index.html").standardizedFileURL
        XCTAssertEqual(Workshop.resource(Workshop.home, bundleURL: alias)?.path, expected.path)
        for path in ["", "/", "///", "/index.html"] {
            let url = try XCTUnwrap(URL(string: "pocketrewind://app" + path))
            XCTAssertEqual(Workshop.resource(url)?.path, root.appendingPathComponent("index.html").path)
        }
        for path in ["app.js", "shop.css", "engine/audio.js", "assets/mat.png"] {
            let url = try XCTUnwrap(URL(string: "pocketrewind://app//" + path + "?v=4"))
            let file = try XCTUnwrap(Workshop.resource(url))
            XCTAssertEqual(file.path, root.appendingPathComponent(path).path)
            XCTAssertTrue(FileManager.default.isReadableFile(atPath: file.path))
        }
        for path in ["../outside.js", "%2e%2e/www-copy/app.js", "assets/../../escape.png", "tests/audio.test.mjs"] {
            XCTAssertNil(Workshop.resource(URL(string: "pocketrewind://app/" + path)!))
        }
    }
    func testAssets() throws {
        let file = try XCTUnwrap(Workshop.resource(Workshop.home))
        XCTAssertTrue(try String(contentsOf: file, encoding: .utf8).contains("app.js"))
        XCTAssertTrue(FileManager.default.fileExists(atPath: file.deletingLastPathComponent().appendingPathComponent("assets/open.png").path))
        XCTAssertNil(Workshop.resource(Workshop.privacy))
        XCTAssertNil(Workshop.resource(URL(string: "pocketrewind://app/../Info.plist")!))
    }
}
