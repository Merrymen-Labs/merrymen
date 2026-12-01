package dev.merrymen.app.net

import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject

/**
 * WHETHER THIS SERVER OFFERS SOLANA AND PERPS, asked the only way a phone can.
 *
 * The web is told by its own layout (`solanaEnabled()`, `perpsOffered()`),
 * which reads server environment no API returns. So the app asks the routes
 * that refuse when the place is off: every `/api/solana/` route answers 404
 * before it reads anything when Solana is off (lib/solana-api.ts
 * solanaResponse), and `/api/perps/offered?wallet=perps` answers 200 only
 * when paper Perps may be opened by this caller.
 *
 * READ, NEVER WRITTEN. Both are GETs; neither binds a wallet, starts a paper
 * account or signs anything. Those stay on the web's own screen.
 */
enum class PlaceOffer {
  /** The server said yes. */
  Offered,
  /** The server said this deployment does not offer it (404). */
  Off,
  /** The server answered, but not for this caller yet (signed out, not invited). */
  NotForYou,
  /** Never reached, or an answer this build cannot read: say nothing. */
  Unknown,
}

/**
 * Solana: 404 is off. 401/403 is a server that offers it to a signed-in
 * owner. 200 is offered, with [SolanaGlance.bound] saying whether this owner
 * already has an account there.
 */
data class SolanaGlance(val offer: PlaceOffer, val bound: Boolean?)

suspend fun MerrymenApi.solanaGlance(): SolanaGlance =
  when (val r = getJson<JsonElement>("/api/solana/status")) {
    is ApiResult.Ok -> {
      val binding = (r.value as? JsonObject)?.get("binding")
      SolanaGlance(PlaceOffer.Offered, bound = binding != null && binding !is JsonNull)
    }
    is ApiResult.Refused -> SolanaGlance(solanaOfferOf(r.status), null)
    is ApiResult.Unreachable -> SolanaGlance(PlaceOffer.Unknown, null)
  }

/** The status code alone, for a test. A 429 or a 5xx says nothing about whether it is offered. */
internal fun solanaOfferOf(status: Int): PlaceOffer = when (status) {
  404 -> PlaceOffer.Off
  401, 403 -> PlaceOffer.NotForYou
  else -> PlaceOffer.Unknown
}

suspend fun MerrymenApi.perpsOffer(): PlaceOffer =
  when (val r = getJson<JsonElement>("/api/perps/offered?wallet=perps")) {
    is ApiResult.Ok -> if ((r.value as? JsonObject)?.get("offered")?.toString() == "true") PlaceOffer.Offered else PlaceOffer.Unknown
    is ApiResult.Refused -> perpsOfferOf(r.status)
    is ApiResult.Unreachable -> PlaceOffer.Unknown
  }

/** 404 is a deployment without paper Perps; 401/403 is an invite or sign-in gate. */
internal fun perpsOfferOf(status: Int): PlaceOffer = when (status) {
  404 -> PlaceOffer.Off
  401, 403 -> PlaceOffer.NotForYou
  else -> PlaceOffer.Unknown
}

/**
 * DOES THIS LOGIN'S PERPS WALLET HOLD A GRANT? Asked only to tell a removed
 * Spot agent from an owner trading on Perps (owner-state.ts perpsReadWanted).
 * False where the deployment offers no Perps — no Perps wallet can be running
 * there; null when it could not be told, which the caller reads as "say
 * nothing", never as stopped.
 */
suspend fun MerrymenApi.perpsGrantHeld(): Boolean? {
  if (perpsOffer() == PlaceOffer.Off) return false
  return when (val r = getJson<GrantView>("/api/grants?wallet=perps")) {
    is ApiResult.Ok -> r.value.exists || r.value.stored == true
    else -> null
  }
}
