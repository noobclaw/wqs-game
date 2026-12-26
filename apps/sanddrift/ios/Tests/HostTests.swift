import XCTest
import AVFAudio
@testable import SandDrift

final class HostTests: XCTestCase {
    func testAudioAndAssets() throws {
        try SandDriftApp.configureAudio()
        XCTAssertEqual(AVAudioSession.sharedInstance().category, AVAudioSession.Category.ambient)
        let root = try XCTUnwrap(Bundle.main.resourceURL).appendingPathComponent("www")
        let page = try String(contentsOf: root.appendingPathComponent("index.html"), encoding: .utf8)
        XCTAssertTrue(page.contains("type=\"module\""))
        XCTAssertTrue(page.contains("./app.js"))
        XCTAssertTrue(FileManager.default.fileExists(atPath: root.appendingPathComponent("engine/sandEngine.js").path))
    }
}
