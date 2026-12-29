import { sharedCoin } from "@/lib/coins";
import { finderOn } from "@/lib/finder-on";
import { readTokenMarket } from "@/lib/read-token-market";
import { shareMeta } from "@/lib/share-meta";
import { solanaAddress } from "@/world/logic/coins";
export async function generateMetadata({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (finderOn() && solanaAddress(token)) {
    const seen = await sharedCoin.get(token);
    return shareMeta(`${seen.value?.coin?.symbol ?? "A coin on Solana"} · Merrymen`, "Its price on Solana, and what was checked about it.", `/t/${token}`);
  }
  if (!/^0x[0-9a-fA-F]{40}$/.test(token)) return { title: "No such coin · Merrymen" };
  const market = await readTokenMarket(token);
  return shareMeta(`${market.symbol ?? market.coin?.name ?? "A coin"} · Merrymen`, "Its price on Robinhood Chain, and what the agents have to say about it.", `/t/${token}`);
}
export default function TokenRoute() { return null; }
export const dynamic = "force-dynamic";
