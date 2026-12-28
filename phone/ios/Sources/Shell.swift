import AuthenticationServices
import AVFAudio
import WebKit

/// The one screen: the web app from edge to edge, and over it the start picture or the page for when there is no connection.
final class Shell: UIViewController {
  #if TRYOUT
  let addresses = Addresses.tryout
  #else
  let addresses = Addresses.app
  #endif

  private(set) var web: Page!
  private var popup: Page?
  private let cover = UIStoryboard(name: "Launch", bundle: nil).instantiateInitialViewController()!.view!
  private let trouble = Trouble()
  private var watch: NSKeyValueObservation?
  /// Where the page is, to begin there again.
  private lazy var last = addresses.start
  private var opened = Date.distantPast
  private var died = false
  private var uncover: DispatchWorkItem?

  /// Set by the first question over the bridge. A page that asks brings the sign-in with X back through /auth/ios;
  /// the older web app comes back to where it stood, which only works when X stays in this view.
  var spoken = false
  /// This build carries the entitlement that ties it to app.merrymen.dev, and the website names it. The page reads it in the mark.
  private let linked: Bool = { if #available(iOS 17.4, *) { return Bundle.main.object(forInfoDictionaryKey: "MerrymenLinked") as? String == "YES" } else { return false } }()
  private var signIn: (state: String, page: URL, session: ASWebAuthenticationSession?)?
  private var files: [WKDownload: URL] = [:]

  override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

  override func viewDidLoad() {
    super.viewDidLoad()
    let settings = WKWebViewConfiguration()
    let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as! String
    settings.applicationNameForUserAgent = "Mobile/15E148 MerrymenShell/1 (ios; \(version)\(linked ? "; return" : ""))"
    settings.allowsInlineMediaPlayback = true
    settings.mediaTypesRequiringUserActionForPlayback = .audio
    settings.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "merrymenShell")
    #if TRYOUT
    settings.setURLSchemeHandler(Pages(folder: Bundle.main.url(forResource: "pages", withExtension: nil)!), forURLScheme: addresses.start.scheme!)
    #endif

    web = Page(frame: view.bounds, configuration: settings)
    web.navigationDelegate = self
    web.uiDelegate = self
    web.allowsBackForwardNavigationGestures = true
    web.allowsLinkPreview = false
    web.isOpaque = false
    web.backgroundColor = cover.backgroundColor
    web.scrollView.contentInsetAdjustmentBehavior = .never
    web.scrollView.alwaysBounceVertical = false
    web.scrollView.alwaysBounceHorizontal = false
    // The page draws under the bars itself: no haze of the system's over it.
    if #available(iOS 26.0, *) {
      web.scrollView.topEdgeEffect.isHidden = true
      web.scrollView.bottomEdgeEffect.isHidden = true
    }
    #if DEBUG
    web.isInspectable = true
    #endif
    watch = web.observe(\.url) { [weak self] web, _ in
      if let self, addresses.ours(web.url) { last = web.url! }
    }

    trouble.again.addAction(UIAction { [unowned self] _ in open(last) }, for: .touchUpInside)
    for layer in [web!, cover, trouble] {
      layer.frame = view.bounds
      layer.autoresizingMask = [.flexibleWidth, .flexibleHeight]
      view.addSubview(layer)
    }
    NotificationCenter.default.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { [weak self] _ in
      // Whoever comes back to "can't be reached" need not press: it is tried again.
      if let self, died || !trouble.isHidden { open(last) }
    }
    open(addresses.start)
  }

  /// Begins at an address, behind the start picture.
  private func open(_ url: URL) {
    died = false
    opened = Date()
    last = url
    trouble.isHidden = true
    cover.alpha = 1
    uncover(after: 8)
    web.load(URLRequest(url: url))
  }

  private func uncover(after seconds: Double) {
    uncover?.cancel()
    let work = DispatchWorkItem { [weak self] in self?.ready() }
    uncover = work
    DispatchQueue.main.asyncAfter(deadline: .now() + seconds, execute: work)
  }

  /// The page stands, or has had its 8 seconds.
  func ready() {
    uncover?.cancel()
    guard trouble.isHidden, cover.alpha > 0 else { return }
    UIView.animate(withDuration: 0.25) { self.cover.alpha = 0 }
  }

  private func fail() {
    uncover?.cancel()
    cover.alpha = 1
    trouble.isHidden = false
    UIAccessibility.post(notification: .screenChanged, argument: trouble)
  }

  /// A photo for the agent comes from the library, so the app needs no camera.
  override func present(_ other: UIViewController, animated: Bool, completion: (() -> Void)? = nil) {
    if let photo = other as? UIImagePickerController, photo.sourceType == .camera { photo.sourceType = .photoLibrary }
    super.present(other, animated: animated, completion: completion)
  }

  /// The system's sheet to send or keep something. False when something else is open.
  func offer(_ things: [Any], done: @escaping () -> Void = {}) -> Bool {
    guard presentedViewController == nil, !things.isEmpty else { return false }
    let sheet = UIActivityViewController(activityItems: things, applicationActivities: nil)
    sheet.popoverPresentationController?.sourceView = view
    sheet.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.maxY - 40, width: 0, height: 0)
    // One way of sending was closed, but the sheet still stands: not done yet.
    sheet.completionWithItemsHandler = { way, sent, _, _ in if sent || way == nil { done() } }
    present(sheet, animated: true)
    return true
  }
}

// MARK: Where an address goes

extension Shell: WKNavigationDelegate {
  func webView(_ view: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
    guard let page = view as? Page, let url = action.request.url else { return decisionHandler(.cancel) }
    if action.shouldPerformDownload { return decisionHandler(addresses.ours(page.stands) ? .download : .cancel) }
    if page === web, signIn != nil, Addresses.returns(url) { decisionHandler(.cancel); return resume(url) }
    decisionHandler(leave(page, for: url, mainFrame: action.targetFrame?.isMainFrame ?? true) ? .cancel : .allow)
  }

  /// True when the address does not belong in the view, whether or not it opens elsewhere.
  private func leave(_ page: Page, for url: URL, mainFrame: Bool) -> Bool {
    switch addresses.place(of: url, from: page.stands, mainFrame: mainFrame) {
    case .here:
      guard page === popup, mainFrame, url.scheme != "about" else { return false }
      // Our own page has one place, where it is heard.
      if addresses.ours(url) { close(page); web.load(URLRequest(url: url)); return true }
      show(page)
      return false
    case .x(let state):
      if page === web, askX(url, state) { return true }
      page.stands = url
      if page === popup { show(page) }
      return false
    case .out:
      UIApplication.shared.open(url)
      if page === popup { close(page) }
      return true
    case .nowhere:
      if page === popup, mainFrame { close(page) }
      return true
    }
  }

  func webView(_ view: WKWebView, decidePolicyFor response: WKNavigationResponse, decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
    if !response.canShowMIMEType { return decisionHandler(addresses.ours(response.response.url) ? .download : .cancel) }
    let status = (response.response as? HTTPURLResponse)?.statusCode ?? 200
    guard view === web, response.isForMainFrame, status >= 500, addresses.ours(response.response.url) else { return decisionHandler(.allow) }
    decisionHandler(.cancel)
    fail()
  }

  func webView(_ view: WKWebView, didCommit navigation: WKNavigation!) {
    (view as? Page)?.stands = view.url
    if view === popup { popup?.holder?.title = view.url?.host }
  }

  func webView(_ view: WKWebView, didFinish navigation: WKNavigation!) {
    // The page that is online today does not say "ready" yet.
    if view === web, trouble.isHidden, cover.alpha > 0, Date().timeIntervalSince(opened) < 6 { uncover(after: 2) }
  }

  func webView(_ view: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
    // A page that was left for another one, or that opened elsewhere, has not failed.
    let error = error as NSError
    guard view === web, error.domain == NSURLErrorDomain, error.code != NSURLErrorCancelled else { return }
    if let url = error.userInfo[NSURLErrorFailingURLErrorKey] as? URL, addresses.ours(url) { last = url }
    fail()
  }

  func webViewWebContentProcessDidTerminate(_ view: WKWebView) {
    guard view === web else { if let page = view as? Page { close(page) }; return }
    if UIApplication.shared.applicationState != .active { died = true } else if Date().timeIntervalSince(opened) < 10 { fail() } else { open(last) }
  }

  func webView(_ view: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }
  func webView(_ view: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) { download.delegate = self }
}

// MARK: Sign-in with X

extension Shell: ASWebAuthenticationPresentationContextProviding {
  func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor { view.window! }

  /// X in the phone's own browser sheet, where its owner may be signed in already.
  private func askX(_ url: URL, _ state: String) -> Bool {
    guard addresses.ours(web.stands) else { return false }
    signIn?.session?.cancel()
    signIn = (state, last, nil)
    guard spoken, linked, #available(iOS 17.4, *) else { return false }
    let session = ASWebAuthenticationSession(url: url, callback: .https(host: Addresses.returnHost, path: Addresses.returnPath)) { [weak self] returned, _ in
      DispatchQueue.main.async {
        if let self, self.signIn?.state == state { self.resume(returned) }
      }
    }
    session.presentationContextProvider = self
    signIn?.session = session
    return session.start()
  }

  /// Goes on where Privy began. Closed or refused, the same page begins again, or it would wait for ever.
  private func resume(_ returned: URL?) {
    guard let (state, page, _) = signIn else { return }
    signIn = nil
    web.load(URLRequest(url: returned.flatMap { addresses.resume($0, state: state, on: page) } ?? page))
  }
}

// MARK: Windows, questions and the microphone

extension Shell: WKUIDelegate {
  func webView(_ view: WKWebView, createWebViewWith settings: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
    guard view === web, presentedViewController == nil else { return nil }
    if let url = action.request.url, !url.absoluteString.isEmpty {
      switch addresses.place(of: url, from: web.stands, mainFrame: true) {
      case .here, .x: break
      case .out: UIApplication.shared.open(url); return nil
      case .nowhere: return nil
      }
    }
    // An empty window waits, unseen, for its address.
    let page = Page(frame: self.view.bounds, configuration: settings)
    page.stands = web.stands
    page.navigationDelegate = self
    page.uiDelegate = self
    popup = page
    return page
  }

  private func show(_ page: Page) {
    guard page.holder == nil, presentedViewController == nil else { return }
    let holder = UIViewController()
    holder.view = page
    holder.navigationItem.rightBarButtonItem = UIBarButtonItem(systemItem: .close, primaryAction: UIAction { [weak self, weak page] _ in if let page { self?.close(page) } })
    page.holder = holder
    let sheet = UINavigationController(rootViewController: holder)
    sheet.presentationController?.delegate = self
    present(sheet, animated: true)
  }

  private func close(_ page: Page) {
    page.holder?.navigationController?.dismiss(animated: true)
    if page === popup { popup = nil }
  }

  func webViewDidClose(_ view: WKWebView) { if let page = view as? Page { close(page) } }

  func webView(_ view: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
    say(message, frame, cancel: false) { _ in completionHandler() }
  }

  func webView(_ view: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
    say(message, frame, cancel: true, then: completionHandler)
  }

  /// What cannot be asked now counts as no.
  private func say(_ message: String, _ frame: WKFrameInfo, cancel: Bool, then: @escaping (Bool) -> Void) {
    guard presentedViewController == nil, ours(frame) else { return then(false) }
    let box = UIAlertController(title: nil, message: message, preferredStyle: .alert)
    if cancel { box.addAction(UIAlertAction(title: String(localized: "Cancel"), style: .cancel) { _ in then(false) }) }
    box.addAction(UIAlertAction(title: String(localized: "OK"), style: .default) { _ in then(true) })
    present(box, animated: true)
  }

  func ours(_ frame: WKFrameInfo) -> Bool {
    let origin = frame.securityOrigin
    return frame.isMainFrame && addresses.ours(scheme: origin.protocol, host: origin.host, port: origin.port)
  }

  func webView(_ view: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType, decisionHandler: @escaping (WKPermissionDecision) -> Void) {
    guard view === web, type == .microphone, ours(frame) else { return decisionHandler(.deny) }
    AVAudioApplication.requestRecordPermission { yes in DispatchQueue.main.async { decisionHandler(yes ? .grant : .deny) } }
  }

  func webView(_ view: WKWebView, requestDeviceOrientationAndMotionPermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo, decisionHandler: @escaping (WKPermissionDecision) -> Void) {
    decisionHandler(.deny)
  }
}

extension Shell: UIAdaptivePresentationControllerDelegate {
  func presentationControllerDidDismiss(_ sheet: UIPresentationController) { popup = nil }
}

// MARK: A file the page hands out

extension Shell: WKDownloadDelegate {
  func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename name: String, completionHandler: @escaping (URL?) -> Void) {
    let folder = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
    try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    files[download] = folder.appending(path: (name as NSString).lastPathComponent)
    completionHandler(files[download])
  }

  func downloadDidFinish(_ download: WKDownload) {
    guard let file = files.removeValue(forKey: download) else { return }
    let clean = { _ = try? FileManager.default.removeItem(at: file.deletingLastPathComponent()) }
    if !offer([file], done: clean) { clean() }
  }

  func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) { files[download] = nil }
}
