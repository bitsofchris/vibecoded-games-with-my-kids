import SwiftUI
import WebKit

/// Shows the game. It is the same game as on the website, played from files inside the app: no internet is needed.
struct GameView: UIViewRepresentable {
    func makeCoordinator() -> Keeper { Keeper() }

    func makeUIView(context: Context) -> WKWebView {
        let setup = WKWebViewConfiguration()
        setup.setURLSchemeHandler(GameFiles(), forURLScheme: GameFiles.scheme)
        setup.mediaTypesRequiringUserActionForPlayback = []
        setup.allowsInlineMediaPlayback = true
        setup.userContentController.add(context.coordinator, name: "save")
        context.coordinator.handBackSave(to: setup.userContentController)

        let view = WKWebView(frame: .zero, configuration: setup)
        view.navigationDelegate = context.coordinator
        view.isOpaque = false
        view.backgroundColor = .clear
        view.allowsLinkPreview = false
        view.scrollView.isScrollEnabled = false
        view.scrollView.bounces = false
        view.scrollView.contentInsetAdjustmentBehavior = .never
        #if DEBUG
        if #available(iOS 16.4, *) { view.isInspectable = true }
        #endif
        view.load(URLRequest(url: GameFiles.start))
        return view
    }

    func updateUIView(_ view: WKWebView, context: Context) {}
}

/// Keeps a second copy of the save. iOS may clear what a web page stores; this copy stays as long as the app does.
final class Keeper: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
    private let key = "firehouse.save"

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let text = message.body as? String, isObject(text) else { return }
        UserDefaults.standard.set(text, forKey: key)
    }

    /// The game reads `SAVED` when its own copy is gone (js/core.js).
    func handBackSave(to controller: WKUserContentController) {
        controller.removeAllUserScripts()
        guard let text = UserDefaults.standard.string(forKey: key), isObject(text) else { return }
        controller.addUserScript(WKUserScript(source: "self.SAVED = \(text);", injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }

    private func isObject(_ text: String) -> Bool {
        (try? JSONSerialization.jsonObject(with: Data(text.utf8))) is [String: Any]
    }

    /// The game never leaves its own files.
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        action.request.url?.scheme == GameFiles.scheme ? .allow : .cancel
    }

    /// iOS stopped the page to free memory: start it again. Everything up to the last call is saved.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        handBackSave(to: webView.configuration.userContentController)
        webView.load(URLRequest(url: GameFiles.start))
    }
}
