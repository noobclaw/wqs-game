import UIKit
import StoreKit
import WebKit
import AVFoundation

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        try? AVAudioSession.sharedInstance().setCategory(.ambient, options: [.mixWithOthers])
        let window = UIWindow(frame: UIScreen.main.bounds)
        window.rootViewController = TableController()
        self.window = window
        window.makeKeyAndVisible()
        return true
    }
}

final class OfflineFiles: NSObject, WKURLSchemeHandler {
    private var stoppedTasks = Set<ObjectIdentifier>()
    private let root = Bundle.main.bundleURL.appendingPathComponent("www", isDirectory: true).standardizedFileURL
    private let types = ["html":"text/html", "js":"application/javascript", "css":"text/css", "svg":"image/svg+xml"]
    static func file(for url: URL, root: URL) -> URL? {
        guard url.scheme == "fairpip", url.host == "local",
              url.user == nil, url.password == nil, url.port == nil else { return nil }
        // The web bundle is flat. Reject nested, encoded and double-encoded separators.
        let name = String(url.path.drop(while: { $0 == "/" }))
        guard name.range(of: #"^[a-z0-9]+\.(html|js|css|svg)\z"#, options: .regularExpression) != nil else { return nil }
        let file = root.appendingPathComponent(name).standardizedFileURL.resolvingSymlinksInPath()
        guard file.path.hasPrefix(root.resolvingSymlinksInPath().path + "/") else { return nil }
        return file
    }
    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        let id = ObjectIdentifier(task)
        stoppedTasks.remove(id)
        DispatchQueue.main.async { [self] in
            defer { stoppedTasks.remove(id) }
            guard !stoppedTasks.contains(id) else { return }
            guard let url = task.request.url, let file = Self.file(for: url, root: root) else {
                task.didFailWithError(URLError(.badURL))
                return
            }
            guard let mime = types[file.pathExtension], let bytes = try? Data(contentsOf: file) else {
                task.didFailWithError(URLError(.fileDoesNotExist))
                return
            }
            let text = mime.hasPrefix("text/") || mime == "application/javascript" || mime == "image/svg+xml"
            let response = URLResponse(url: url, mimeType: mime, expectedContentLength: bytes.count,
                                       textEncodingName: text ? "utf-8" : nil)
            task.didReceive(response)
            guard !stoppedTasks.contains(id) else { return }
            task.didReceive(bytes)
            if !stoppedTasks.contains(id) { task.didFinish() }
        }
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {
        stoppedTasks.insert(ObjectIdentifier(task))
    }
}

enum Unlock {
    static let sku = "com.wqs.fairpip.full_unlock"
    static func valid(_ productID: String, revoked: Date?) -> Bool {
        productID == sku && revoked == nil
    }
}

@MainActor
final class TableController: UIViewController, WKUIDelegate, WKNavigationDelegate, WKScriptMessageHandler {
    private var web: WKWebView!
    private let sku = Unlock.sku
    private let privacy = "https://bigpump.cc/privacy/"
    private var item: Product?
    private var lastPhase = ""
    private var observing: Task<Void, Never>?
    private var activePurchase = false
    private var owned: Bool {
        get { UserDefaults.standard.bool(forKey: sku) }
        set { UserDefaults.standard.set(newValue, forKey: sku) }
    }
    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }
    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 35/255, green: 20/255, blue: 14/255, alpha: 1)
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(OfflineFiles(), forURLScheme: "fairpip")
        config.mediaTypesRequiringUserActionForPlayback = []
        config.userContentController.add(self, name: "fairpip")
        web = WKWebView(frame: UIScreen.main.bounds, configuration: config)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.isOpaque = false
        web.backgroundColor = .clear
        web.scrollView.backgroundColor = .clear
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.scrollView.isScrollEnabled = false
        web.uiDelegate = self
        web.navigationDelegate = self
        view.addSubview(web)
        web.load(URLRequest(url: URL(string:"fairpip://local/index.html")!))
        observing = Task { [weak self] in
            for await event in Transaction.updates {
                guard let self, case .verified(let tx) = event, tx.productID == self.sku else { continue }
                self.owned = Unlock.valid(tx.productID, revoked: tx.revocationDate)
                self.report("")
                await tx.finish()
            }
        }
        NotificationCenter.default.addObserver(self, selector: #selector(refresh), name: UIApplication.didBecomeActiveNotification, object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(pause), name: UIApplication.didEnterBackgroundNotification, object: nil)
    }
    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        web.frame = view.bounds
    }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        web.evaluateJavaScript("window.fairResize?.()")
    }
    @objc private func pause() { web.evaluateJavaScript("window.fairActive?.(false)") }
    @objc private func refresh() {
        web.evaluateJavaScript("window.fairActive?.(true)")
        Task { await check(); report("products") }
    }
    private func check() async {
        defer { if owned { lastPhase = "" } }
        for await case .verified(let tx) in Transaction.currentEntitlements where tx.productID == sku {
            owned = Unlock.valid(tx.productID, revoked: tx.revocationDate)
            return
        }
        if case .verified(let tx)? = await Transaction.latest(for: sku) {
            owned = Unlock.valid(tx.productID, revoked: tx.revocationDate)
        } else { owned = false }
    }
    private func report(_ phase: String) {
        if phase != "products" { lastPhase = phase }
        let message = phase == "products" && !lastPhase.isEmpty ? lastPhase : phase
        let args: [Any] = [message, item?.displayPrice ?? "", owned]
        guard let data = try? JSONSerialization.data(withJSONObject: args), let payload = String(data: data, encoding: .utf8) else { return }
        web.evaluateJavaScript("window.fairStore?.(...\(payload))")
    }
    private func store(_ action: String) async {
        if action == "products" {
            if lastPhase != "pending" { lastPhase = "" }
            report("products")
            await check()
            if let fetched = try? await Product.products(for: [sku]).first { item = fetched }
            report("products")
            return
        }
        guard !activePurchase else { return }
        activePurchase = true
        defer { activePurchase = false }
        report("pending")
        do {
            if action == "restore" {
                try await AppStore.sync()
                await check()
                report(owned ? "" : "empty")
                return
            }
            if item == nil { item = try await Product.products(for: [sku]).first }
            guard let product = item else { report("unavailable"); return }
            switch try await product.purchase() {
            case .success(.verified(let tx)) where Unlock.valid(tx.productID, revoked: tx.revocationDate):
                owned = true
                report("")
                await tx.finish()
            case .pending: report("pending")
            case .userCancelled: report("")
            default: report("unavailable")
            }
        } catch { report("unavailable") }
    }
    private func external(_ url: URL?) {
        if let url, url.absoluteString == privacy { UIApplication.shared.open(url) }
    }
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        external(navigationAction.request.url)
        return nil
    }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let url = action.request.url
        if url?.scheme == "fairpip", url?.host == "local" { decisionHandler(.allow) }
        else { external(url); decisionHandler(.cancel) }
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, message.frameInfo.request.url?.scheme == "fairpip",
              let body = message.body as? [String:String], let action = body["action"] else { return }
        switch action {
        case "buy","restore","products": Task { await store(action) }
        case "privacy": external(URL(string: privacy))
        case "review":
            if let scene = view.window?.windowScene { AppStore.requestReview(in: scene) }
        case "share":
            guard let input = body["data"], let data = Data(base64Encoded: input), let image = UIImage(data: data) else { return }
            let vc = UIActivityViewController(activityItems: [image], applicationActivities: nil)
            vc.popoverPresentationController?.sourceView = view
            vc.popoverPresentationController?.sourceRect = CGRect(x:view.bounds.midX,y:view.bounds.midY,width:1,height:1)
            present(vc, animated: true)
        default: break
        }
    }
}
