package dev.merrymen.app.ui

import dev.merrymen.app.net.GrantBalances
import dev.merrymen.app.net.GrantView
import dev.merrymen.app.net.OwnBook
import dev.merrymen.app.net.OwnFigures
import dev.merrymen.app.net.PlaceOffer
import dev.merrymen.app.net.perpsOfferOf
import dev.merrymen.app.net.solanaOfferOf
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * THE WEB'S READINGS OF AN AGENT, run against this port: core autonomy.ts,
 * merryman/mood.ts, terminal/owner-state.ts, terminal/nav.ts and
 * agent-performance.ts ownFiguresFromWire. Each case is a rule the web states.
 */
class MerrymanTest {
  private val now = 1_800_000_000_000L
  private val nowSec = now / 1000

  private fun grant(
    mode: String? = "live",
    blocker: String? = null,
    expiresAt: Long? = nowSec + 20 * 86_400,
    grantedAt: Long? = null,
    aliveAt: Long? = nowSec - 60,
    stale: Boolean? = false,
    cash: String? = "5000000",
    exists: Boolean = true,
    stored: Boolean? = null,
  ) = GrantView(
    exists = exists,
    grant = buildJsonObject {
      expiresAt?.let { put("expiresAt", JsonPrimitive(it)) }
      grantedAt?.let { put("grantedAt", JsonPrimitive(it)) }
    },
    mode = mode,
    liveBlocker = blocker,
    workerAliveAt = aliveAt,
    workerStale = stale,
    balances = GrantBalances(cashUsdg = cash),
    stored = stored,
  )

  private fun word(g: GrantView) = moodOf(autonomyOf(g, now)).word

  // ── the status word ───────────────────────────────────────────────────────

  @Test fun liveIsTradingAndPaperIsPractising() {
    assertEquals("Trading", word(grant(mode = "live")))
    assertEquals("Practising", word(grant(mode = "paper")))
  }

  @Test fun anExpiredPassNeedsTheOwnerWhateverTheMode() {
    val g = grant(mode = "paper", expiresAt = nowSec - 10)
    val a = autonomyOf(g, now)
    assertEquals(AutonomyState.Blocked, a.state)
    assertEquals("expired", a.rule)
    assertEquals("Needs you", moodOf(a).word)
    assertTrue(renewFirst(a, recovery = false))
  }

  @Test fun aKeyOnlyTheOwnerCanFixNeedsYou() {
    assertEquals("Needs you", word(grant(blocker = "not-armed")))
    assertEquals("Needs you", word(grant(blocker = "wrong-chain")))
  }

  @Test fun aBlockerAboutAReplacedKeyIsWakingUpNotNeedsYou() {
    // Re-signed after the worker's last beat: the verdict was about the old key.
    val g = grant(blocker = "not-armed", grantedAt = nowSec - 30, aliveAt = nowSec - 600)
    assertEquals("Waking up", word(g))
  }

  @Test fun onlyTheServersStaleVerdictMakesHimAsleep() {
    assertEquals("Asleep", word(grant(stale = true, aliveAt = nowSec - 3_600)))
    // An old beat alone is not this phone's call to make.
    assertEquals("Trading", word(grant(stale = null, aliveAt = nowSec - 3_600)))
    assertEquals("Trading", word(grant(stale = false, aliveAt = nowSec - 3_600)))
  }

  @Test fun idleIsRestingAndAddMoneyOnlyOnAMeasuredZero() {
    val zero = autonomyOf(grant(mode = "idle", cash = "0"), now)
    assertEquals("Resting", moodOf(zero).word)
    assertTrue(zero.addFunds)
    assertEquals("I've got nothing to trade with yet. Add money when you're ready.", moodOf(zero).bubble)
    // An unread balance is never "add money".
    val unread = autonomyOf(grant(mode = "idle", cash = null), now)
    assertFalse(unread.addFunds)
    assertEquals("Nothing to trade right now.", moodOf(unread).bubble)
  }

  @Test fun addMoneyIsNeverOfferedWhileMerrymenHoldsRealTradingBack() {
    // Its real account is empty, and money would change nothing: the hold is ours.
    val practising = autonomyOf(grant(mode = "paper", blocker = "real-trading-not-open", cash = "0"), now)
    assertEquals(AutonomyState.Paper, practising.state)
    assertEquals("real-trading-not-open", practising.rule)
    assertFalse(practising.addFunds)
    assertEquals("Practising", moodOf(practising).word)
    val idle = autonomyOf(grant(mode = "idle", blocker = "real-trading-not-open", cash = "0"), now)
    assertEquals(AutonomyState.Idle, idle.state)
    assertFalse(idle.addFunds)
    // Short of money for real, it still is.
    assertTrue(autonomyOf(grant(mode = "paper", blocker = "no-cash", cash = "0"), now).addFunds)
  }

  @Test fun heldBackByMerrymenHeRestsWhicheverBookHeKeeps() {
    for (mode in listOf("live", "paper", "idle")) {
      val a = autonomyOf(grant(mode = mode, blocker = "rollout-hold", cash = "0"), now)
      assertEquals(mode, AutonomyState.Idle, a.state)
      assertEquals("rollout-hold", a.rule)
      assertFalse("no money lifts it", a.addFunds)
      assertEquals("Resting", moodOf(a).word)
      assertEquals("Merrymen is holding my orders back for now. There's nothing for you to do.", moodOf(a).bubble)
    }
    // An expired pass and a worker gone quiet are still said first.
    assertEquals("Needs you", word(grant(blocker = "rollout-hold", expiresAt = nowSec - 10)))
    assertEquals("Asleep", word(grant(blocker = "rollout-hold", stale = true, aliveAt = nowSec - 3_600)))
  }

  @Test fun allowedOnlyToSellHeIsTradingAndSaysWhatHeMayNotDo() {
    val a = autonomyOf(grant(mode = "live", blocker = "sells-only"), now)
    assertEquals(AutonomyState.Live, a.state)
    assertEquals("sells-only", a.rule)
    assertEquals("For now I may only sell what I hold. There's nothing for you to do.", moodOf(a).bubble)
    // Any other rule beside live is an older verdict's.
    assertNull(autonomyOf(grant(mode = "live", blocker = "no-cash"), now).rule)
  }

  @Test fun theLastThreeDaysAskForARenewal() {
    val soon = autonomyOf(grant(expiresAt = nowSec + 2 * 86_400 - 60), now)
    assertEquals(2, soon.expiresSoonDays)
    assertTrue(renewFirst(soon, recovery = false))
    assertEquals("My trading pass runs out in 2 days. Renew it so I keep going.", moodOf(soon).bubble)
    assertEquals(Tone.Warn, moodOf(soon).tone)
    val later = autonomyOf(grant(expiresAt = nowSec + 10 * 86_400), now)
    assertNull(later.expiresSoonDays)
    assertFalse(renewFirst(later, recovery = false))
  }

  @Test fun anUnknownRuleIsDroppedNotPassedOn() {
    assertEquals("Trading", word(grant(blocker = "something-new")))
  }

  @Test fun aRecoveryHoldIsPausedAndNeverRenewFirst() {
    val a = autonomyOf(grant(expiresAt = nowSec + 86_400), now)
    assertEquals("Paused", moodOf(a, recovery = true).word)
    assertFalse(renewFirst(a, recovery = true))
  }

  @Test fun phasesWithoutAnAgentUseTheWebsWords() {
    assertEquals("Stopped", moodOf(MoodPhase.Stopped).word)
    assertEquals("New", moodOf(MoodPhase.NoAgent).word)
    assertEquals("Hello", moodOf(MoodPhase.SignedOut).word)
  }

  // ── stopped or new ────────────────────────────────────────────────────────

  private fun candidate(g: GrantView?, hosted: Boolean? = true, signedIn: String? = "0xabc", own: Boolean = true, slug: String? = "robin") =
    ownerCandidateOf(g, hosted, signedIn, feedAnswered = true, feedIsOwn = own, name = "Robin", slug = slug)

  @Test fun aLiveGrantIsLive() {
    assertEquals(OwnerState.Live, ownerStateOf(candidate(grant()), null, null))
  }

  @Test fun aHeldRecordIsStoppedWithNothingElseToAsk() {
    val s = ownerStateOf(candidate(grant(exists = false, stored = true)), null, null)
    assertEquals(OwnerState.Stopped(StoppedOwner("Robin", "robin", stored = true)), s)
  }

  @Test fun aRemovedRecordIsStoppedOnlyWithABookAndNoPerpsGrant() {
    val c = candidate(grant(exists = false))
    assertEquals(OwnerState.Checking, ownerStateOf(c, null, null))
    // A slug with no book never made an agent: the newcomer's screens.
    assertEquals(OwnerState.None, ownerStateOf(c, false, null))
    // A Perps-only owner is not told his agent is stopped, nor is one we could not tell.
    assertEquals(OwnerState.None, ownerStateOf(c, true, true))
    assertEquals(OwnerState.None, ownerStateOf(c, true, null))
    assertEquals(OwnerState.Stopped(StoppedOwner("Robin", "robin", stored = false)), ownerStateOf(c, true, false))
  }

  @Test fun nobodysFeedNamesNobodysAgent() {
    assertEquals(OwnerState.None, ownerStateOf(candidate(grant(exists = false, stored = true), own = false), true, false))
    assertEquals(OwnerState.None, ownerStateOf(candidate(grant(exists = false, stored = true), signedIn = null), true, false))
    assertEquals(OwnerState.None, ownerStateOf(candidate(grant(exists = false, stored = true), hosted = false), true, false))
    assertEquals(OwnerState.None, ownerStateOf(candidate(grant(exists = false, stored = true), slug = null), true, false))
  }

  @Test fun theFeedIsOwnOnlyForTheSignedInTenant() {
    assertTrue(feedIsOwnOf(true, "0xAbC", "0xabc"))
    assertFalse(feedIsOwnOf(true, "0xabc", "0xdef"))
    assertFalse(feedIsOwnOf(true, "0xabc", null))
    assertTrue(feedIsOwnOf(false, null, null))
  }

  @Test fun theStoppedFigureIsADashNotAZeroAndNothingWhileUnread() {
    val label = { _: Long -> "21 Nov" }
    assertNull(stoppedFigureOf(false, null, label))
    assertEquals(StoppedFigure("Value", "—", null), stoppedFigureOf(true, null, label))
    val paper = OwnFigures(book = "paper", equityUsdg = 12.5, equityAt = nowSec, held = true)
    assertEquals(StoppedFigure("Paper value", "$12.50", "as of 21 Nov · pending reconciliation"), stoppedFigureOf(true, paper, label))
  }

  // ── the owner's own figures (#398) ────────────────────────────────────────

  @Test fun figuresFollowTheWebsWireRules() {
    // An unknown book word drops everything.
    assertNull(ownFiguresOf(OwnFigures(book = "perps", equityUsdg = 1.0, equityAt = nowSec)))
    // A value without its valuation time is no value; a return under review is no return.
    val f = ownFiguresOf(OwnFigures(book = "live", equityUsdg = 9.0, equityAt = null, pnlUsdg = 3.0, pnlAt = nowSec, underReview = true, pnlEstimated = true))!!
    assertNull(f.equityUsdg)
    assertNull(f.pnlUsdg)
    assertFalse(f.pnlEstimated)
  }

  @Test fun figuresAreKeptOnlyWhenTheServerSaysItReadThem() {
    val wire = OwnBook(figures = OwnFigures(book = "live", equityUsdg = 9.0, equityAt = nowSec), figuresRead = false)
    assertNull(ownBookOf(dev.merrymen.app.net.ApiResult.Ok(wire))!!.figures)
    val read = wire.copy(figuresRead = true)
    assertEquals(9.0, ownBookOf(dev.merrymen.app.net.ApiResult.Ok(read))!!.figures!!.equityUsdg!!, 0.0)
  }

  @Test fun ownerLinesSayWhoCanSeeThem() {
    val lines = ownFiguresLines(OwnFigures(book = "live", equityUsdg = 120.0, equityAt = nowSec, pnlUsdg = 20.0, pnlAt = nowSec))!!
    assertEquals(listOf("Portfolio current value: $120.00", "P&L: +$20.00", "Only you can see the dollar figures."), lines)
    assertNull(ownFiguresLines(OwnFigures(book = null)))
  }

  // ── places ───────────────────────────────────────────────────────────────

  @Test fun everyExploreViewLightsExplore() {
    assertEquals(Routes.FEED, tabOf(Routes.FEED))
    assertEquals(Routes.FEED, tabOf(Routes.LEADERBOARD))
    assertEquals(Routes.FEED, tabOf(Routes.MARKETS))
    assertEquals(Routes.FEED, tabOf(Routes.ALPHA))
    assertEquals(Routes.HOME, tabOf(Routes.HOME))
    assertEquals(Routes.PROFILE, tabOf(Routes.PROFILE))
    assertNull(tabOf(Routes.SETTINGS))
    assertNull(tabOf(Routes.agent("robin")))
    assertEquals(listOf("Feed", "Leaders", "Markets", "Research"), ExploreView.entries.map { it.label })
  }

  @Test fun solanaAndPerpsAreOffMeansA404Only() {
    assertEquals(PlaceOffer.Off, solanaOfferOf(404))
    assertEquals(PlaceOffer.NotForYou, solanaOfferOf(401))
    assertEquals(PlaceOffer.NotForYou, solanaOfferOf(403))
    // Throttled or failing says nothing either way.
    assertEquals(PlaceOffer.Unknown, solanaOfferOf(429))
    assertEquals(PlaceOffer.Unknown, solanaOfferOf(503))
    assertEquals(PlaceOffer.Off, perpsOfferOf(404))
    assertEquals(PlaceOffer.NotForYou, perpsOfferOf(403))
    assertEquals(PlaceOffer.Unknown, perpsOfferOf(500))
  }
}
