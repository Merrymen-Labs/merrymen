package dev.merrymen.app.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.navigation.NavHostController
import dev.merrymen.app.LocalContainer
import dev.merrymen.app.ui.AgentFace
import dev.merrymen.app.ui.ExploreView
import dev.merrymen.app.ui.MerryColors
import dev.merrymen.app.ui.Routes
import dev.merrymen.app.ui.feed.BOARD_EVERY_MS
import dev.merrymen.app.ui.feed.ReadState
import dev.merrymen.app.ui.feed.pollWhileResumed
import dev.merrymen.app.ui.feed.staleLine
import kotlinx.coroutines.launch

/**
 * TOP MERRYMEN — web Home.tsx's leaderboard teaser: three agents, and the
 * way to the whole board, which lives in Explore → Leaders now. The quick
 * chips to Agents, Activity and Markets went with #377: those are Explore's
 * views, one press away in the bar.
 *
 * This is discovery, not a ranking: the fast directory deliberately does not
 * read accounting, so no return is drawn from figures it never read.
 */
@Composable
internal fun HomeLeaders(nav: NavHostController, modifier: Modifier = Modifier) {
  val c = LocalContainer.current
  val turn by c.repo.serverTurn.collectAsState()
  val reads = remember(c.publicDirectory, turn) { c.publicDirectory.forTurn(turn) }
  val slot by reads.board.collectAsState()
  val lifecycle = LocalLifecycleOwner.current.lifecycle
  val scope = rememberCoroutineScope()
  LaunchedEffect(reads, lifecycle) {
    if (c.api.servers.holds(turn)) lifecycle.pollWhileResumed(listOf(reads.loop))
  }
  Column(modifier.fillMaxWidth().semantics { contentDescription = "Top merrymen" }) {
    EyebrowLabel("Top merrymen", Modifier.padding(bottom = 6.dp))
    val board = slot.body
    when {
      board != null && slot.state == ReadState.OK -> {
        if (board.agents.isEmpty()) {
          Text("No public agents to show yet.", color = MerryColors.tx2, fontSize = 14.sp)
        } else {
          board.agents.take(3).forEach { agent ->
            val slug = agent.slug
            val name = agent.name ?: slug ?: "Agent"
            Row(
              Modifier.fillMaxWidth()
                .clickable(enabled = slug != null, role = Role.Button) { slug?.let { nav.navigate(Routes.agent(it)) } }
                .padding(vertical = 10.dp),
              horizontalArrangement = Arrangement.spacedBy(12.dp),
              verticalAlignment = Alignment.CenterVertically,
            ) {
              AgentFace(slug = slug, name = name, size = 32.dp)
              Column(Modifier.weight(1f)) {
                Text(name, color = MerryColors.tx, fontSize = 15.sp, fontWeight = FontWeight.Medium)
                agent.handle?.trim()?.removePrefix("@")?.takeIf { agent.handleVerified == true && it.isNotBlank() }?.let {
                  Text("@$it", color = MerryColors.tx2, fontSize = 12.sp)
                }
              }
              // The same plain words as the status chip, never the machine state.
              val mode = when {
                agent.notRunning -> "Asleep"
                agent.mode == "paper" -> "Practising"
                agent.mode == "live" -> "Trading"
                agent.mode == "idle" -> "Resting"
                else -> null
              }
              mode?.let { Text(it, color = MerryColors.tx2, fontSize = 12.sp) }
            }
            Box(Modifier.fillMaxWidth().height(1.dp).background(MerryColors.line))
          }
        }
        val now = System.currentTimeMillis()
        val freshness = staleLine(slot, "agents", now)
          ?: slot.okAtMs?.takeIf { now - it >= BOARD_EVERY_MS }?.let { "Showing the last loaded agents while we refresh." }
        freshness?.let { Text(it, Modifier.padding(top = 8.dp), color = MerryColors.tx2, fontSize = 12.sp) }
      }
      slot.failure != null -> {
        Text("Agents couldn’t load just now.", color = MerryColors.tx2, fontSize = 14.sp)
        TextButton(onClick = { scope.launch { reads.loop.readNow(System.currentTimeMillis()) } }) {
          Text("Try again", color = MerryColors.tx)
        }
      }
      else -> Text("Loading agents…", color = MerryColors.tx2, fontSize = 14.sp)
    }
    LinkChip("See the whole leaderboard in Explore", Modifier.fillMaxWidth().padding(top = 14.dp)) {
      goExplore(nav, ExploreView.Leaders)
    }
  }
}
