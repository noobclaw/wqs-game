import Foundation

enum Rules {
    static let product = "com.wqs.sanddrift.full_unlock"
    static let privacy = URL(string: "https://bigpump.cc/privacy/")!
    static func entitled(_ id: String, verified: Bool, revoked: Bool) -> Bool {
        id == product && verified && !revoked
    }
    static func asset(_ url: URL, root: URL) -> URL? {
        guard url.scheme == "sanddrift", url.host == "app",
              let path = url.path.removingPercentEncoding, !path.contains("..") else { return nil }
        let file = root.appendingPathComponent(path == "/" ? "index.html" : path).standardizedFileURL
        return file.path.hasPrefix(root.standardizedFileURL.path + "/") ? file : nil
    }
}

struct ReviewPromptGate {
    let installed: Date
    let runs: Int
    let previous: Date?
    func allows(_ now: Date) -> Bool {
        runs >= 5 && now.timeIntervalSince(installed) >= 3 * 86400 &&
            (previous.map { now.timeIntervalSince($0) >= 30 * 86400 } ?? true)
    }
}
