import Foundation
import WebKit

/// Hands the game's files to the web view, from the `game` folder that the build copies into the app.
final class GameFiles: NSObject, WKURLSchemeHandler {
    static let scheme = "firehouse"
    static let start = URL(string: "firehouse://game/index.html")!

    private let folder = Bundle.main.bundleURL.appendingPathComponent("game", isDirectory: true).standardizedFileURL

    private let types = [
        "html": "text/html; charset=utf-8", "css": "text/css; charset=utf-8", "js": "text/javascript; charset=utf-8",
        "jpg": "image/jpeg", "png": "image/png", "woff2": "font/woff2",
    ]

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, let file = file(for: url), let data = try? Data(contentsOf: file),
              let reply = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: [
                  "Content-Type": types[file.pathExtension] ?? "application/octet-stream",
                  "Content-Length": String(data.count),
                  "Access-Control-Allow-Origin": "*",
              ])
        else {
            task.didFailWithError(URLError(.fileDoesNotExist))
            return
        }
        task.didReceive(reply)
        task.didReceive(data)
        task.didFinish()
    }

    // Every file is sent in one go, so there is never anything left to stop.
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}

    private func file(for url: URL) -> URL? {
        let file = folder.appendingPathComponent(url.path).standardizedFileURL
        return file.path.hasPrefix(folder.path + "/") ? file : nil
    }
}
