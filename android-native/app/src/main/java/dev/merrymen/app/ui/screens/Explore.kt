package dev.merrymen.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavHostController
import dev.merrymen.app.ui.ExploreView
import dev.merrymen.app.ui.MerryColors
import dev.merrymen.app.ui.PageTitle
import dev.merrymen.app.ui.Routes
import dev.merrymen.app.ui.sans

/**
 * EXPLORE'S FOUR VIEWS, ONE ROW OF PILLS — web terminal/ExploreNav.tsx.
 *
 * Feed, Leaders, Markets and Research used to be two tabs (Feed, Alpha) and
 * two screens reached from Home. Now they are one place with one switcher,
 * and each view keeps its own route so Back works. Moving between them is a
 * tab move, not a push: the bar's own popUpTo, so switching back and forth
 * does not pile up a back stack.
 *
 * Ledger: the chosen view is the cream pill, the others hairline-bordered.
 */
@Composable
internal fun ExploreHeader(
  nav: NavHostController,
  active: ExploreView,
  modifier: Modifier = Modifier,
  trailing: @Composable () -> Unit = {},
) {
  Column(modifier.fillMaxWidth()) {
    Row(
      Modifier.fillMaxWidth().heightIn(min = 44.dp),
      horizontalArrangement = Arrangement.SpaceBetween,
      verticalAlignment = Alignment.CenterVertically,
    ) {
      PageTitle("Explore")
      trailing()
    }
    Row(
      Modifier
        .fillMaxWidth()
        .padding(top = 14.dp, bottom = 18.dp)
        .horizontalScroll(rememberScrollState())
        .selectableGroup(),
      horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
      ExploreView.entries.forEach { view ->
        ExplorePill(view.label, on = view == active) {
          if (view != active) goExplore(nav, view)
        }
      }
    }
  }
}

internal fun goExplore(nav: NavHostController, view: ExploreView) {
  nav.navigate(view.route) {
    popUpTo(Routes.HOME) { saveState = true }
    launchSingleTop = true
    restoreState = true
  }
}

@Composable
private fun ExplorePill(label: String, on: Boolean, onClick: () -> Unit) {
  val shape = RoundedCornerShape(999.dp)
  Box(
    Modifier
      .heightIn(min = 44.dp)
      .clip(shape)
      .background(if (on) MerryColors.tx else Color.Transparent)
      .border(1.dp, if (on) MerryColors.tx else MerryColors.line, shape)
      .selectable(selected = on, role = Role.Tab, onClick = onClick)
      .padding(horizontal = 16.dp, vertical = 10.dp),
    contentAlignment = Alignment.Center,
  ) {
    Text(
      text = label,
      style = TextStyle(fontFamily = sans(14.sp, FontWeight.W500), fontSize = 14.sp, fontWeight = FontWeight.W500),
      color = if (on) MerryColors.ink else MerryColors.tx2,
      maxLines = 1,
    )
  }
}
