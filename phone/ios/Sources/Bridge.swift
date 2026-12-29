import LocalAuthentication
import WebKit

extension Shell: WKScriptMessageHandlerWithReply {
  func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage, replyHandler: @escaping (Any?, String?) -> Void) {
    // Every frame and window sees the name; only the page itself is heard.
    guard message.webView === web, ours(message.frameInfo), let ask = Ask(message.body) else { return replyHandler(nil, "no") }
    spoken = true
    let answer = { (why: String?) in replyHandler(ask.answer(why), nil) }
    switch ask.name {
    case "ready": ready(); answer(nil)
    case "buzz": answer(buzz(ask["kind"]) ? nil : "unknown")
    case "face": face(ask["why"] ?? "Merrymen", answer)
    case "share": answer(share(ask) ? nil : "no")
    default: answer("unknown")
    }
  }

  private func buzz(_ kind: String?) -> Bool {
    switch kind {
    case "tap": UIImpactFeedbackGenerator(style: .light).impactOccurred()
    case "good": UINotificationFeedbackGenerator().notificationOccurred(.success)
    case "bad": UINotificationFeedbackGenerator().notificationOccurred(.error)
    default: return false
    }
    return true
  }

  private func face(_ why: String, _ answer: @escaping (String?) -> Void) {
    let lock = LAContext()
    var missing: NSError?
    guard lock.canEvaluatePolicy(.deviceOwnerAuthentication, error: &missing) else {
      return answer(missing?.code == LAError.passcodeNotSet.rawValue ? "none" : "no")
    }
    lock.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: String(why.prefix(120))) { known, _ in
      DispatchQueue.main.async { answer(known ? nil : "no") }
    }
  }

  private func share(_ ask: Ask) -> Bool {
    var things: [Any] = []
    if ask["picture"] != nil {
      guard let picture = ask.picture.flatMap(UIImage.init(data:)) else { return false }
      things.append(picture)
    }
    if let text = ask["text"] ?? ask["title"] { things.append(Words(text: text, title: ask["title"])) }
    if ask["url"] != nil {
      guard let link = ask.link else { return false }
      things.append(link)
    }
    return offer(things)
  }
}

/// The title is for apps that have a line for it, such as mail.
private final class Words: NSObject, UIActivityItemSource {
  let text: String, title: String?
  init(text: String, title: String?) { self.text = text; self.title = title }
  func activityViewControllerPlaceholderItem(_ sheet: UIActivityViewController) -> Any { text }
  func activityViewController(_ sheet: UIActivityViewController, itemForActivityType type: UIActivity.ActivityType?) -> Any? { text }
  func activityViewController(_ sheet: UIActivityViewController, subjectForActivityType type: UIActivity.ActivityType?) -> String { title ?? "" }
}
