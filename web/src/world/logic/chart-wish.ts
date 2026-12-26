/**
 * WHICH CHART SOMEBODY ASKED FOR, spoken or written alike. Pure: from here no word goes to an agent and no money moves.
 *
 * "Show me the chart of Bitcoin" shows it. "Where would you go long, where short?" shows it with what the agent would do.
 * An order ("long Bitcoin with $20") is neither: it stays an order and goes the way of every order.
 */
export type ChartWish = { market: string; asks: "chart" | "sides" };

/** What people call a market, and how our venue calls it. */
const NAMES: Record<string, string> = {
  bitcoin: "BTC", btc: "BTC", ethereum: "ETH", ether: "ETH", eth: "ETH", solana: "SOL", sol: "SOL", hyperliquid: "HYPE", hype: "HYPE", dogecoin: "DOGE", doge: "DOGE", ripple: "XRP", xrp: "XRP", zcash: "ZEC", zec: "ZEC", chainlink: "LINK", link: "LINK", near: "NEAR", aave: "AAVE", bnb: "BNB", sui: "SUI", worldcoin: "WLD",
  gold: "XAU", silver: "XAG", oil: "WTI", "s&p": "SPY", "s&p 500": "SPY", spy: "SPY", nasdaq: "QQQ", qqq: "QQQ", nvidia: "NVDA", nvda: "NVDA", apple: "AAPL", aapl: "AAPL", tesla: "TSLA", tsla: "TSLA", google: "GOOGL", alphabet: "GOOGL", googl: "GOOGL", amazon: "AMZN", amzn: "AMZN", microsoft: "MSFT", msft: "MSFT", meta: "META", facebook: "META",
};
const LONGEST = Object.keys(NAMES).sort((a, b) => b.length - a.length);
const tidy = (s: string) => ` ${s.normalize("NFKC").toLowerCase().replace(/[’‘`´]/g, "'").replace(/'s\b/g, "").replace(/[^\p{L}\p{M}\p{N}&%$]+/gu, " ").trim()} `;

/** Words that are names of markets only beside a chart: "link", "near" and "apple" are ordinary words too. */
const ORDINARY = new Set(["link", "near", "hype", "apple", "meta", "gold", "silver", "oil", "ether"]);
export function marketIn(text: string): string | null {
  const t = tidy(text); let best: { at: number; key: string } | null = null;
  for (const name of LONGEST) { const at = t.indexOf(` ${name} `); if (at >= 0 && (!best || at < best.at) && !(ORDINARY.has(name) && !/ (chart|graph|candles|price|long|short|doing|looking) /.test(t))) best = { at, key: NAMES[name]! }; }
  return best?.key ?? null;
}

const CHART = / (chart|charts|graph|candles|candlesticks) /, SIDES = / (go|going|be|get|enter|open|to|you|would|should|we|i) (a )?(long|short) | (long|short) or (long|short) | (longs?|shorts?) (here|now) /;
const ASKS = /^ (so |and |ok |okay |hey |now |then |please )*(where|when|what|which|would|should|are you|do you|tell me|show me|if you)\b/, AMOUNT = / \$ ?\d| \d+([.,]\d+)? ?(usd|dollars?|usdg|bucks?|x) /;

/** `last`: the market whose chart was shown last, for "and where would you go short?". */
export function chartWishOf(text: string, last: string | null = null): ChartWish | null {
  const t = tidy(text); if (AMOUNT.test(t)) return null;
  const market = marketIn(text), sides = SIDES.test(t) && (ASKS.test(t) || /\?\s*$/.test(text) || CHART.test(t));
  if (sides) return { market: market ?? last ?? "BTC", asks: "sides" };
  if (CHART.test(t) && (market || (last && t.split(" ").length < 9))) return { market: market ?? last!, asks: "chart" };
  return market && / how (is|are) .* (doing|looking|going) /.test(t) ? { market, asks: "chart" } : null;
}
