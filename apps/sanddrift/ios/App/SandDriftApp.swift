import SwiftUI
import WebKit
import AVFAudio
import StoreKit

@main
struct SandDriftApp: App {
    nonisolated static func configureAudio() throws {
        try AVAudioSession.sharedInstance().setCategory(.ambient)
    }
    init() { try? Self.configureAudio() }
    var body: some Scene {
        WindowGroup { Browser().ignoresSafeArea().preferredColorScheme(.dark) }
    }
}

final class Assets: NSObject, WKURLSchemeHandler {
    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let root = Bundle.main.resourceURL?.appendingPathComponent("www"),
              let url = task.request.url, let file = Rules.asset(url, root: root),
              let mime = ["html":"text/html", "css":"text/css", "js":"text/javascript",
                          "png":"image/png"][file.pathExtension],
              let data = try? Data(contentsOf: file) else {
            task.didFailWithError(URLError(.fileDoesNotExist))
            return
        }
        task.didReceive(URLResponse(url: url, mimeType: mime, expectedContentLength: data.count,
                                    textEncodingName: mime == "image/png" ? nil : "utf-8"))
        task.didReceive(data)
        task.didFinish()
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

struct Browser: UIViewRepresentable {
    @Environment(\.scenePhase) var phase
    func makeCoordinator() -> Bridge { Bridge() }
    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.mediaTypesRequiringUserActionForPlayback = []
        config.setURLSchemeHandler(Assets(), forURLScheme: "sanddrift")
        config.userContentController.add(context.coordinator, name: "sanddrift")
        if let value = UserDefaults.standard.string(forKey: "offlineProgress"),
           let json = try? JSONEncoder().encode(value), let encoded = String(data: json, encoding: .utf8) {
            config.userContentController.addUserScript(WKUserScript(
                source: "window.sandProgress = " + encoded, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        let view = WKWebView(frame: .zero, configuration: config)
        view.isOpaque = false
        view.backgroundColor = .black
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.scrollView.bounces = false
        view.navigationDelegate = context.coordinator
        context.coordinator.view = view
        context.coordinator.observe()
        view.load(URLRequest(url: URL(string: "sanddrift://app/index.html")!))
        return view
    }
    func updateUIView(_ view: WKWebView, context: Context) {
        view.evaluateJavaScript("window.sandActive?.(\(phase == .active))")
    }
    static func dismantleUIView(_ view: WKWebView, coordinator: Bridge) {
        coordinator.listener?.cancel()
        view.configuration.userContentController.removeScriptMessageHandler(forName: "sanddrift")
    }
}

@MainActor
final class Bridge: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
    weak var view: WKWebView?
    var listener: Task<Void, Never>?
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let url = action.request.url
        decisionHandler(url?.scheme == "sanddrift" && url?.host == "app" ? .allow : .cancel)
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, message.frameInfo.request.url?.host == "app",
              let body = message.body as? [String:String], let action = body["action"] else { return }
        let data = body["data"] ?? ""
        switch action {
        case "save":
            guard data.utf8.count <= 16384 else { return }
            UserDefaults.standard.set(data, forKey: "offlineProgress")
        case "light", "medium":
            UIImpactFeedbackGenerator(style: action == "light" ? .light : .medium).impactOccurred()
        case "privacy": UIApplication.shared.open(Rules.privacy)
        case "share":
            guard let raw = Data(base64Encoded: data), let image = UIImage(data: raw),
                  let view, let host = view.window?.rootViewController else { return }
            let sheet = UIActivityViewController(activityItems: [image], applicationActivities: nil)
            sheet.popoverPresentationController?.sourceView = view
            sheet.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
            host.present(sheet, animated: true)
        case "review":
            guard let scene = view?.window?.windowScene,
                  let values = try? JSONDecoder().decode([String:Double].self, from: Data(data.utf8)),
                  let installed = values["installed"], let count = values["runs"] else { return }
            let gate = ReviewPromptGate(installed: Date(timeIntervalSince1970: installed / 1000),
                                        runs: Int(count), previous: values["previous"].map { Date(timeIntervalSince1970: $0 / 1000) })
            if gate.allows(Date()) { SKStoreReviewController.requestReview(in: scene) }
        case "price", "purchase", "restore", "status": Task { await store(action) }
        default: break
        }
    }

    private func send(_ payload: [String:Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: payload),
              let json = String(data: data, encoding: .utf8) else { return }
        view?.evaluateJavaScript("window.sandStore?.(\(json))")
    }
    private func valid(_ tx: StoreKit.Transaction) -> Bool {
        Rules.entitled(tx.productID, verified: tx.productType == .nonConsumable, revoked: tx.revocationDate != nil)
    }
    func observe() {
        listener = Task { [weak self] in
            for await case .verified(let tx) in StoreKit.Transaction.updates where tx.productID == Rules.product {
                guard let self else { return }
                self.send(["product": Rules.product, "verified": self.valid(tx), "revoked": !self.valid(tx), "update": true])
                await tx.finish()
            }
        }
    }
    private func store(_ action: String) async {
        do {
            if action == "status" || action == "restore" {
                if action == "restore" { try await AppStore.sync() }
                var owned = false
                for await case .verified(let tx) in StoreKit.Transaction.currentEntitlements where valid(tx) { owned = true }
                var reply: [String:Any] = ["product": Rules.product, "verified": owned, "revoked": !owned, "update": action == "status"]
                if !owned && action == "restore" { reply["error"] = "none" }
                send(reply)
                return
            }
            guard let item = try await Product.products(for: [Rules.product]).first, item.type == .nonConsumable else {
                send(["error":"offline"]); return
            }
            if action == "price" { send(["price":item.displayPrice]); return }
            switch try await item.purchase() {
            case .success(.verified(let tx)) where valid(tx):
                send(["product":Rules.product,"verified":true])
                await tx.finish()
            case .pending: send(["error":"pending"])
            case .userCancelled: send(["cancelled":true])
            default: send(["error":"offline"])
            }
        } catch { send(["error":"offline"]) }
    }
}
