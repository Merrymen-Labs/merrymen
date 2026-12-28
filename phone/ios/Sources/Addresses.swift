import Foundation

/// Where an address goes. No UIKit in here: Tests/ runs it on a Mac.
struct Addresses {
  enum Place: Equatable {
    case here
    /// The page sends its owner to X to sign in. The state is what the return has to bring back.
    case x(state: String)
    /// The phone's browser, or the app the address belongs to.
    case out
    case nowhere
  }

  let start: URL
  /// The try-out goes nowhere but its own pages.
  let alone: Bool

  static let app = Addresses(start: URL(string: "https://app.merrymen.dev/")!, alone: false)
  static let tryout = Addresses(start: URL(string: "tryout://app/index.html")!, alone: true)

  /// Where a sign-in with X comes back: an address of ours, which the system hands only to the app that our website names.
  /// A scheme of the app's own would do for any app on the phone that writes it on its sign.
  static let returnHost = "app.merrymen.dev", returnPath = "/auth/ios"
  static func returns(_ url: URL) -> Bool { app.ours(url) && url.path == returnPath }

  /// Wallets, Telegram, mail and telephone, the same as on Android.
  private static let apps: Set = [
    "wc", "metamask", "phantom", "solflare", "backpack", "rainbow", "trust", "cbwallet", "okx", "zerion", "uniswap", "argent", "safe",
    "tg", "mailto", "tel", "sms",
  ]
  private static let keys = ["privy_oauth_code", "privy_oauth_state", "privy_oauth_provider"]

  func ours(scheme: String?, host: String?, port: Int?) -> Bool {
    scheme == start.scheme && host == start.host && (port ?? 0 == 0 || port == 443)
  }

  func ours(_ url: URL?) -> Bool {
    guard let url, url.user == nil, url.password == nil else { return false }
    return ours(scheme: url.scheme, host: url.host, port: url.port)
  }

  /// `from` is the page the view shows now.
  func place(of url: URL, from: URL?, mainFrame: Bool) -> Place {
    let scheme = url.scheme?.lowercased() ?? ""
    if ours(url) || scheme == "about" { return .here }
    if !mainFrame { return ["blob", "data"].contains(scheme) || (scheme == "https" && !alone) ? .here : .nowhere }
    if alone || url.user != nil || url.password != nil { return .nowhere }
    if Self.apps.contains(scheme) { return ours(from) ? .out : .nowhere }
    guard scheme == "https" || scheme == "http" else { return .nowhere }
    if Self.isPrivy(url) { return .here }
    // Once X stands in the view (see Shell.leave) its own pages stay there until it sends the owner back.
    if Self.isX(url), Self.isX(from) || Self.isPrivy(from) { return .here }
    if let state = Self.xState(url) { return .x(state: state) }
    // An agent's own X account is connected in here, because its way back needs the session of this view.
    if ours(Self.askedOfX(url)?.first { $0.name == "redirect_uri" }?.value.flatMap(URL.init(string:))) { return .here }
    return .out
  }

  /// The return of a sign-in with X, on the page where Privy began it. Nil for anything but the three values and the state that was sent.
  func resume(_ returned: URL, state: String, on page: URL) -> URL? {
    guard Self.returns(returned), returned.fragment == nil, ours(page),
          let got = URLComponents(url: returned, resolvingAgainstBaseURL: false)?.queryItems, got.count == Self.keys.count,
          Set(got.map(\.name)) == Set(Self.keys) else { return nil }
    let values = Dictionary(uniqueKeysWithValues: got.map { ($0.name, $0.value ?? "") })
    guard values["privy_oauth_provider"] == "twitter", values["privy_oauth_state"] == state,
          let code = values["privy_oauth_code"], Self.printable(code, 1...4096),
          var next = URLComponents(url: page, resolvingAgainstBaseURL: false) else { return nil }
    // Everything but letters and digits is written out: a page reads a bare + as a space.
    let plain = CharacterSet(charactersIn: "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_.~")
    let kept = (next.percentEncodedQueryItems ?? []).filter { !Self.keys.contains($0.name) }
    next.percentEncodedQueryItems = kept + Self.keys.map { URLQueryItem(name: $0, value: values[$0]!.addingPercentEncoding(withAllowedCharacters: plain)) }
    return next.url
  }

  private static func isX(_ url: URL?) -> Bool { on(url, ["x.com", "twitter.com"]) }
  private static func isPrivy(_ url: URL?) -> Bool { on(url, ["auth.privy.io"]) }
  private static func on(_ url: URL?, _ names: [String]) -> Bool {
    guard let url, url.scheme == "https", url.port == nil, url.user == nil, url.password == nil, let host = url.host else { return false }
    return names.contains { host == $0 || host.hasSuffix("." + $0) }
  }

  /// What X is asked when somebody is to allow something there.
  private static func askedOfX(_ url: URL) -> [URLQueryItem]? {
    guard url.scheme == "https", ["x.com", "twitter.com"].contains(url.host), url.port == nil, url.path == "/i/oauth2/authorize", url.fragment == nil else { return nil }
    return URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems
  }

  /// Only the address Privy makes for X, with its proof key, is a sign-in.
  private static func xState(_ url: URL) -> String? {
    guard let items = askedOfX(url) else { return nil }
    func one(_ name: String) -> String? { let all = items.filter { $0.name == name }; return all.count == 1 ? all[0].value : nil }
    guard one("response_type") == "code", one("code_challenge_method") == "S256", one("redirect_uri") == "https://auth.privy.io/api/v1/oauth/callback",
          one("client_id")?.isEmpty == false, one("code_challenge")?.isEmpty == false, one("scope") != nil,
          let state = one("state"), printable(state, 16...512) else { return nil }
    return state
  }

  private static func printable(_ text: String, _ length: ClosedRange<Int>) -> Bool {
    length.contains(text.utf8.count) && text.utf8.allSatisfy { (33...126).contains($0) }
  }
}
