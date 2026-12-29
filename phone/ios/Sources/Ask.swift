import Foundation

/// One question of the page and its answer, as phone/README.md has them.
struct Ask {
  let name: String
  private let id: Any
  private let with: [String: Any]

  init?(_ body: Any) {
    guard let text = body as? String, let with = try? JSONSerialization.jsonObject(with: Data(text.utf8)) as? [String: Any], let name = with["ask"] as? String else { return nil }
    self.name = name
    self.with = with
    id = with["id"].flatMap { $0 is NSNumber || $0 is String ? $0 : nil } ?? NSNull()
  }

  subscript(_ key: String) -> String? {
    guard let text = (with[key] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines), !text.isEmpty else { return nil }
    return text
  }

  /// `why` nil means it went well.
  func answer(_ why: String?) -> String {
    var out: [String: Any] = ["id": id, "ok": why == nil]
    out["why"] = why
    return String(decoding: try! JSONSerialization.data(withJSONObject: out, options: .sortedKeys), as: UTF8.self)
  }

  var link: URL? { self["url"].flatMap(URL.init(string:)).flatMap { $0.scheme == "https" && $0.host != nil ? $0 : nil } }

  /// A PNG of at most 3 MB.
  var picture: Data? {
    let head = "data:image/png;base64,"
    guard let text = self["picture"], text.hasPrefix(head), let data = Data(base64Encoded: String(text.dropFirst(head.count))),
          data.count <= 3 * 1024 * 1024, data.starts(with: [0x89, 0x50, 0x4E, 0x47]) else { return nil }
    return data
  }
}
