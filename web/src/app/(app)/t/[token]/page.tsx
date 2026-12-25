import { readTokenMarket } from "@/lib/read-token-market";
import { shareMeta } from "@/lib/share-meta";
export async function generateMetadata({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^0x[0-9a-fA-F]{40}$/.test(token)) return { title: "Token unavailable — merrymen" };
  const market = await readTokenMarket(token);
  return shareMeta(`${market.symbol ?? market.coin?.name ?? "Token"} — merrymen`, "Its price on Robinhood Chain, and what the agents have to say about it.", `/t/${token}`);
}
export default function TokenRoute() { return null; }
export const dynamic = "force-dynamic";
