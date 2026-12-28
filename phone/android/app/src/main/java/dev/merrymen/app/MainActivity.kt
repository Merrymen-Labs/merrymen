package dev.merrymen.app

import android.Manifest.permission.RECORD_AUDIO
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.verify.domain.DomainVerificationManager
import android.content.pm.verify.domain.DomainVerificationUserState
import android.graphics.Bitmap
import android.graphics.Color
import android.net.Uri
import android.net.http.SslError
import android.os.Build
import android.os.Bundle
import android.os.Message
import android.os.SystemClock.elapsedRealtime
import android.view.View
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.PermissionRequest
import android.webkit.RenderProcessGoneDetail
import android.webkit.SslErrorHandler
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts.RequestPermission
import androidx.browser.customtabs.CustomTabsIntent
import androidx.core.content.ContextCompat
import androidx.core.graphics.Insets
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsCompat.Type
import androidx.core.view.isVisible
import androidx.fragment.app.FragmentActivity
import androidx.lifecycle.Lifecycle
import androidx.webkit.WebViewCompat

private const val AT_MOST = 8_000L

/** One web view with the page of app.merrymen.dev in it, and round it what a page cannot do itself. */
class MainActivity : FragmentActivity() {
  private val root by lazy { findViewById<View>(R.id.root) }
  private val place by lazy { findViewById<ViewGroup>(R.id.place) }
  private val popup by lazy { findViewById<View>(R.id.popup) }
  private val popupName by lazy { findViewById<TextView>(R.id.popup_name) }
  private val popupPlace by lazy { findViewById<ViewGroup>(R.id.popup_place) }
  private val start by lazy { findViewById<View>(R.id.start) }
  private val noAnswer by lazy { findViewById<View>(R.id.no_answer) }

  private val bridge = Bridge(this) { uncover() }
  private val files = Files(this)

  private var page: WebView? = null
  /** A window that the page opened. It is seen only once a page of its own stands in it. */
  private var child: WebView? = null
  /** Our page that was open last: the next view, or the next start, goes on there. */
  private var address = HOME
  private var builtAt = 0L
  /** The page did not come. */
  private var broken = false

  private val x = SignInWithX()
  /** The page on which somebody wanted to sign in, and the session of before. */
  private var signInFrom = HOME
  private var sessionBefore: String? = null
  private var inSheet = false
  private var forgetPast = false

  private var microphone: PermissionRequest? = null
  private val askForMicrophone = registerForActivityResult(RequestPermission()) { yes -> microphone?.let { hears(it, yes) }; microphone = null }

  private val back = object : OnBackPressedCallback(false) {
    override fun handleOnBackPressed() {
      if (!popup.isVisible) page?.goBack() else if (child?.canGoBack() == true) child?.goBack() else closePopup()
    }
  }

  override fun onCreate(saved: Bundle?) {
    installSplashScreen()
    enableEdgeToEdge(SystemBarStyle.dark(Color.TRANSPARENT), SystemBarStyle.dark(Color.TRANSPARENT))
    super.onCreate(saved)
    WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
    setContentView(R.layout.main)
    ViewCompat.setOnApplyWindowInsetsListener(root) { _, all -> room(all) }
    onBackPressedDispatcher.addCallback(this, back)
    findViewById<View>(R.id.popup_close).setOnClickListener { closePopup() }
    findViewById<View>(R.id.again).setOnClickListener { open(address) }
    saved?.let {
      address = it.getString("address", HOME)
      signInFrom = it.getString("from", HOME)
      sessionBefore = it.getString("before")
      x.state = it.getString("x")
      x.since = it.getLong("since")
    }
    open(x.back(intent?.dataString, elapsedRealtime()) ?: address)
  }

  override fun onSaveInstanceState(outState: Bundle) {
    super.onSaveInstanceState(outState)
    outState.putString("address", address)
    outState.putString("from", signInFrom)
    outState.putString("before", sessionBefore)
    outState.putString("x", x.state)
    outState.putLong("since", x.since)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    x.back(intent.dataString, elapsedRealtime())?.let { open(it) }
  }

  override fun onStart() {
    super.onStart()
    page?.onResume()
    // Whoever comes back to "can't be reached" need not press: it is tried again.
    if (page == null || broken) open(address)
  }

  override fun onResume() {
    super.onResume()
    if (!inSheet) return
    inSheet = false
    // Whoever closed the sheet halfway gets the button again; the page would wait for ever.
    if (x.state != null) page?.reload()
  }

  override fun onStop() {
    super.onStop()
    page?.onPause()
    runCatching { CookieManager.getInstance().flush() }
  }

  override fun onDestroy() {
    root.removeCallbacks(late)
    root.removeCallbacks(signedIn)
    listOfNotNull(child, page).forEach { (it.parent as? ViewGroup)?.removeView(it); it.destroy() }
    child = null
    page = null
    super.onDestroy()
  }

  // The page

  private fun open(to: String) {
    if (page == null || broken) cover()
    broken = false
    noAnswer.isVisible = false
    look()
    val view = page ?: try { WebView(this) } catch (_: RuntimeException) {
      // The phone's web view is missing, or is being renewed at this moment.
      return trouble()
    }
    if (page == null) {
      page = view
      builtAt = elapsedRealtime()
      dress(view)
      bridge.join(view)
      files.join(view)
      place.addView(view, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
    }
    view.loadUrl(to)
  }

  private fun cover() {
    start.animate().cancel()
    start.alpha = 1f
    start.isVisible = true
    root.removeCallbacks(late)
    root.postDelayed(late, AT_MOST)
  }

  private val late = Runnable { uncover() }

  private fun uncover() {
    root.removeCallbacks(late)
    if (start.isVisible) start.animate().alpha(0f).setDuration(250).withEndAction { start.isVisible = false }
  }

  private fun trouble() {
    broken = true
    noAnswer.isVisible = true
    uncover()
    look()
  }

  @SuppressLint("SetJavaScriptEnabled")
  private fun dress(view: WebView) {
    view.setBackgroundColor(ContextCompat.getColor(this, R.color.sky))
    view.settings.apply {
      javaScriptEnabled = true
      domStorageEnabled = true
      allowFileAccess = false
      allowContentAccess = false
      mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
      setGeolocationEnabled(false)
      setSupportMultipleWindows(true)
      // The page itself is silent until somebody touched it; its answers come some seconds after the touch.
      mediaPlaybackRequiresUserGesture = false
      // The server that is online knows an app by the first of the two marks.
      userAgentString += " MerrymenAndroid/1 MerrymenShell/1 (android; ${BuildConfig.VERSION_NAME})"
    }
    // The sign-in service keeps its session in a frame of its own.
    CookieManager.getInstance().setAcceptThirdPartyCookies(view, true)
    view.webViewClient = visits
    view.webChromeClient = wishes
  }

  private val visits = object : WebViewClient() {
    override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) =
      !stays(view, request.url.toString(), !request.isForMainFrame)

    override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest) =
      if (BuildConfig.TRYOUT && request.url.scheme in setOf("https", "http")) packed(request.url) else null

    override fun onPageStarted(view: WebView, url: String?, icon: Bitmap?) {
      if (url == null || url == "about:blank") return
      // A form that is sent went without a question: what is not ours goes out now, and the page comes back.
      if (!mayStand(url)) {
        stays(view, url, false)
        if (view === page) view.loadUrl(address)
        return
      }
      if (view !== child) return
      popupName.text = Uri.parse(url).host
      popup.isVisible = true
      look()
    }

    override fun doUpdateVisitedHistory(view: WebView, url: String?, again: Boolean) {
      if (view === page && url != null && isOurs(url)) {
        // What came back from X is worth nothing the second time.
        address = url.substringBefore("?privy_oauth_")
        if (atSignIn(url)) waitForSession(url) else if (forgetPast) { forgetPast = false; view.clearHistory() }
      }
      look()
    }

    override fun onPageFinished(view: WebView, url: String?) {
      // The page that is online today does not know "ready" yet, and would stand behind the picture for all of the eight seconds.
      if (view === page && !broken && start.isVisible) root.postDelayed(late, 2_000)
      look()
    }

    override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
      if (!request.isForMainFrame) return
      if (view === page) trouble() else if (view === child) { closePopup(); say(R.string.no_answer) }
    }

    override fun onReceivedHttpError(view: WebView, request: WebResourceRequest, answer: WebResourceResponse) {
      if (view === page && request.isForMainFrame && answer.statusCode >= 500) trouble()
    }

    @SuppressLint("WebViewClientOnReceivedSslError") // it is refused, always
    override fun onReceivedSslError(view: WebView, handler: SslErrorHandler, error: SslError) {
      handler.cancel()
      // A café's network that wants a sign-in of its own first.
      if (view === page && start.isVisible && isOurs(error.url)) trouble()
    }

    override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
      if (view === child) closePopup()
      if (view !== page) return true
      page = null
      place.removeView(view)
      view.destroy()
      // In the background it waits until somebody looks. A page that falls over at once is not tried for ever.
      if (elapsedRealtime() - builtAt < 10_000) trouble() else if (!isStopped()) open(address)
      return true
    }
  }

  private val wishes = object : WebChromeClient() {
    override fun onCreateWindow(view: WebView, isDialog: Boolean, isUserGesture: Boolean, result: Message): Boolean {
      if (!isUserGesture || view !== page) return false
      closePopup()
      val made = WebView(this@MainActivity)
      dress(made)
      child = made
      popupPlace.addView(made, ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
      (result.obj as WebView.WebViewTransport).webView = made
      result.sendToTarget()
      return true
    }

    override fun onCloseWindow(view: WebView) { if (view === child) closePopup() }

    override fun onPermissionRequest(request: PermissionRequest) {
      val sound = request.resources.contentEquals(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE))
      if (BuildConfig.TRYOUT || !sound || !isOurs("${request.origin.toString().trimEnd('/')}/")) return request.deny()
      if (ContextCompat.checkSelfPermission(this@MainActivity, RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) return hears(request, true)
      microphone?.deny()
      microphone = request
      askForMicrophone.launch(RECORD_AUDIO)
    }

    override fun onPermissionRequestCanceled(request: PermissionRequest) { if (request === microphone) microphone = null }

    override fun onShowFileChooser(view: WebView, done: ValueCallback<Array<Uri>>, wanted: FileChooserParams): Boolean {
      files.choose(wanted.acceptTypes.flatMap { it.split(',') }.map { it.trim() }.filter { it.isNotEmpty() }, done)
      return true
    }
  }

  private fun hears(request: PermissionRequest, yes: Boolean) =
    if (yes) request.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE)) else request.deny()

  /** The finished pages inside a try-out. Every other address gets an empty answer at once, and nothing is ever asked outside. */
  private fun packed(url: Uri): WebResourceResponse {
    val path = url.path.orEmpty().trim('/').ifEmpty { "index.html" }
    val file = if (isOurs(url.toString())) runCatching { assets.open(if (path == "home") "index.html" else path) }.getOrNull() else null
    val kind = when (path.substringAfterLast('.', "")) {
      "js" -> "text/javascript"
      "css" -> "text/css"
      "json" -> "application/json"
      "avif" -> "image/avif"
      "webp" -> "image/webp"
      "woff2" -> "font/woff2"
      "bin" -> "application/octet-stream"
      else -> "text/html"
    }
    return if (file != null) WebResourceResponse(kind, "utf-8", file) else WebResourceResponse("text/plain", "utf-8", 404, "Not here", emptyMap(), "".byteInputStream())
  }

  // Addresses

  private fun stays(view: WebView, to: String, inFrame: Boolean): Boolean {
    // A window that was only just opened speaks for the page that opened it.
    val from = view.url?.takeUnless { view === child && it == "about:blank" } ?: page?.url
    when (wayOf(to, from, inFrame)) {
      Way.STAYS -> {
        if (view === page || inFrame || !isOurs(to)) return true
        closePopup()
        page?.loadUrl(to)
      }
      Way.SHEET -> {
        if (view !== page || !comesBack()) return true
        // Only that page's sign-in comes back to an app, so the one that was begun elsewhere begins anew there.
        if (atSignIn()) return !openSheet(to)
        signInFrom = address
        forgetPast = false
        view.loadUrl(SIGN_IN)
      }
      Way.BROWSER, Way.APP -> {
        if (view === child) closePopup()
        if (BuildConfig.TRYOUT) return false
        runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(to)).addCategory(Intent.CATEGORY_BROWSABLE)) }.onFailure { say(R.string.not_opened) }
      }
      Way.NOWHERE -> Unit
    }
    return false
  }

  private fun openSheet(to: String): Boolean {
    x.begin(to, elapsedRealtime())
    inSheet = runCatching { CustomTabsIntent.Builder().build().launchUrl(this, Uri.parse(to)) }.isSuccess
    if (!inSheet) x.state = null
    return inSheet
  }

  /** The phone itself has checked that the way back from X leads into this app. Where it does not, X is asked in the view. */
  private fun comesBack(): Boolean = !BuildConfig.TRYOUT && runCatching {
    if (Build.VERSION.SDK_INT >= 31) {
      val state = getSystemService(DomainVerificationManager::class.java).getDomainVerificationUserState(packageName)
      state?.isLinkHandlingAllowed == true && state.hostToStateMap[Uri.parse(ORIGIN).host] == DomainVerificationUserState.DOMAIN_STATE_VERIFIED
    } else {
      val link = Intent(Intent.ACTION_VIEW, Uri.parse(SIGN_IN)).addCategory(Intent.CATEGORY_BROWSABLE)
      packageManager.resolveActivity(link, PackageManager.MATCH_DEFAULT_ONLY)?.activityInfo?.packageName == packageName
    }
  }.getOrDefault(false)

  private fun atSignIn(at: String? = page?.url) = at?.substringBefore('?')?.substringBefore('#') == SIGN_IN

  private fun session(): String? = CookieManager.getInstance().getCookie(ORIGIN).orEmpty().split(';').map { it.trim() }.find { it.startsWith("mm_session=") && it.length > 11 }

  /** That page says "returning" and stays: the app leads back to where the sign-in was wanted, as soon as there is a session. */
  private fun waitForSession(at: String) {
    if ("privy_oauth_" !in at) sessionBefore = session()
    root.removeCallbacks(signedIn)
    root.postDelayed(signedIn, 700)
  }

  private val signedIn = object : Runnable {
    override fun run() {
      if (!atSignIn()) return
      val now = session()
      if (now == null || now == sessionBefore) { root.postDelayed(this, 700); return }
      forgetPast = true
      page?.loadUrl(signInFrom)
    }
  }

  // The window, the way back and the room

  private fun closePopup() {
    val gone = child ?: return
    child = null
    popup.isVisible = false
    popupPlace.removeView(gone)
    look()
    // Not inside a call that it is making itself.
    root.post { gone.destroy() }
  }

  /** From the first page the phone's own way back leaves the app, so it must know beforehand whether there is one before. */
  private fun look() {
    back.isEnabled = popup.isVisible || (!noAnswer.isVisible && page?.canGoBack() == true)
    // What lies under a window is not read out.
    place.importantForAccessibility = if (popup.isVisible || noAnswer.isVisible) View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS else View.IMPORTANT_FOR_ACCESSIBILITY_AUTO
  }

  private fun say(what: Int) = Toast.makeText(this, what, Toast.LENGTH_LONG).show()

  private fun isStopped() = !lifecycle.currentState.isAtLeast(Lifecycle.State.STARTED)

  /** Web views before 144 do not tell a page the size of the phone's bars whatever its own size is. There the shell keeps the room itself. */
  private val tells by lazy { (WebViewCompat.getCurrentWebViewPackage(this)?.versionName?.substringBefore('.')?.toIntOrNull() ?: 0) >= 144 }

  private fun room(all: WindowInsetsCompat): WindowInsetsCompat {
    val types = Type.systemBars() or Type.displayCutout()
    val bars = all.getInsets(types)
    val keys = all.getInsets(Type.ime()).bottom
    val kept = if (tells) Insets.NONE else bars
    place.setPadding(kept.left, kept.top, kept.right, maxOf(kept.bottom, keys))
    popup.setPadding(bars.left, bars.top, bars.right, maxOf(bars.bottom, keys))
    if (tells && keys == 0) return all
    val left = if (tells) Insets.of(bars.left, bars.top, bars.right, 0) else Insets.NONE
    return WindowInsetsCompat.Builder(all).setInsets(types, left).setInsets(Type.ime(), Insets.NONE).build()
  }
}
