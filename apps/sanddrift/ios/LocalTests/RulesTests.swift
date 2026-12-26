import Foundation
import Testing
@testable import SandDrift

struct RulesTests {
    @Test func entitlement() {
        #expect(Rules.entitled("com.wqs.sanddrift.full_unlock", verified: true, revoked: false))
        #expect(!Rules.entitled(Rules.product, verified: false, revoked: false))
        #expect(!Rules.entitled(Rules.product, verified: true, revoked: true))
        #expect(!Rules.entitled("other", verified: true, revoked: false))
    }
    @Test func reviewPromptGate() {
        let now = Date(timeIntervalSince1970: 4000000)
        let three = now.addingTimeInterval(-259200)
        #expect(!ReviewPromptGate(installed: three, runs: 4, previous: nil).allows(now))
        #expect(!ReviewPromptGate(installed: three, runs: 5, previous: nil).allows(now.addingTimeInterval(-1)))
        #expect(ReviewPromptGate(installed: three, runs: 5, previous: nil).allows(now))
        #expect(!ReviewPromptGate(installed: three, runs: 5, previous: now).allows(now.addingTimeInterval(2591999)))
        #expect(ReviewPromptGate(installed: three, runs: 5, previous: now).allows(now.addingTimeInterval(2592000)))
    }
    @Test func isolation() throws {
        let root = URL(fileURLWithPath: "/www")
        #expect(Rules.privacy.absoluteString == "https://bigpump.cc/privacy/")
        #expect(Rules.asset(URL(string: "sanddrift://other/index.html")!, root: root) == nil)
        #expect(Rules.asset(URL(string: "sanddrift://app/../Info.plist")!, root: root) == nil)
        #expect(Rules.asset(URL(string: "sanddrift://app/engine/audio.js")!, root: root)?.path == "/www/engine/audio.js")
    }
}
