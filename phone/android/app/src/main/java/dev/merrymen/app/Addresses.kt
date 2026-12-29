package dev.merrymen.app

import java.net.URLDecoder

/** The one place whose pages this app is. */
const val ORIGIN = BuildConfig.ORIGIN
const val HOME = "$ORIGIN/home"
const val SIGN_IN = "$ORIGIN/auth/android"

/** Where an address opens: in this view, in the browser's sheet, in the browser, in an app that it names, or nowhere. */
enum class Way { STAYS, SHEET, BROWSER, APP, NOWHERE }

private val WEB = Regex("^(https?)://([^/?#]+)")
private val X = setOf("x.com", "twitter.com", "mobile.x.com", "mobile.twitter.com")
/** Wallets, Telegram, mail and telephone, the same as on the iPhone. Never intent:, which could start anything on the phone. */
private val APPS = setOf(
  "wc", "metamask", "phantom", "solflare", "backpack", "rainbow", "trust", "cbwallet", "okx", "zerion", "uniswap", "argent", "safe",
  "tg", "mailto", "tel", "sms",
)

fun isOurs(address: String?) = address != null && address.startsWith("$ORIGIN/")

/** [from] is the page the address was opened on. */
fun wayOf(address: String, from: String? = null, inFrame: Boolean = false): Way {
  val scheme = address.substringBefore(':', "").lowercase()
  // What a page may frame is said by its own rules. A frame may never lead anywhere else.
  if (inFrame) return if (scheme in setOf("https", "about", "data", "blob")) Way.STAYS else Way.NOWHERE
  if (isOurs(address) || address == "about:blank") return Way.STAYS
  if (scheme in APPS) return if (isOurs(from)) Way.APP else Way.NOWHERE
  val (secure, host) = web(address) ?: return Way.NOWHERE
  if ('@' in host) return Way.NOWHERE
  if (!secure) return Way.BROWSER
  if (privyState(address) != null) return Way.SHEET
  // An agent's own X account is connected in here, because its way back needs the session of this view.
  if (host in X && (isOurs(askedOfX(address)?.get("redirect_uri")) || web(from.orEmpty())?.second in X)) return Way.STAYS
  return if (host == "auth.privy.io") Way.STAYS else Way.BROWSER
}

/** May this page be in the view at all? Asked once more when it is there, because a form that is sent asks nobody before. */
fun mayStand(address: String) = wayOf(address, address) in setOf(Way.STAYS, Way.SHEET)

private fun web(address: String): Pair<Boolean, String>? =
  WEB.find(address)?.destructured?.let { (scheme, host) -> (scheme == "https") to host.lowercase() }

/** The words after the question mark, or null when one stands there twice or cannot be read. */
private fun words(query: String): Map<String, String>? = runCatching {
  val all = query.split('&').map { it.substringBefore('=') to URLDecoder.decode(it.substringAfter('=', ""), "UTF-8") }
  all.toMap().takeIf { it.size == all.size }
}.getOrNull()

/** What X is asked when somebody is to allow something there, and null for every other address. */
private fun askedOfX(address: String) = Regex("^https://(?:x|twitter)\\.com/i/oauth2/authorize\\?([^#]*)$").find(address)?.let { words(it.groupValues[1]) }

private fun known(state: String?) = state?.takeIf { it.length in 16..512 && it.all { c -> c.code in 33..126 } }

/** The mark of a sign-in with X that Privy began, and null for every other address. */
fun privyState(address: String): String? {
  val q = askedOfX(address) ?: return null
  if (q["response_type"] != "code" || q["code_challenge_method"] != "S256" || q["code_challenge"].isNullOrBlank() ||
    q["client_id"].isNullOrBlank() || q["redirect_uri"] != "https://auth.privy.io/api/v1/oauth/callback"
  ) return null
  return known(q["state"])
}

private val BACK = setOf("privy_oauth_code", "privy_oauth_state", "privy_oauth_provider")

/**
 * A sign-in with X that is under way in the browser's sheet. Any app can send us an address, so one that comes back counts
 * only once, within ten minutes, and with the mark of the sign-in that began here. It says nobody's name: the page takes it
 * on with what it kept itself.
 */
class SignInWithX(var state: String? = null, var since: Long = 0) {
  fun begin(address: String, now: Long) { state = privyState(address); since = now }

  /** The address with which the page goes on, or null when this is no answer to us. */
  fun back(address: String?, now: Long): String? {
    val ours = state ?: return null
    if (now - since !in 0..600_000) { state = null; return null }
    val query = address?.takeIf { it.startsWith("$SIGN_IN?") && '#' !in it }?.substringAfter('?') ?: return null
    val q = words(query)?.takeIf { it.keys == BACK } ?: return null
    val code = q.getValue("privy_oauth_code")
    if (q["privy_oauth_state"] != ours || q["privy_oauth_provider"] != "twitter" || code.length !in 1..4096 || code.any { it.code !in 33..126 }) return null
    state = null
    return address
  }
}
