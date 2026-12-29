package dev.merrymen.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

private const val STATE = "abcdefghijklmnop"
private const val PRIVY = "https://x.com/i/oauth2/authorize?response_type=code&client_id=c&redirect_uri=https%3A%2F%2Fauth.privy.io%2Fapi%2Fv1%2Foauth%2Fcallback" +
  "&scope=users.read&state=$STATE&code_challenge=h&code_challenge_method=S256"
private const val OWN = "https://x.com/i/oauth2/authorize?response_type=code&client_id=c&redirect_uri=https%3A%2F%2Fapp.merrymen.dev%2Fconnect%2Fx&state=w.x"
private const val RETURN = "$SIGN_IN?privy_oauth_code=code1&privy_oauth_state=$STATE&privy_oauth_provider=twitter"

class AddressesTest {
  private fun all(way: Way, vararg addresses: String) = addresses.forEach { assertEquals(it, way, wayOf(it, HOME)) }

  @Test fun `our pages and the sign-in service stay`() =
    all(Way.STAYS, HOME, "$ORIGIN/", "$ORIGIN/markets?q=a|b#x", "$SIGN_IN?a=1", "about:blank", "https://auth.privy.io/oauth")

  @Test fun `everything else opens in the browser`() = all(
    Way.BROWSER, "https://merrymen.dev/terms", "https://t.me/merrymen?start=a|b", "https://x.com/merrymen", "https://privy.io/", "http://app.merrymen.dev/home",
    "https://app.merrymen.dev.evil.example/home", "https://app.merrymen.dev:8443/home", "https://evil.example/?https://app.merrymen.dev/", "https://evil-auth.privy.io/",
    "https://metamask.app.link/dapp/x",
  )

  @Test fun `an app opens only by a name we know`() {
    all(Way.APP, "tg://resolve?domain=a", "mailto:a@example.com", "metamask://x", "wc:abc@2?relay=1", "PHANTOM://v1/connect")
    all(
      Way.NOWHERE, "intent://x#Intent;scheme=https;end", "javascript:alert(1)", "file:///data/a", "content://a/b", "data:text/html,a", "market://details?id=a",
      "https://app.merrymen.dev@evil.example/", "HTTPS", "",
    )
  }

  @Test fun `an app opens only for our own page`() {
    for (from in listOf("https://x.com/i/flow/login", "https://auth.privy.io/oauth", null)) assertEquals(Way.NOWHERE, wayOf("tel:1", from))
  }

  @Test fun `what stands in the view without having asked goes out again`() {
    for (a in listOf(HOME, "about:blank", "https://auth.privy.io/oauth", PRIVY, OWN, "https://x.com/i/flow/login")) assertTrue(a, mayStand(a))
    for (a in listOf("https://app.merrymen.dev.evil.example/home", "https://evil.example/", "http://app.merrymen.dev/home", "https://merrymen.dev/")) assertFalse(a, mayStand(a))
  }

  @Test fun `a frame shows what is safe and leads nowhere else`() {
    assertEquals(Way.STAYS, wayOf("https://challenges.cloudflare.com/a", HOME, inFrame = true))
    assertEquals(Way.STAYS, wayOf("about:srcdoc", HOME, inFrame = true))
    for (a in listOf("http://a.example/", "metamask://x", "intent://x", "tel:1")) assertEquals(a, Way.NOWHERE, wayOf(a, HOME, inFrame = true))
  }

  @Test fun `signing in with X opens the sheet, connecting an agent's X stays`() {
    all(Way.SHEET, PRIVY, PRIVY.replace("x.com", "twitter.com"))
    all(Way.STAYS, OWN)
    all(Way.BROWSER, OWN.replace("app.merrymen.dev", "evil.example"))
    assertEquals(Way.STAYS, wayOf("https://x.com/i/flow/login", OWN))
    assertEquals(Way.BROWSER, wayOf("https://x.com/i/flow/login", HOME))
    for (bad in listOf(PRIVY.replace(STATE, "short"), PRIVY.replace("S256", "plain"), "$PRIVY&state=$STATE", PRIVY.replace("auth.privy.io", "evil.example"), "$PRIVY#a", "$PRIVY&a=%zz")) {
      assertNull(bad, privyState(bad))
    }
    assertEquals(STATE, privyState(PRIVY))
  }

  @Test fun `the way back counts once, in time, and with our own mark`() {
    val x = SignInWithX()
    assertNull("nobody asked", x.back(RETURN, 0))
    x.begin(PRIVY, 1_000)
    for (bad in listOf(
      null, SIGN_IN, HOME, RETURN.replace(STATE, STATE.reversed()), RETURN.replace("twitter", "google"), RETURN.replace("code1", ""), "$RETURN&a=1",
      "$RETURN&privy_oauth_code=2", "$RETURN#a", RETURN.replace("app.merrymen.dev", "evil.example"), RETURN.replace("https:", "http:"), RETURN.replace("code1", "a%20b"),
    )) assertNull(bad, x.back(bad, 2_000))
    assertEquals(RETURN, x.back(RETURN, 2_000))
    assertNull("a second time", x.back(RETURN, 2_001))
    x.begin(PRIVY, 0)
    assertNull("too late", x.back(RETURN, 600_001))
    assertNull(x.state)
  }
}
