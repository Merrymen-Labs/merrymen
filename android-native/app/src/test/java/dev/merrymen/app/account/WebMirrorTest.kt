package dev.merrymen.app.account

import dev.merrymen.app.net.Fixtures
import dev.merrymen.app.net.SettingsEnvelope
import dev.merrymen.app.ui.BLOCKER_ADVICE
import dev.merrymen.app.ui.LIVE_OFF_HELD_MORE
import dev.merrymen.app.ui.LIVE_OFF_ORDERS_HELD_MORE
import dev.merrymen.app.ui.LiveHold
import dev.merrymen.app.ui.REJECT_LABELS
import dev.merrymen.app.ui.SettingsDraft
import dev.merrymen.app.ui.SettingsShown
import dev.merrymen.app.ui.blockerAdviceOf
import dev.merrymen.app.ui.liveHoldOf
import dev.merrymen.app.ui.liveTradingNote
import dev.merrymen.app.ui.liveTradingReadout
import dev.merrymen.app.ui.rejectRuleLabel
import java.io.File
import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test

/**
 * THE TWO MAPS THIS APP COPIES FROM ITS SIBLINGS, HELD AGAINST THEM.
 *
 * The blocker advice is web/src/lib/live-blocker.ts and the refusal labels are
 * worker/src/thesis-policy.ts. A copy drifts the day the original gains a rule
 * — the web's own drift tests exist because that happened twice — so this
 * parses each original's table and runs this app's lookup against every entry.
 * The unit-test working directory is app/, so the siblings are at ../../; a
 * checkout without them (the app built alone) skips rather than fails.
 */
class WebMirrorTest {
  private fun sibling(path: String): String? = File("../../$path").takeIf { it.isFile }?.readText()

  /** The quoted string starting at [from] in [src], with JS escapes undone. */
  private fun quoted(src: String, from: Int): Pair<String, Int> {
    val q = src[from]
    val out = StringBuilder()
    var i = from + 1
    while (src[i] != q) {
      if (src[i] == '\\') { out.append(src[i + 1]); i += 2 } else { out.append(src[i]); i++ }
    }
    return out.toString() to i + 1
  }

  @Test fun blockerAdviceMatchesLiveBlockerTs() {
    val src = sibling("web/src/lib/live-blocker.ts")
    assumeTrue("web/ is not beside this checkout", src != null)
    val body = src!!.substringAfter("const ADVICE").substringAfter("Object.freeze({").substringBefore("\n});")
    val entry = Regex("""(?m)^\s*"([a-z-]+)":\s*\{""")
    val seen = mutableSetOf<String>()
    for (m in entry.findAll(body)) {
      val rule = m.groupValues[1]
      val block = body.substring(m.range.last).substringBefore("\n  },")
      val sayAt = block.indexOf("say:")
      val start = block.indexOfAny(charArrayOf('"', '\''), sayAt)
      val say = quoted(block, start).first
      fun flag(name: String) = Regex("""$name:\s*(true|false)""").find(block)!!.groupValues[1].toBoolean()
      val mine = blockerAdviceOf(rule) ?: error("the app has no advice for \"$rule\"")
      assertEquals("say for $rule", say, mine.say)
      assertEquals("funding for $rule", flag("funding"), mine.funding)
      assertEquals("resign for $rule", flag("resign"), mine.resign)
      assertEquals("fault for $rule", flag("fault"), mine.fault)
      seen += rule
    }
    assertEquals("every rule the web advises on, and no other", seen, BLOCKER_ADVICE.keys)
  }

  /** The warning this app shows for a box in [ticked] over a saved [saved]: its lead, and the rest. */
  private fun liveNote(saved: Boolean, ticked: Boolean, hold: LiveHold?): Pair<String, String> {
    val env = LENIENT.decodeFromString(SettingsEnvelope.serializer(), Fixtures.text("probe-settings-signedout.json"))
    val shown = SettingsShown(
      env.copy(values = Json.parseToJsonElement("""{"liveTradingEnabled":$saved}""")),
      SettingsDraft().setBool("liveTradingEnabled", ticked),
    )
    val note = liveTradingNote(shown, hold) ?: error("no warning for saved=$saved ticked=$ticked")
    return note.lead.trim() to note.body.trim()
  }

  /**
   * THE LIVE TRADING SWITCH SAYS WHAT THE WEB'S SAYS — every sentence in
   * live-trading-words.ts, for an agent nothing is held back for and for each
   * way Merrymen itself holds one back, with practice on and off, against what
   * this app's own functions hand the form. Both ways: a sentence the web gained,
   * or reworded, fails here too.
   */
  @Test fun liveTradingSentencesMatchLiveTradingWordsTs() {
    val src = sibling("web/src/lib/live-trading-words.ts")
    assumeTrue("web/ is not beside this checkout", src != null)
    val q = "\""
    // A sentence written over several lines is one once its pieces are joined;
    // the names of the holds are quoted there too, and are one word each; what a
    // comment quotes is nobody's sentence.
    val words = src!!.substringAfter("export function liveTradingWords(")
      .replace(Regex("(?m)^\\s*//.*$"), "").replace(Regex("$q\\s*\\+\\s*$q"), "")
    val web = Regex("$q([^$q]*)$q").findAll(words).map { it.groupValues[1].trim() }.filter { ' ' in it }.toSet()
    val holds = LiveHold.entries + null
    val mine = buildSet {
      for (hold in holds) {
        for (practises in listOf(true, false)) {
          with(liveTradingReadout(true, hold, practises)) { add(unit); add(hint) }
          add(liveTradingReadout(false, hold, practises).unit)
        }
        with(liveNote(saved = false, ticked = true, hold = hold)) { add(first); add(second) }
      }
      add(liveTradingReadout(false).hint)
      add(LIVE_OFF_HELD_MORE.trim())
      add(LIVE_OFF_ORDERS_HELD_MORE.trim())
    }
    assertEquals(web, mine)
    // OFF under a hold is OFF, with one sentence more.
    assertEquals(liveTradingReadout(false).unit, liveTradingReadout(false, LiveHold.NotOpen).unit)
    assertEquals(liveTradingReadout(false).hint + LIVE_OFF_HELD_MORE, liveTradingReadout(false, LiveHold.NotOpen).hint)
    assertEquals(liveTradingReadout(false).hint + LIVE_OFF_ORDERS_HELD_MORE, liveTradingReadout(false, LiveHold.OrdersHeld).hint)
    // It practises while OFF only with practice on, and never while every order is held.
    assertFalse(liveTradingReadout(false, null, practises = false).unit.contains("practising"))
    for (practises in listOf(true, false)) {
      assertFalse(liveTradingReadout(false, LiveHold.OrdersHeld, practises).unit.contains("practising"))
    }
    // The rules that mean held are the web's.
    val rules = mapOf("real-trading-not-open" to LiveHold.NotOpen, "rollout-hold" to LiveHold.OrdersHeld, "sells-only" to LiveHold.SellsOnly)
    val names = mapOf(LiveHold.NotOpen to "not-open", LiveHold.OrdersHeld to "orders-held", LiveHold.SellsOnly to "sells-only")
    val byRule = Regex("""case "([a-z-]+)":\s*return "([a-z-]+)";""")
      .findAll(src.substringAfter("export function liveHoldOf(").substringBefore("default:"))
      .associate { it.groupValues[1] to it.groupValues[2] }
    assertEquals(byRule, rules.mapValues { names[it.value] })
    for (rule in BLOCKER_ADVICE.keys) assertEquals(rule, rules[rule], liveHoldOf(rule))
    assertNull(liveHoldOf(null))
  }

  /**
   * The one warning that is not in live-trading-words.ts: real money switched
   * off, the positions left unmanaged. Both phones say it word for word, out of
   * the book the iPhone's copy is exported from (ios-native/Signing/export-copy.mjs).
   */
  @Test fun theRealPositionsWarningMatchesTheSharedBook() {
    val src = sibling("web/src/lib/messages/en.ts")
    assumeTrue("web/ is not beside this checkout", src != null)
    fun said(key: String) = Regex(""""settings\.text\.$key": "([^"]+)"""").find(src!!)?.groupValues?.get(1) ?: error("no $key in en.ts")
    val book = said("ifYourAgentHolds") to said("inPaperModeIt")
    for (hold in LiveHold.entries + null) {
      assertEquals("a hold changes nothing about it", book, liveNote(saved = true, ticked = false, hold = hold))
    }
  }

  @Test fun rejectLabelsMatchThesisPolicyTs() {
    val src = sibling("worker/src/thesis-policy.ts")
    assumeTrue("worker/ is not beside this checkout", src != null)
    val body = src!!.substringAfter("const R: Readonly<Record<string, string>> = Object.freeze({").substringBefore("\n});")
    val key = Regex("""(?m)^\s*(?:"([a-z-]+)"|([a-z]+)):\s*""")
    val seen = mutableMapOf<String, String>()
    for (m in key.findAll(body)) {
      val rule = m.groupValues[1].ifEmpty { m.groupValues[2] }
      val start = m.range.last + 1
      if (start >= body.length || (body[start] != '"' && body[start] != '\'')) continue
      seen[rule] = quoted(body, start).first
    }
    assertEquals(seen, REJECT_LABELS)
    for ((rule, label) in seen) assertEquals(label, rejectRuleLabel(rule))
  }

  private companion object {
    val LENIENT = Json { ignoreUnknownKeys = true }
  }
}
