#if TRYOUT
import UniformTypeIdentifiers
import WebKit

/// The finished pages that lie in the app. The policy they are sent with lets them ask nobody but this.
final class Pages: NSObject, WKURLSchemeHandler {
  private let folder: URL
  init(folder: URL) { self.folder = folder.standardizedFileURL }

  func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
    let url = task.request.url!, file = folder.appending(path: url.path).standardizedFileURL
    guard file.path.hasPrefix(folder.path + "/"), let data = try? Data(contentsOf: file, options: .mappedIfSafe) else {
      task.didReceive(HTTPURLResponse(url: url, statusCode: 404, httpVersion: nil, headerFields: nil)!)
      return task.didFinish()
    }
    task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: nil, headerFields: [
      "Content-Type": UTType(filenameExtension: file.pathExtension)?.preferredMIMEType ?? "application/octet-stream",
      "Content-Length": "\(data.count)",
      "Content-Security-Policy": "default-src \(url.scheme!): data: blob: 'unsafe-inline' 'unsafe-eval'",
    ])!)
    task.didReceive(data)
    task.didFinish()
  }

  func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}
#endif
