package dev.merrymen.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import dev.merrymen.app.LocalContainer
import dev.merrymen.app.net.ownBook
import dev.merrymen.app.net.perpsGrantHeld
import dev.merrymen.app.ui.MoodPhase
import dev.merrymen.app.ui.OwnerCandidate
import dev.merrymen.app.ui.OwnerState
import dev.merrymen.app.ui.moodOf
import dev.merrymen.app.ui.ownBookOf
import dev.merrymen.app.ui.ownerStateOf
import dev.merrymen.app.ui.stoppedFigureOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import androidx.navigation.NavHostController
import dev.merrymen.app.ui.AgentFace
import dev.merrymen.app.ui.CardRadius
import dev.merrymen.app.ui.MerryColors
import dev.merrymen.app.ui.Mood
import dev.merrymen.app.ui.Routes
import dev.merrymen.app.ui.StoppedFigure
import dev.merrymen.app.ui.StoppedOwner
import dev.merrymen.app.ui.Tone
import dev.merrymen.app.ui.mono
import dev.merrymen.app.ui.sans

/**
 * HOME IS YOUR MERRYMAN — web screens/Home.tsx since #377.
 *
 * One question, "how is my merryman doing?", answered by him (his status word
 * and sentence are readings of the agent: Merryman.kt moodOf), the balance,
 * and the three things to do next. The web draws him in 3D; the phone draws
 * his face and keeps the readings, which are the part that carries meaning.
 * His wardrobe opens the web's own dressing room ("Dress").
 *
 * Ledger: the hero is the one bordered block; the next thing to do is a cream
 * pill; everything else is a hairline.
 */
@Composable
internal fun MerrymanHero(
  slug: String?,
  name: String,
  mood: Mood,
  modifier: Modifier = Modifier,
  content: @Composable ColumnScope.() -> Unit,
) {
  val shape = RoundedCornerShape(CardRadius)
  Column(
    modifier
      .fillMaxWidth()
      .clip(shape)
      .border(1.dp, MerryColors.line, shape)
      .background(MerryColors.card)
      .padding(18.dp),
  ) {
    Row(horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) {
      AgentFace(slug = slug, name = name, size = 56.dp)
      Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
        StatusChip(mood.word, mood.tone)
        mood.bubble?.let {
          Prose(it, 15.sp, 21.sp, MerryColors.tx, modifier = Modifier.semantics { contentDescription = "$name says: $it" })
        }
      }
    }
    Column(Modifier.fillMaxWidth().padding(top = 18.dp)) { content() }
  }
}

/**
 * ONE PLAIN WORD — Trading, Practising, Asleep, Needs you, Paused — never the
 * machine state. A small "on" dot carries the tone; lime only for a live,
 * trading agent (Ledger rule 5), warm for one that needs the owner.
 */
@Composable
internal fun StatusChip(word: String, tone: Tone) {
  val dot = when (tone) {
    Tone.Good -> MerryColors.lime
    Tone.Warn -> MerryColors.warn
    Tone.Bad -> MerryColors.down
    Tone.Calm -> MerryColors.faint
  }
  val shape = RoundedCornerShape(999.dp)
  Row(
    Modifier
      .border(1.dp, MerryColors.line, shape)
      .padding(horizontal = 10.dp, vertical = 4.dp)
      .semantics { contentDescription = "Status: $word" },
    horizontalArrangement = Arrangement.spacedBy(6.dp),
    verticalAlignment = Alignment.CenterVertically,
  ) {
    Box(Modifier.size(7.dp).background(dot, CircleShape))
    Text(word, style = TextStyle(fontFamily = sans(12.sp, FontWeight.W500), fontSize = 12.sp, fontWeight = FontWeight.W500), color = MerryColors.tx)
  }
}

/** `.mm-hero-name` + the balance label: name above, mono label, then the figure. */
@Composable
internal fun HeroBalance(name: String, label: String, value: Double?, change: String?, changeUp: Boolean?, onClick: () -> Unit) {
  Column(Modifier.fillMaxWidth().clickable(role = Role.Button, onClick = onClick)) {
    Text(
      name,
      style = TextStyle(fontFamily = sans(20.sp), fontSize = 20.sp, letterSpacing = (-0.02).em),
      color = MerryColors.tx,
    )
    EyebrowLabel(label, Modifier.padding(top = 12.dp, bottom = 6.dp))
    PixelBalance(value)
    change?.let {
      Prose(it, 14.sp, 20.sp, if (changeUp == false) MerryColors.down else MerryColors.up, weight = FontWeight.W500, modifier = Modifier.padding(top = 6.dp))
    }
  }
}

/** Ledger rule 4: labels are small, mono, upper case and faint. */
@Composable
internal fun EyebrowLabel(text: String, modifier: Modifier = Modifier) {
  Text(
    text.uppercase(),
    modifier = modifier,
    style = TextStyle(fontFamily = mono, fontSize = 11.sp, letterSpacing = 0.08.em, lineHeight = 14.sp),
    color = MerryColors.faint,
  )
}

/** One of Home's big actions. [primary] is the cream pill: the next thing to do. */
data class HeroAction(val label: String, val primary: Boolean = false, val onClick: () -> Unit)

/**
 * `.mm-actions` — up to three on one line at 360dp; stacked when the user's
 * font size leaves too little width for three labels.
 */
@Composable
internal fun HeroActions(actions: List<HeroAction>, modifier: Modifier = Modifier) {
  BoxWithConstraints(modifier.fillMaxWidth()) {
    val perButton = maxWidth.value / actions.size.coerceAtLeast(1) / LocalDensity.current.fontScale
    if (perButton < 96f) {
      Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        actions.forEach { ActionPill(it, Modifier.fillMaxWidth()) }
      }
    } else {
      Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        actions.forEach { ActionPill(it, Modifier.weight(if (it.primary) 1.4f else 1f)) }
      }
    }
  }
}

@Composable
private fun ActionPill(a: HeroAction, modifier: Modifier) {
  val shape = RoundedCornerShape(999.dp)
  Box(
    modifier
      .heightIn(min = 48.dp)
      .clip(shape)
      .background(if (a.primary) MerryColors.tx else Color.Transparent)
      .border(1.dp, if (a.primary) MerryColors.tx else MerryColors.line, shape)
      .clickable(role = Role.Button, onClick = a.onClick)
      .padding(horizontal = 14.dp, vertical = 12.dp),
    contentAlignment = Alignment.Center,
  ) {
    Text(
      a.label,
      textAlign = TextAlign.Center,
      style = TextStyle(fontFamily = sans(15.sp, FontWeight.W500), fontSize = 15.sp, fontWeight = FontWeight.W500, lineHeight = 19.sp),
      color = if (a.primary) MerryColors.ink else MerryColors.tx,
    )
  }
}

/**
 * THE STOPPED CARD'S WORDS AND FIGURE — web StoppedAgent.tsx. Two sentences,
 * the owner's own value when it was read, and nothing that promises the same
 * book after a restart.
 */
@Composable
internal fun StoppedWords(stopped: StoppedOwner, figure: StoppedFigure?) {
  Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
    Text(
      "${stopped.name} is stopped",
      modifier = Modifier.semantics { heading() },
      style = TextStyle(fontFamily = sans(26.sp), fontSize = 26.sp, lineHeight = 30.sp, letterSpacing = (-0.04).em),
      color = MerryColors.tx,
    )
    Prose("It isn't trading. Its record and profile are kept.", 15.sp, 22.sp, MerryColors.tx2)
    figure?.let { f ->
      Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.Bottom) {
        EyebrowLabel(f.label, Modifier.padding(bottom = 3.dp))
        Text(f.value, style = TextStyle(fontFamily = sans(20.sp, FontWeight.W500), fontSize = 20.sp, fontWeight = FontWeight.W500), color = MerryColors.tx)
      }
      f.note?.let { Prose(it, 12.sp, 16.sp, MerryColors.faint) }
    }
  }
}

/** The invitation, for a newcomer: web Home.tsx's "Meet your merryman." */
@Composable
internal fun MeetWords() {
  Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
    Text(
      "Meet your merryman.",
      modifier = Modifier.semantics { heading() },
      style = TextStyle(fontFamily = sans(30.sp), fontSize = 30.sp, lineHeight = 33.sp, letterSpacing = (-0.04).em),
      color = MerryColors.tx,
    )
    Prose(
      "He trades for you inside your limits and explains every move. Start with pretend money — no risk.",
      15.sp, 22.sp, MerryColors.tx2,
    )
  }
}

/**
 * SHORTCUTS — web Home.tsx `.home-quick`: taking money out, his limits, his
 * wallet and its permission, settings, and stopping him. Links only: every
 * control stays on its own screen behind its own confirmation, and the four
 * that end in a signature are the web's own screens (WebAuth).
 */
@Composable
internal fun HomeShortcuts(nav: NavHostController, modifier: Modifier = Modifier) {
  val tiles = listOf(
    "Withdraw" to { nav.navigate(Routes.web("/withdraw", "Withdraw")) },
    "Limits" to { nav.navigate(Routes.web("/limits", "Trading limits")) },
    "Wallet" to { nav.navigate(Routes.web("/grant", "Wallet & permissions")) },
    "Settings" to { nav.navigate(Routes.SETTINGS) },
    "Stop" to { nav.navigate(Routes.web("/grant#permission-security", "Stop your agent")) },
  )
  BoxWithConstraints(modifier.fillMaxWidth()) {
    // Five fit a 360dp phone at the default size; larger text wraps to rows of three.
    val perRow = if (maxWidth.value / LocalDensity.current.fontScale >= 340f) 5 else 3
    Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
      tiles.chunked(perRow).forEach { row ->
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
          row.forEach { (label, go) -> ShortcutTile(label, stop = label == "Stop", onClick = go) }
          repeat(perRow - row.size) { Box(Modifier.weight(1f)) }
        }
      }
    }
  }
}

@Composable
private fun RowScope.ShortcutTile(label: String, stop: Boolean, onClick: () -> Unit) {
  val shape = RoundedCornerShape(12.dp)
  Box(
    Modifier
      .weight(1f)
      .heightIn(min = 48.dp)
      .clip(shape)
      .border(1.dp, if (stop) MerryColors.down.copy(alpha = 0.55f) else MerryColors.line, shape)
      .clickable(role = Role.Button, onClick = onClick)
      .padding(horizontal = 4.dp, vertical = 10.dp),
    contentAlignment = Alignment.Center,
  ) {
    Text(
      label,
      textAlign = TextAlign.Center,
      style = TextStyle(fontFamily = sans(12.sp, FontWeight.W500), fontSize = 12.sp, fontWeight = FontWeight.W500),
      color = if (stop) MerryColors.down else MerryColors.tx,
      maxLines = 1,
    )
  }
}

/** A hairline row that leads somewhere: "Trades & P&L", "Dress your merryman", Solana, Perps. */
@Composable
internal fun PlaceRow(title: String, detail: String? = null, modifier: Modifier = Modifier, onClick: () -> Unit) {
  Column(modifier.fillMaxWidth()) {
    Row(
      Modifier
        .fillMaxWidth()
        .heightIn(min = 52.dp)
        .clickable(role = Role.Button, onClick = onClick)
        .padding(vertical = 12.dp),
      horizontalArrangement = Arrangement.spacedBy(12.dp),
      verticalAlignment = Alignment.CenterVertically,
    ) {
      Column(Modifier.weight(1f)) {
        Text(title, style = TextStyle(fontFamily = sans(16.sp, FontWeight.W500), fontSize = 16.sp, fontWeight = FontWeight.W500), color = MerryColors.tx)
        detail?.let { Prose(it, 13.sp, 18.sp, MerryColors.tx2, modifier = Modifier.padding(top = 2.dp)) }
      }
      Text("↗", style = TextStyle(fontFamily = sans(18.sp), fontSize = 18.sp), color = MerryColors.faint)
    }
    Box(Modifier.fillMaxWidth().height(1.dp).background(MerryColors.line))
  }
}

/**
 * NOBODY'S AGENT YET, OR NOBODY SIGNED IN: the invitation (web Home.tsx).
 * Create and Dress are the web's own screens; a signed-out reader also gets
 * the way back in for a merryman they already have.
 */
@Composable
internal fun InvitationHero(nav: NavHostController, phase: MoodPhase, signIn: Boolean) {
  MerrymanHero(slug = null, name = "Your merryman", mood = moodOf(phase)) {
    MeetWords()
    HeroActions(
      listOf(
        HeroAction("Create your merryman", primary = true) { nav.navigate(Routes.web("/create", "Create your merryman")) },
        HeroAction("Dress him first") { nav.navigate(Routes.web("/wardrobe", "Dress your merryman")) },
      ),
      Modifier.padding(top = 18.dp),
    )
    if (signIn) {
      Prose(
        "Already have a merryman? Sign in with the email or X account you made him with.",
        14.sp, 20.sp, MerryColors.tx2, modifier = Modifier.padding(top = 18.dp, bottom = 10.dp),
      )
      HeroActions(listOf(HeroAction("Sign in") { nav.navigate(Routes.SIGN_IN) }))
    }
  }
}

/** The owner-only /own answer: [book] null when refused or unreachable. Null wrapper = still asking. */
private class OwnRead(val book: dev.merrymen.app.net.OwnBook?)
private class PerpsRead(val held: Boolean?)

/**
 * NO LIVE GRANT, SIGNED IN — stopped, still being told apart, or new.
 *
 * For a held record the answer is already "stopped". For a removed one the
 * owner's own book decides (a slug with no book never made an agent), and
 * the Perps wallet keeps a Perps-only owner from being told his agent is
 * stopped. The figure on the card comes from /own and nothing else.
 */
@Composable
internal fun NoLiveGrant(nav: NavHostController, candidate: OwnerCandidate) {
  val c = LocalContainer.current
  val named = candidate as? OwnerCandidate.Named
  val own by produceState<OwnRead?>(null, named?.slug) {
    value = null
    if (named != null) value = OwnRead(ownBookOf(c.api.ownBook(named.slug)))
  }
  val wantPerps = named != null && !named.stored && own?.book != null
  val perps by produceState<PerpsRead?>(null, named?.slug, wantPerps) {
    value = null
    if (wantPerps) value = PerpsRead(c.api.perpsGrantHeld())
  }
  val state = if (wantPerps && perps == null) OwnerState.Checking
  else ownerStateOf(candidate, own?.let { it.book != null }, perps?.held)

  when (state) {
    is OwnerState.Stopped -> {
      val s = state.stopped
      val figure = stoppedFigureOf(own?.book != null, own?.book?.figures, ::dayLabelOf)
      MerrymanHero(slug = s.slug, name = s.name, mood = moodOf(MoodPhase.Stopped)) {
        StoppedWords(s, figure)
        HeroActions(
          listOf(
            // ONE WAY BACK, for a held record and a removed one alike: /create
            // sends a saved wallet to its renewal and signs a login-owned
            // agent again otherwise (owner-state.ts Restart).
            HeroAction("Start it again", primary = true) { nav.navigate(Routes.web("/create", "Start it again")) },
            HeroAction("View profile") { nav.navigate(Routes.agent(s.slug)) },
          ),
          Modifier.padding(top = 18.dp),
        )
      }
    }
    OwnerState.Checking -> MerrymanHero(slug = named?.slug, name = named?.name ?: "Your merryman", mood = moodOf(MoodPhase.Loading)) {
      Prose("One moment…", 20.sp, 26.sp, MerryColors.tx)
    }
    OwnerState.Live, OwnerState.None -> InvitationHero(nav, MoodPhase.NoAgent, signIn = false)
  }
}

/** `dayLabel` for a valuation time in epoch seconds: "21 Nov", in the phone's own locale. */
internal fun dayLabelOf(epochSec: Long): String =
  java.time.format.DateTimeFormatter.ofPattern("d MMM", java.util.Locale.getDefault())
    .format(java.time.Instant.ofEpochSecond(epochSec).atZone(java.time.ZoneId.systemDefault()))
