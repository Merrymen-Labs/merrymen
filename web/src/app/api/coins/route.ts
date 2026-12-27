/** THE COINS OF BOTH CHAINS, RIGHT NOW: the busiest and the newest the coin finder sees. The same for everybody, read once for everybody (lib/coins.ts). */
import { sharedCoins } from "@/lib/coins";
import { finderOn } from "@/lib/finder-on";
import { walletNotSupported } from "@/lib/route-guard";
import { sharedJson, unreadJson } from "@/lib/shared-json";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const refused = walletNotSupported(req); if (refused) return refused;
  if (!finderOn()) return Response.json({ error: "There is no coin finder here.", code: "finder-off" }, { status: 404, headers: { "Cache-Control": "no-store" } });
  const got = await sharedCoins.get();
  return got.value ? sharedJson({ ...got, value: got.value }, "public, max-age=2, s-maxage=2") : unreadJson("coins-unread", "The list of coins could not be read just now.");
}
