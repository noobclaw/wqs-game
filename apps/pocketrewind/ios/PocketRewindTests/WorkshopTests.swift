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
    func testAssets() throws {
        let file = try XCTUnwrap(Workshop.resource(Workshop.home))
        XCTAssertTrue(try String(contentsOf: file, encoding: .utf8).contains("app.js"))
        XCTAssertTrue(FileManager.default.fileExists(atPath: file.deletingLastPathComponent().appendingPathComponent("assets/open.png").path))
        XCTAssertNil(Workshop.resource(Workshop.privacy))
        XCTAssertNil(Workshop.resource(URL(string: "pocketrewind://app/../Info.plist")!))
    }
}
