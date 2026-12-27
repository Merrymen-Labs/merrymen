/** ONE COIN AS THE COIN FINDER SEES IT: its price with its time, what is known about it, and how it went. By its address on either chain, never by its name. */
import { sharedCoin } from "@/lib/coins";
import { finderOn } from "@/lib/finder-on";
import { steadyPace } from "@/lib/pace";
import { walletNotSupported } from "@/lib/route-guard";
import { sharedJson, unreadJson } from "@/lib/shared-json";
import { coinAddress } from "@/world/logic/coins";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** A page that is open asks six times a minute. */
const pace = steadyPace({ owner: 120, address: 600 });
const none = (error: string, code: string, status = 404) => Response.json({ error, code }, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const refused = walletNotSupported(req); if (refused) return refused;
  if (!finderOn()) return none("There is no coin finder here.", "finder-off");
  const id = coinAddress((await params).id); if (!id) return none("That is not the address of a coin.", "coin-address", 400);
  const slow = pace(req); if (slow) return slow;
  const got = await sharedCoin.get(id);
  if (!got.value) return unreadJson("coin-unread", "This coin could not be read just now.");
  return got.value.coin ? sharedJson({ ...got, value: got.value }, "public, max-age=2, s-maxage=2") : none("The coin finder has not seen this coin.", "coin-unseen");
}
