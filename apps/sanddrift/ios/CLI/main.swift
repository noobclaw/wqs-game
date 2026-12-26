// Standalone checks for Command Line Tools installations without XCTest.
import Foundation
let now = Date(timeIntervalSince1970: 4_000_000)
let day = 86_400.0
func gate(_ days: Double, _ runs: Int, _ cooldown: Double?) -> Bool {
    ReviewPromptGate(installed: now.addingTimeInterval(-day * days), runs: runs,
                     previous: cooldown.map { now.addingTimeInterval(-day * $0) }).allows(now)
}
precondition(!gate(2, 5, nil) && !gate(3, 4, nil) && gate(3, 5, nil))
precondition(!gate(33, 6, 29) && gate(33, 6, 30))
precondition(Rules.entitled("com.wqs.sanddrift.full_unlock", verified: true, revoked: false))
precondition(!Rules.entitled(Rules.product, verified: false, revoked: false))
precondition(!Rules.entitled(Rules.product, verified: true, revoked: true))
precondition(Rules.privacy.absoluteString == "https://bigpump.cc/privacy/")
let root = URL(fileURLWithPath: "Resources/www", isDirectory: true)
precondition(Rules.asset(URL(string: "sanddrift://app/../Info.plist")!, root: root) == nil)
let url = Rules.asset(URL(string: "sanddrift://app/index.html")!, root: root)!
let html = try String(contentsOf: url, encoding: .utf8)
precondition(html.contains("type=\"module\"") && html.contains("./app.js"))
print("Swift CLI: review, entitlement, privacy, isolated assets OK")
