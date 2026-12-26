package dev.merrymen.app.ui

import dev.merrymen.app.net.GrantView
import dev.merrymen.app.net.OwnFigures
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlin.math.ceil

/**
 * WHAT THE MERRYMAN IS DOING, IN THE WEB'S WORDS — Home, Chat and Me.
 *
 * Three web modules, ported as rules and not as pictures:
 *   - packages/core/src/autonomy.ts `autonomyOf`, the one verdict on whether
 *     the agent can act, in the order its arms run;
 *   - web/src/merryman/mood.ts `wordOf`/`moodOf`, the plain status word
 *     (Trading, Practising, Asleep, Needs you, Paused…) and his one sentence;
 *   - web/src/terminal/owner-state.ts, which tells a STOPPED owner from a
 *     newcomer, so an owner whose agent still exists is never invited to
 *     "Create your merryman".
 *
 * Every state is a reading of something the server said. A silent worker never
 * wears "Trading"; an unread heartbeat is not "Asleep"; an unread balance is
 * never "Add money". Pure, so ShellRulesTest runs every arm.
 */

enum class AutonomyState { Live, Paper, Blocked, Idle, Checking, NotRunning }

data class Autonomy(
  val state: AutonomyState,
  /** The rule behind a blocked or idle verdict: core's normalised rule, "expired", or null. */
  val rule: String?,
  val needsOwnerAction: Boolean,
  /** core `expiresSoon.days`: 1..3 whole days left, outside the expired arm. */
  val expiresSoonDays: Int?,
  /** core `action.kind == "add-funds"`: a MEASURED zero of real cash. */
  val addFunds: Boolean,
  /** The beat the server called stale, epoch seconds; set only for NotRunning. */
  val silentSinceSec: Long?,
)

/** core RENEW_SOON_DAYS. */
const val RENEW_SOON_DAYS = 3

/** core autonomy.ts OWNER_ACTION: only the owner's signature clears these. */
private val OWNER_ACTION_RULES = setOf("dead-policy", "grant-too-wide", "wrong-chain", "not-armed")

/** core normaliseRule: a rule this build does not know is dropped, never passed on. */
private val KNOWN_RULES = setOf(
  "not-armed", "dead-policy", "grant-too-wide", "no-executor",
  "live-not-enabled", "real-trading-not-open", "rollout-hold", "sells-only", "wrong-chain", "no-gas", "no-cash",
)

/** core autonomy.ts: no "Add funds" while practising by choice, or while Merrymen holds real trading back. */
private val NOT_FUNDING_RULES = setOf("live-not-enabled", "real-trading-not-open")

private fun GrantView.grantSeconds(key: String): Double? =
  ((grant as? JsonObject)?.get(key) as? JsonPrimitive)?.takeIf { !it.isString }?.content?.toDoubleOrNull()
    ?.takeIf { it.isFinite() }

/**
 * App.tsx's inputs to `autonomyOf`, from one /api/grants answer: expiry and
 * the days left from `grant.expiresAt`, the silent worker from the SERVER's
 * `workerStale` (never this phone's clock against a server time), and the
 * real cash only when the chain read answered.
 */
fun autonomyOf(g: GrantView, nowMs: Long): Autonomy {
  val rule = g.liveBlocker?.takeIf { it in KNOWN_RULES }
  val paper = g.mode == "paper"
  val expiresAt = g.grantSeconds("expiresAt")
  val expired = expiresAt != null && expiresAt * 1000 < nowMs
  val silentSince = if (g.workerStale == true) g.workerAliveAt else null
  val cash = usdgFromUnits(g.balances?.cashUsdg)
  val soonDays = expiresAt?.let { ceil((it * 1000 - nowMs) / 86_400_000.0).toInt() }

  fun v(state: AutonomyState, r: String? = rule, owner: Boolean = false, addFunds: Boolean = false, silent: Long? = null) =
    Autonomy(state, r, owner, null, addFunds, silent)

  val verdict = when {
    expired -> v(AutonomyState.Blocked, "expired", owner = true)
    // A blocker about a key the owner has since replaced: CHECKING, or NOT
    // RUNNING when the server says the worker has gone quiet meanwhile.
    rule != null && rule in OWNER_ACTION_RULES && blockerIsStale(g) ->
      if (silentSince != null) v(AutonomyState.NotRunning, silent = silentSince) else v(AutonomyState.Checking)
    rule != null && rule in OWNER_ACTION_RULES -> v(AutonomyState.Blocked, owner = true)
    silentSince != null -> v(AutonomyState.NotRunning, silent = silentSince)
    // Merrymen holds back every order, the pretend ones too: neither trading nor
    // practising, whichever book it keeps, and no money or signature lifts it.
    rule == "rollout-hold" -> v(AutonomyState.Idle)
    paper -> v(AutonomyState.Paper, addFunds = rule !in NOT_FUNDING_RULES && cash == 0.0)
    // The one rule that stands beside trading for real; any other is an older verdict's.
    g.mode == "live" -> v(AutonomyState.Live, r = rule?.takeIf { it == "sells-only" })
    else -> v(AutonomyState.Idle, addFunds = rule != "real-trading-not-open" && cash == 0.0)
  }
  // core expiresSoonOf: expiry is the blocked arm's own; 1..3 whole days otherwise.
  val soon = if (expired || soonDays == null || soonDays < 1 || soonDays > RENEW_SOON_DAYS) null else soonDays
  return verdict.copy(expiresSoonDays = soon)
}

enum class Tone { Good, Calm, Warn, Bad }

/** mood.ts Mood without the animation clip: the chip's word and his sentence. */
data class Mood(val word: String, val bubble: String?, val tone: Tone)

/**
 * mood.ts `wordOf` — the same verdict, kinder words. Never an all-caps
 * machine state: those stay in the API and the support logs.
 */
fun wordOf(state: AutonomyState?, recovery: Boolean = false, expired: Boolean = false, needsOwner: Boolean = false): String = when {
  recovery -> "Paused"
  expired -> "Needs you"
  else -> when (state) {
    AutonomyState.Live -> "Trading"
    AutonomyState.Paper -> "Practising"
    AutonomyState.Checking -> "Waking up"
    AutonomyState.NotRunning -> "Asleep"
    AutonomyState.Blocked -> if (needsOwner) "Needs you" else "Waiting"
    AutonomyState.Idle -> "Resting"
    null -> "Ready"
  }
}

/** Where the shell is before there is a live agent to read (mood.ts MoodInput.phase). */
enum class MoodPhase { Loading, Failed, SignedOut, NoAgent, Stopped }

/** mood.ts `moodOf` for a phase with no agent behind it. */
fun moodOf(phase: MoodPhase): Mood = when (phase) {
  MoodPhase.Loading -> Mood("…", null, Tone.Calm)
  MoodPhase.Failed -> Mood("Offline", "I can't reach camp right now. Trying again…", Tone.Warn)
  MoodPhase.SignedOut -> Mood("Hello", "Hi! I'm a merryman. Sign in and I'll trade for you.", Tone.Calm)
  MoodPhase.NoAgent -> Mood("New", "Dress me up, then choose how I start.", Tone.Calm)
  MoodPhase.Stopped -> Mood("Stopped", "Start me again when you're ready.", Tone.Calm)
}

/** mood.ts `moodOf` for an agent: [recovery] is a proven fleet recovery hold. */
fun moodOf(a: Autonomy, recovery: Boolean = false): Mood {
  if (recovery) return Mood("Paused", "Trading is paused while my books are double-checked. Your money stays put.", Tone.Calm)
  val word = wordOf(a.state, expired = a.rule == "expired", needsOwner = a.needsOwnerAction)
  if (a.rule == "expired") return Mood(word, "My trading pass ran out. Renew it and I'm back on the hunt.", Tone.Warn)
  return when (a.state) {
    AutonomyState.Blocked ->
      if (a.needsOwnerAction) Mood(word, blockerHeadline(a.rule) ?: "I need you for something before I can trade.", Tone.Warn)
      else Mood(word, "Something on our side is holding me up. We're on it.", Tone.Calm)
    // Only what the verdict knows: nothing is being placed or closed. No
    // promise that money is safe or that a restart is under way.
    AutonomyState.NotRunning -> Mood(word, "I've gone quiet, so I'm not placing or closing trades right now.", Tone.Warn)
    AutonomyState.Checking -> Mood(word, "Checking my new trading pass…", Tone.Calm)
    AutonomyState.Idle -> Mood(
      word,
      when {
        a.rule == "rollout-hold" -> "Merrymen is holding my orders back for now. There's nothing for you to do."
        a.addFunds -> "I've got nothing to trade with yet. Add money when you're ready."
        else -> "Nothing to trade right now."
      },
      Tone.Calm,
    )
    AutonomyState.Paper, AutonomyState.Live -> {
      val soon = a.expiresSoonDays
      val bubble = when {
        soon != null -> "My trading pass runs out in $soon day${if (soon == 1) "" else "s"}. Renew it so I keep going."
        a.state == AutonomyState.Paper -> "Practising with pretend money."
        a.rule == "sells-only" -> "For now I may only sell what I hold. There's nothing for you to do."
        else -> "Watching the market for a good shot."
      }
      Mood(word, bubble, if (soon != null) Tone.Warn else if (a.state == AutonomyState.Live) Tone.Good else Tone.Calm)
    }
  }
}

/** core ownerRemedy headlines for the owner-action rules, short enough for a bubble. */
private fun blockerHeadline(rule: String?): String? = when (rule) {
  "not-armed" -> "My trading permission isn't signed yet."
  "dead-policy", "grant-too-wide" -> "My trading permission needs signing again."
  "wrong-chain" -> "My trading permission is for another network."
  else -> null
}

/** Home's first action: renew when his pass ran out or runs out soon, Add money otherwise. */
fun renewFirst(a: Autonomy?, recovery: Boolean): Boolean =
  a != null && !recovery && (a.rule == "expired" || a.expiresSoonDays != null)

// ── stopped or new (owner-state.ts) ─────────────────────────────────────────

/** An owner's own agent, stopped: who it is. The one way back is /create, for both kinds. */
data class StoppedOwner(val name: String, val slug: String, val stored: Boolean)

sealed interface OwnerState {
  /** A live Spot grant: the screens draw the agent. */
  data object Live : OwnerState
  data class Stopped(val stopped: StoppedOwner) : OwnerState
  /** A read that tells "stopped" from "new" has not answered: claim neither. */
  data object Checking : OwnerState
  /** Nothing to say about an agent: the screens' own newcomer, loading or failed states. */
  data object None : OwnerState
}

/**
 * The candidate, before the owner's own book is asked: a final state, or the
 * name and slug that /own must confirm. Only a HOSTED, SIGNED-IN session can
 * have a stopped agent; a feed answered for nobody names nobody's agent.
 */
sealed interface OwnerCandidate {
  data class Final(val state: OwnerState) : OwnerCandidate
  data class Named(val name: String, val slug: String, val stored: Boolean) : OwnerCandidate
}

fun ownerCandidateOf(
  grants: GrantView?,
  hosted: Boolean?,
  signedIn: String?,
  feedAnswered: Boolean,
  feedIsOwn: Boolean,
  name: String?,
  slug: String?,
): OwnerCandidate {
  val g = grants ?: return OwnerCandidate.Final(OwnerState.None)
  if (g.exists) return OwnerCandidate.Final(OwnerState.Live)
  if (hosted != true || signedIn == null) return OwnerCandidate.Final(OwnerState.None)
  // A feed that has only failed must not hold a newcomer on "One moment…":
  // only a record the server says is held keeps waiting for its name.
  if (!feedAnswered) return OwnerCandidate.Final(if (g.stored == true) OwnerState.Checking else OwnerState.None)
  if (!feedIsOwn || slug.isNullOrBlank()) return OwnerCandidate.Final(OwnerState.None)
  return OwnerCandidate.Named(name?.takeIf { it.isNotBlank() } ?: slug, slug, g.stored == true)
}

/**
 * owner-state.ts ownerStateOf. A held record is a Spot agent that existed:
 * stopped, with nothing else to wait for. A removed one is told from a slug
 * that never made an agent only by the owner's own book (/own answers with a
 * book, or refuses), and from a Perps-only owner by the Perps wallet. This
 * app does not open Perps itself, so a removed record with a book is said as
 * stopped only when the Perps read says that wallet holds nothing.
 *
 * [ownBookAnswered]: null while /own is in flight, false when refused or
 * unreachable, true when it answered with a book. [perpsHeld]: null unread or
 * not asked, true when the Perps wallet holds a grant, false when it holds none.
 */
fun ownerStateOf(c: OwnerCandidate, ownBookAnswered: Boolean?, perpsHeld: Boolean?): OwnerState = when (c) {
  is OwnerCandidate.Final -> c.state
  is OwnerCandidate.Named -> when {
    c.stored -> OwnerState.Stopped(StoppedOwner(c.name, c.slug, stored = true))
    ownBookAnswered == null -> OwnerState.Checking
    !ownBookAnswered -> OwnerState.None
    perpsHeld == false -> OwnerState.Stopped(StoppedOwner(c.name, c.slug, stored = false))
    else -> OwnerState.None
  }
}

/** The stopped card's one figure (owner-state.ts stoppedFigure), from the owner-only read and nothing else. */
data class StoppedFigure(val label: String, val value: String, val note: String?)

fun stoppedFigureOf(bookAnswered: Boolean, f: OwnFigures?, dayLabel: (Long) -> String): StoppedFigure? {
  if (!bookAnswered) return null
  val label = if (f?.book == "paper") "Paper value" else "Value"
  if (f?.equityUsdg == null) return StoppedFigure(label, "—", null)
  val note = listOfNotNull(f.equityAt?.let { "as of " + dayLabel(it) }, if (f.held) "pending reconciliation" else null)
    .joinToString(" · ").ifEmpty { null }
  return StoppedFigure(label, accountUsd(f.equityUsdg), note)
}

// ── Explore (web terminal/nav.ts EXPLORE) ───────────────────────────────────

/**
 * EXPLORE'S FOUR VIEWS. Each is its own route here, as each is its own URL on
 * the web, so Back works and the bar lights Explore for all four.
 */
enum class ExploreView(val label: String, val route: String) {
  Feed("Feed", Routes.FEED),
  Leaders("Leaders", Routes.LEADERBOARD),
  Markets("Markets", Routes.MARKETS),
  Research("Research", Routes.ALPHA),
}

/** Which Explore view a route is, or null when it is not part of Explore. */
fun exploreViewOf(route: String?): ExploreView? = ExploreView.entries.firstOrNull { it.route == route }

/**
 * account-session.ts feedMatchesAccount: self-hosted has one operator; hosted,
 * the feed's tenant must be the signed-in wallet. A feed answered for another
 * session names nobody's agent here.
 */
fun feedIsOwnOf(hosted: Boolean?, signedIn: String?, tenant: String?): Boolean = when {
  hosted == false -> true
  signedIn == null || tenant == null -> false
  else -> tenant.equals(signedIn, ignoreCase = true)
}

/**
 * The owner's own figures on their profile, as Profile.tsx prints them for a
 * private book (agent-performance.ts ownerOnly): the value with its book's
 * label, the dollar P&L when it may be shown, and who can see them. Null when
 * there is nothing the owner-only read answered with.
 */
fun ownFiguresLines(f: OwnFigures?): List<String>? {
  f ?: return null
  if (f.equityUsdg == null && f.pnlUsdg == null) return null
  val book = if (f.book == "paper") "Paper" else "Portfolio"
  return buildList {
    add("$book current value: ${accountUsd(f.equityUsdg)}" + if (f.held) " (pending reconciliation)" else "")
    f.pnlUsdg?.let { add("P&L: " + (if (f.pnlEstimated) "≈ " else "") + (if (it > 0) "+" else "") + accountUsd(it)) }
    add("Only you can see the dollar figures.")
  }
}
