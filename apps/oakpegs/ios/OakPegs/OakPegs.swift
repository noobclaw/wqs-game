import SwiftUI
import AVFoundation
import WebKit
import StoreKit

@main struct OakPegsApp: App {
    init() {
        let session = AVAudioSession.sharedInstance()
        do {
            try session.setCategory(.ambient, options: [.mixWithOthers])
            try session.setActive(true)
        } catch {
            NSLog("Oak Pegs audio session unavailable: %@", error.localizedDescription)
        }
    }
    var body: some Scene {
        WindowGroup {
            TableView()
                .background(Color(red: 0.063, green: 0.176, blue: 0.137))
                .ignoresSafeArea()
                .preferredColorScheme(.dark)
                .statusBarHidden(true)
        }
    }
}

final class Files: NSObject, WKURLSchemeHandler {
    private var stoppedTasks = Set<ObjectIdentifier>()
    private var active = Set<ObjectIdentifier>()
    static func file(_ url: URL, root: URL) -> URL? {
        let base = root.standardizedFileURL
        let rel = url.path.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        guard url.scheme == "oak", url.host == "local", !rel.isEmpty else { return nil }
        let candidate = base.appendingPathComponent(rel).standardizedFileURL
        guard candidate.path.hasPrefix(base.path + "/") else { return nil }
        return candidate
    }
    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        let id = ObjectIdentifier(task)
        guard let url = task.request.url, let root = Bundle.main.resourceURL,
              let file = Self.file(url, root: root.appendingPathComponent("www")) else {
            task.didFailWithError(URLError(.badURL))
            return
        }
        active.insert(id)
        DispatchQueue.global(qos: .userInitiated).async {
            let data = try? Data(contentsOf: file)
            DispatchQueue.main.async { [self] in
                defer { active.remove(id); stoppedTasks.remove(id) }
                guard !stoppedTasks.contains(id) else { return }
                guard let data else { task.didFailWithError(URLError(.fileDoesNotExist)); return }
                let mime = ["js":"application/javascript", "html":"text/html", "css":"text/css", "png":"image/png"][file.pathExtension] ?? "application/octet-stream"
                let text = ["js","html","css"].contains(file.pathExtension)
                let response = URLResponse(url: url, mimeType: mime, expectedContentLength: data.count,
                                           textEncodingName: text ? "utf-8" : nil)
                task.didReceive(response)
                if !stoppedTasks.contains(id) { task.didReceive(data) }
                if !stoppedTasks.contains(id) { task.didFinish() }
            }
        }
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {
        let id = ObjectIdentifier(task)
        if active.contains(id) { stoppedTasks.insert(id) }
    }
}

enum Unlock {
    static let sku = "com.wqs.oakpegs.full_unlock"
    static func valid(_ product: String, verified: Bool, revoked: Bool) -> Bool {
        verified && !revoked && product == sku
    }
}

@MainActor final class Host: NSObject, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate {
    weak var web: WKWebView?
    var updates: Task<Void, Never>?
    var lastPhase: ScenePhase?
    var lastSize: CGSize?
    private var lastOwned: Bool?
    private var requestID = 0
    var transacting = false
    var retries = 0
    let home = URL(string: "oak://local/index.html")!
    let privacy = "https://bigpump.cc/privacy/"
    func begin(_ view: WKWebView) {
        web = view
        view.navigationDelegate = self
        view.uiDelegate = self
        updates = Task { [weak self] in
            for await result in StoreKit.Transaction.updates {
                if case .verified(let tx) = result, tx.productID == Unlock.sku {
                    await self?.refresh()
                    await tx.finish()
                }
            }
        }
        view.load(URLRequest(url: home))
    }
    func send(_ status: String, _ owned: Bool? = nil, price: String? = nil) {
        var payload: [String: Any] = ["product": Unlock.sku, "status":status]
        if let owned { lastOwned = owned; payload["owned"] = owned }
        if let price { payload["price"] = price }
        guard let json = try? JSONSerialization.data(withJSONObject: payload),
              let text = String(data: json, encoding: .utf8) else { return }
        web?.evaluateJavaScript("window.oakStore?.(\(text))")
    }
    func refresh(restoring: Bool = false, initial: Bool = false) async {
        let id = requestID
        var owned = false
        for await entry in StoreKit.Transaction.currentEntitlements {
            if case .verified(let tx) = entry,
               Unlock.valid(tx.productID, verified: true, revoked: tx.revocationDate != nil) { owned = true }
        }
        guard id == requestID, restoring || initial || lastOwned != owned else { return }
        send(restoring && !owned ? "empty" : "", owned)
    }
    func store(_ action: String) async {
        let payment = action != "products"
        if transacting { send("pending"); return }
        requestID += 1
        let id = requestID
        if payment { transacting = true }
        defer { if payment { transacting = false } }
        do {
            if action == "restore" {
                try await AppStore.sync()
                await refresh(restoring: true)
                return
            }
            if action == "products" { await refresh(initial: true) }
            guard id == requestID else { return }
            let products = try await Product.products(for: [Unlock.sku])
            guard id == requestID else { return }
            guard let product = products.first,
                  product.type == .nonConsumable else { send("offline"); return }
            if action == "products" { send(transacting ? "pending" : "", price: product.displayPrice); return }
            switch try await product.purchase() {
            case .success(.verified(let tx)):
                let valid = Unlock.valid(tx.productID, verified: true, revoked: tx.revocationDate != nil)
                send("", valid)
                if valid { await tx.finish() }
            case .pending: send("pending")
            case .userCancelled: send("")
            default: send("offline")
            }
        } catch { if id == requestID { send("offline") } }
    }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, message.frameInfo.request.url == home,
              let str = message.body as? String, let raw = str.data(using: .utf8),
              let body = try? JSONDecoder().decode([String:String].self, from: raw),
              body["product"] == Unlock.sku, let action = body["action"] else { return }
        switch action {
        case "products", "buy", "restore": Task { await store(action) }
        case "review":
            if let scene = web?.window?.windowScene {
                if #available(iOS 18.0, *) { AppStore.requestReview(in: scene) }
                else { SKStoreReviewController.requestReview(in: scene) }
            }
        case "haptic": UIImpactFeedbackGenerator(style: .light).impactOccurred()
        case "share":
            guard let data = body["data"].flatMap({ Data(base64Encoded: $0) }),
                  let image = UIImage(data: data), let view = web else { return }
            let vc = UIActivityViewController(activityItems: [image], applicationActivities: nil)
            vc.popoverPresentationController?.sourceView = view
            vc.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX,y: view.bounds.midY,width: 1,height: 1)
            view.window?.rootViewController?.present(vc, animated: true)
        default: break
        }
    }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let url = action.request.url
        if url?.absoluteString == privacy, action.targetFrame != nil, let url { UIApplication.shared.open(url) }
        decisionHandler(url == home || (url?.absoluteString == privacy && action.targetFrame == nil) ? .allow : .cancel)
    }
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url, url.absoluteString == privacy { UIApplication.shared.open(url) }
        return nil
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { retry() }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        if (error as NSError).code != NSURLErrorCancelled { retry() }
    }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        retries = 0
        webView.evaluateJavaScript("window.oakResize?.()")
    }
    @objc func retry() {
        guard let web else { return }
        if retries < 3 { retries += 1; web.load(URLRequest(url: home)); return }
        let button = UIButton(type: .system)
        button.setTitle("↻", for: .normal)
        button.frame = web.bounds
        button.addAction(UIAction { [weak self, weak button] _ in
            button?.removeFromSuperview(); self?.retries = 0; self?.retry()
        }, for: .touchUpInside)
        web.addSubview(button)
    }
}

struct TableView: UIViewRepresentable {
    @Environment(\.scenePhase) var phase
    func makeCoordinator() -> Host { Host() }
    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(Files(), forURLScheme: "oak")
        config.mediaTypesRequiringUserActionForPlayback = []
        config.userContentController.add(context.coordinator, name: "oak")
        let view = WKWebView(frame: UIScreen.main.bounds, configuration: config)
        view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.isOpaque = false
        view.backgroundColor = .clear
        view.scrollView.backgroundColor = .clear
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.scrollView.bounces = false
        context.coordinator.begin(view)
        return view
    }
    func updateUIView(_ view: WKWebView, context: Context) {
        let host = context.coordinator
        let previous = host.lastPhase
        if host.lastSize != view.bounds.size || (phase == .active && previous != .active) {
            host.lastSize = view.bounds.size
            view.evaluateJavaScript("window.oakResize?.()")
        }
        guard previous != phase else { return }
        host.lastPhase = phase
        view.evaluateJavaScript("window.oakLifecycle?.(\(phase == .active))")
        if previous != nil && phase == .active { Task { await host.refresh() } }
    }
    static func dismantleUIView(_ view: WKWebView, coordinator: Host) {
        coordinator.updates?.cancel()
        view.configuration.userContentController.removeScriptMessageHandler(forName: "oak")
    }
}
