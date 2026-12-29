/**
 * ONE COIN'S PAGE, read once for everybody who has it open. Who holds it and
 * for how much is in it, for owners who publish their dollars, so what is kept
 * goes the moment somebody stops (shown-dollars.ts) and nobody else stores it.
 */
import { publicEvidence, readPoolEvidence } from "../../../../../../worker/src/venues/pool-evidence";
import { NextResponse } from "next/server";
import { readToken } from "@/lib/read-token";
import { readTokenMarket, unreadTokenMarket } from "@/lib/read-token-market";
import { readCandles, type CandleRead, type CandleWindow } from "@/lib/read-candles";
import { steadyPace } from "@/lib/pace";
import { walletNotSupported } from "@/lib/route-guard";
import { sharedAnswers } from "@/lib/shared-answer";
import { sharedJson, unreadJson } from "@/lib/shared-json";
import { onDollarsChange } from "@/lib/shown-dollars";
import { within } from "@/lib/within";
export const dynamic = "force-dynamic";

/** What the outside world may take, for the price and then for the bars. Who holds the coin is ours, and is never kept back for it. */
const PRICE_MS = 900, BARS_MS = 900;
/** The bars did not come in time. As read-candles.ts says it when nobody answers. */
const LATE_BARS: CandleRead = { state: "refused", reason: "unreachable", candles: [], base: null, quoteSymbol: null, interval: 0, label: "", gaps: 0, lastBarAgeSec: null };

async function readPage(key: string) {
  const [address, window, activity] = key.split("/") as [string, CandleWindow, string];
  const ledger=await readToken(address);
  const market=await within(PRICE_MS,readTokenMarket(address,ledger.symbol),()=>unreadTokenMarket(address,ledger.symbol));
  const [candles, evidence] = await Promise.all([
    market.coin ? within(BARS_MS,readCandles(market.coin.poolId,address,window),()=>LATE_BARS) : null,
    // Trade senders are read only to be counted; publicEvidence strips them
    // so no list of wallet addresses ships to a browser or a phone.
    market.coin && activity === "1"
      ? within(BARS_MS,readPoolEvidence(market.coin.poolId,address).then(publicEvidence).catch(() => null),()=>null) : null,
  ]);
  return {ledger,market,candles,evidence};
}

const pages = sharedAnswers<Awaited<ReturnType<typeof readPage>>>({
  read: readPage,
  // What was not read is said in the page itself; such a page is given out,
  // but never kept, and never takes the place of a whole one.
  ok: (page) => page.ledger.fillsRead && page.market.read !== "unread" && page.candles?.state !== "refused",
  freshMs: 5_000,
  staleMs: 30_000,
  keepMs: 2 * 60_000,
  waitMs: 2_500,
  // What it asks outside has limits of its own, so only our own database can be late here.
  ours: true,
  max: 300,
});
onDollarsChange(pages.forget);

/** Only what has to be read anew is counted: a page that is kept costs nothing, however many look at it. A coin takes two of these and one more for each other window of its chart, so an owner may open a coin every second. */
const pace = steadyPace({ owner: 120, address: 600 });

export async function GET(req:Request,{params}:{params:Promise<{address:string}>}) {
  const walletRefused = walletNotSupported(req);
  if (walletRefused) return walletRefused;
  const {address}=await params;
  if(!/^0x[0-9a-fA-F]{40}$/.test(address)) return NextResponse.json({error:"Invalid token"},{status:400});
  const query=new URL(req.url).searchParams;
  const requested=query.get("window");
  const window=requested==="15m" || requested==="4h" || requested==="1d" ? requested : "1h";
  const key=`${address.toLowerCase()}/${window}/${query.get("activity")==="1" ? "1" : "0"}`;
  const slow=pages.has(key) ? null : pace(req);
  if(slow) return slow;
  const got=await pages.get(key);
  if(!got.value) return unreadJson("coin-unread","This coin could not be read right now.");
  return sharedJson({...got,value:got.value},"no-store");
}
