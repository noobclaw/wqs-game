import SwiftUI
import WebKit
import StoreKit
import AVFoundation

enum Workshop {
    static let product = "com.wqs.pocketrewind.full_unlock"
    static let privacy = URL(string: "https://bigpump.cc/privacy/")!
    static let home = URL(string: "pocketrewind://app/index.html")!
    static let audio = AVAudioSession.Category.ambient
    static func grants(_ id: String, verified: Bool, revoked: Bool) -> Bool {
        id == product && verified && !revoked
    }
    static func resource(_ url: URL) -> URL? {
        guard url.scheme == "pocketrewind", url.host == "app",
              let root = Bundle.main.resourceURL?.appendingPathComponent("www") else { return nil }
        let file = root.appendingPathComponent(url.path == "/" ? "index.html" : url.path).standardizedFileURL
        guard file.path.hasPrefix(root.path + "/"),
              ["html", "css", "js", "png"].contains(file.pathExtension) else { return nil }
        return file
    }
}

struct ReviewPromptGate {
    static func allowed(now: Double, installed: Double, count: Int, last: Double?) -> Bool {
        let day = 86400.0
        return count >= 3 && now - installed >= 3 * day && (last.map { now - $0 >= 30 * day } ?? true)
    }
}

final class AssetHandler: NSObject, WKURLSchemeHandler {
    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, let file = Workshop.resource(url),
              let data = try? Data(contentsOf: file, options: .mappedIfSafe) else {
            task.didFailWithError(URLError(.fileDoesNotExist))
            return
        }
        let mime = ["html": "text/html", "css": "text/css", "js": "text/javascript", "png": "image/png"]
        let headers = ["Content-Type": mime[file.pathExtension]!, "Access-Control-Allow-Origin": "*",
                       "Content-Length": String(data.count)]
        guard let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: headers) else {
            task.didFailWithError(URLError(.badServerResponse))
            return
        }
        task.didReceive(response)
        task.didReceive(data)
        task.didFinish()
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

@MainActor
final class Bridge: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
    weak var view: WKWebView?
    private var watch: Task<Void, Never>?
    func observe() {
        watch = Task { [weak self] in
            for await update in StoreKit.Transaction.updates {
                guard case .verified(let tx) = update, tx.productID == Workshop.product else { continue }
                await self?.accept(tx)
            }
        }
    }
    deinit { watch?.cancel() }
    func emit(_ status: String, _ value: String = "") {
        view?.callAsyncJavaScript("window.workshopEvent?.(status,id,value)",
             arguments: ["status":status, "id":Workshop.product, "value":value], in: nil, in: .page, completionHandler: nil)
    }
    private func accept(_ tx: StoreKit.Transaction) async {
        let valid = Workshop.grants(tx.productID, verified: true, revoked: tx.revocationDate != nil)
        emit(valid ? "verified" : "revoked")
        await tx.finish()
    }
    private func store(_ action: String) async {
        do {
            if action == "sync" || action == "restore" {
                if action == "restore" { try await AppStore.sync() }
                for await item in StoreKit.Transaction.currentEntitlements {
                    if case .verified(let tx) = item, Workshop.grants(tx.productID, verified: true, revoked: tx.revocationDate != nil) {
                        emit("restored")
                        return
                    }
                }
                emit("revoked")
                if action == "restore" { emit("none") }
                return
            }
            guard let item = try await Product.products(for: [Workshop.product]).first, item.type == .nonConsumable else {
                if action == "buy" { emit("offline") }
                return
            }
            if action == "price" { emit("price", item.displayPrice); return }
            switch try await item.purchase() {
            case .success(.verified(let tx)): await accept(tx)
            case .userCancelled: emit("cancelled")
            case .pending: emit("pending")
            default: emit("error")
            }
        } catch {
            if action != "price" { emit("offline") }
        }
    }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, view?.url == Workshop.home,
              let body = message.body as? [String:String], let action = body["action"], let value = body["value"] else { return }
        switch action {
        case "buy", "restore", "sync", "price":
            guard action == "price" || value == Workshop.product else { return }
            Task { await store(action) }
        case "privacy": UIApplication.shared.open(Workshop.privacy)
        case "haptic":
            if value == "alive" { UINotificationFeedbackGenerator().notificationOccurred(.success) }
            else { UIImpactFeedbackGenerator(style: .light).impactOccurred() }
        case "share":
            guard let data = Data(base64Encoded: value), let image = UIImage(data: data),
                  let root = view?.window?.rootViewController else { return }
            let sheet = UIActivityViewController(activityItems: [image], applicationActivities: nil)
            sheet.popoverPresentationController?.sourceView = root.view
            sheet.popoverPresentationController?.sourceRect = CGRect(x: root.view.bounds.midX, y: root.view.bounds.midY, width: 1, height: 1)
            root.present(sheet, animated: true)
        case "review":
            let prefs = UserDefaults.standard
            let now = Date().timeIntervalSince1970
            guard let scene = view?.window?.windowScene, scene.activationState == .foregroundActive,
                  let stats = try? JSONDecoder().decode([String:Double].self, from: Data(value.utf8)),
                  ReviewPromptGate.allowed(now: now, installed: prefs.double(forKey: "installed"),
                    count: Int(stats["devices"] ?? 0), last: prefs.object(forKey: "review") as? Double) else { return }
            prefs.set(now, forKey: "review")
            SKStoreReviewController.requestReview(in: scene)
        default: break
        }
    }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        decisionHandler(action.request.url == Workshop.home ? .allow : .cancel)
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }
}

struct Workbench: UIViewRepresentable {
    @Environment(\.scenePhase) var phase
    func makeCoordinator() -> Bridge { Bridge() }
    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(AssetHandler(), forURLScheme: "pocketrewind")
        config.userContentController.add(context.coordinator, name: "workshop")
        let view = WKWebView(frame: .zero, configuration: config)
        view.isOpaque = false
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.scrollView.bounces = false
        view.navigationDelegate = context.coordinator
        context.coordinator.view = view
        context.coordinator.observe()
        view.load(URLRequest(url: Workshop.home))
        return view
    }
    func updateUIView(_ view: WKWebView, context: Context) {
        view.evaluateJavaScript("window.workshopPause?.(\(phase != .active))")
    }
}

@main
struct PocketRewindApp: App {
    init() {
        if UserDefaults.standard.object(forKey: "installed") == nil {
            UserDefaults.standard.set(Date().timeIntervalSince1970, forKey: "installed")
        }
        try? AVAudioSession.sharedInstance().setCategory(Workshop.audio)
    }
    var body: some Scene { WindowGroup { Workbench().ignoresSafeArea().preferredColorScheme(.dark) } }
}
