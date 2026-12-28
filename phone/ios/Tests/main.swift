import Foundation

var failed = 0, asked = 0
func same<T: Equatable>(_ got: T, _ want: T, line: Int = #line) {
  asked += 1
  if got != want { failed += 1; print("line \(line): got \(got), want \(want)") }
}

let app = Addresses.app, home = URL(string: "https://app.merrymen.dev/home")!
let state = String(repeating: "s", count: 46) + "+/"
let query = "response_type=code&client_id=c&redirect_uri=https%3A%2F%2Fauth.privy.io%2Fapi%2Fv1%2Foauth%2Fcallback&scope=users.read&state=\(state.replacingOccurrences(of: "+", with: "%2B"))&code_challenge=h&code_challenge_method=S256"
let toX = "https://x.com/i/oauth2/authorize?" + query
func goes(_ url: String, from: String? = "https://app.merrymen.dev/home", main: Bool = true, in who: Addresses = app) -> Addresses.Place {
  who.place(of: URL(string: url)!, from: from.flatMap(URL.init(string:)), mainFrame: main)
}

// Ours stays, and nothing that only looks like ours.
for url in ["https://app.merrymen.dev/", "https://app.merrymen.dev:443/money?a=1#b", "about:blank"] { same(goes(url), .here) }
for url in ["http://app.merrymen.dev/", "https://app.merrymen.dev.evil.com/", "https://evilapp.merrymen.dev/", "https://merrymen.dev/", "https://app.merrymen.dev:8443/"] { same(goes(url), .out) }
for url in ["https://app.merrymen.dev@evil.com/", "https://a:b@app.merrymen.dev/", "javascript:alert(1)", "file:///etc/passwd", "data:text/html,x", "blob:https://app.merrymen.dev/1", "itms-services://?a=b", "dev.merrymen.app://auth/ios"] { same(goes(url), .nowhere) }

// Elsewhere opens elsewhere; the app of a wallet only when our page asks.
for url in ["https://relay.link/withdraw", "https://t.me/bot", "https://phantom.com/ul/browse/x", "https://x.com/somebody", "tg://resolve", "metamask://wc", "mailto:a@b.c", "tel:1"] { same(goes(url), .out) }
same(goes("metamask://wc", from: "https://x.com/i/flow/login"), .nowhere)
same(goes("https://apps.apple.com/x", from: "https://x.com/i/flow/login"), .out)

// Frames in the page: Privy's and the like, but nothing without https.
for url in ["https://auth.privy.io/apps/x", "blob:https://app.merrymen.dev/1", "about:srcdoc"] { same(goes(url, main: false), .here) }
for url in ["http://auth.privy.io/", "tg://x", "file:///x"] { same(goes(url, main: false), .nowhere) }

// Sign-in with X.
same(goes(toX), .x(state: state))
same(goes(toX.replacingOccurrences(of: "x.com", with: "twitter.com")), .x(state: state))
for (was, now) in [("S256", "plain"), ("auth.privy.io", "evil.com"), ("client_id=c", "client_id="), ("scope=users.read&", ""), ("authorize?", "authorise?"), ("response_type=code", "response_type=code&response_type=token"), (state.dropLast(2) + "%2B/", "short")] { same(goes(toX.replacingOccurrences(of: was, with: now)), .out) }
same(goes("https://x.com/i/flow/login", from: "https://twitter.com/i/oauth2/authorize"), .here)
same(goes("https://auth.privy.io/api/v1/oauth/callback?code=1", from: "https://x.com/i/oauth2/authorize"), .here)
same(goes("https://notx.com/", from: "https://x.com/"), .out)
for url in ["https://privy.io/", "https://evil-auth.privy.io/"] { same(goes(url), .out) }

// An agent's own X account comes back to a page of ours, so it is asked in here.
let own = "https://x.com/i/oauth2/authorize?response_type=code&client_id=c&redirect_uri=https%3A%2F%2Fapp.merrymen.dev%2Fconnect%2Fx&state=w.x"
same(goes(own), .here)
for host in ["evil.com", "app.merrymen.dev.evil.com", "app.merrymen.dev%40evil.com"] { same(goes(own.replacingOccurrences(of: "app.merrymen.dev", with: host)), .out) }

// Its return.
func back(_ url: String, on page: String = "https://app.merrymen.dev/create?step=2&privy_oauth_code=old#connect", state sent: String = state) -> String? {
  URL(string: url).flatMap { app.resume($0, state: sent, on: URL(string: page)!) }?.absoluteString
}
let good = "https://app.merrymen.dev/auth/ios?privy_oauth_code=a%2Bb%26c&privy_oauth_state=\(state.replacingOccurrences(of: "+", with: "%2B"))&privy_oauth_provider=twitter"
same(back(good), "https://app.merrymen.dev/create?step=2&privy_oauth_code=a%2Bb%26c&privy_oauth_state=\(String(state.dropLast(2)))%2B%2F&privy_oauth_provider=twitter#connect")
same(back(good, on: home.absoluteString)?.hasPrefix("https://app.merrymen.dev/home?privy_oauth_code="), true)
for bad in [good + "&a=1", good + "&privy_oauth_code=2", good + "#x", good.replacingOccurrences(of: "twitter", with: "google"), good.replacingOccurrences(of: "auth/ios", with: "auth/iosx"), good.replacingOccurrences(of: "https:", with: "http:"), good.replacingOccurrences(of: "app.merrymen.dev", with: "app.merrymen.dev.evil.com"), good.replacingOccurrences(of: "https://app.merrymen.dev", with: "dev.merrymen.app:/"), good.replacingOccurrences(of: "a%2Bb", with: "a%0Ab"), good.replacingOccurrences(of: "a%2Bb%26c", with: ""), "https://app.merrymen.dev/auth/ios"] { same(back(bad), nil) }
same(back(good, state: "another state altogether"), nil)
same(back(good, on: "https://evil.com/"), nil)

// The try-out never leaves.
same(goes("tryout://app/app/app.js", from: nil, in: .tryout), .here)
for url in ["https://app.merrymen.dev/", "tryout://other/", "mailto:a@b.c", toX] { same(goes(url, in: .tryout), .nowhere) }
same(goes("https://fonts.googleapis.com/", main: false, in: .tryout), .nowhere)

// What the page asks and what it hears.
let ask = Ask(#"{"id":7,"ask":"face","why":" Take money out "}"#)!
same(ask.name, "face"); same(ask["why"], "Take money out"); same(ask["title"], nil)
same(ask.answer(nil), #"{"id":7,"ok":true}"#); same(ask.answer("no"), #"{"id":7,"ok":false,"why":"no"}"#)
same(Ask(#"{"ask":"x"}"#)!.answer("unknown"), #"{"id":null,"ok":false,"why":"unknown"}"#)
for bad: Any in ["", "[]", #"{"id":1}"#, 7, ["ask": "face"]] { same(Ask(bad) == nil, true) }
func share(_ key: String, _ value: String) -> Ask { Ask(#"{"id":1,"ask":"share","\#(key)":"\#(value)"}"#)! }
same(share("url", "https://app.merrymen.dev/a").link?.path, "/a")
for bad in ["http://a.b", "javascript:1", "file:///a", "https:"] { same(share("url", bad).link, nil) }
let png = Data([0x89, 0x50, 0x4E, 0x47, 1])
same(share("picture", "data:image/png;base64," + png.base64EncodedString()).picture, png)
same(share("picture", "data:image/png;base64," + Data("<svg/>".utf8).base64EncodedString()).picture, nil)
same(share("picture", "data:image/png;base64," + (png + Data(count: 3 * 1024 * 1024)).base64EncodedString()).picture, nil)

print("\(asked) checks, \(failed) failed")
exit(failed == 0 ? 0 : 1)
