/**
 * ASKING A PUBLIC SERVICE, POLITELY: one question at a time, a pause between two,
 * and after a refusal it is left alone, longer each time in a row. While it is
 * left alone a question fails at once, so whoever asks can turn to something else.
 */
import { coinText } from "../../../packages/core/src/coins";
import { MAX_READ_BYTES, readBounded } from "../bounded-read";
import { Refused } from "./rpc";

export interface Answer {
  /** Below 500, and never "too often": a 400 is an answer too. */
  status: number;
  body: unknown;
  /** Seconds since 1970 at which this was true: a service that answers from its shelf says how long it lay there. */
  at: number;
}

export class Service {
  private turn: Promise<unknown> = Promise.resolve();
  private next = 0;
  private hold = { until: 0, ms: 0 };
  /** Since the start. */
  count = { sent: 0, refused: 0 };
  constructor(readonly name: string, private readonly gapMs: number, private readonly headers: Record<string, string> = {}, private readonly ask: typeof fetch = (...a) => fetch(...a)) {}

  get resting(): boolean { return this.hold.until > Date.now(); }

  get(url: string): Promise<Answer> { return this.send(url); }
  post(url: string, body: unknown): Promise<Answer> { return this.send(url, JSON.stringify(body)); }

  private send(url: string, body?: string): Promise<Answer> {
    const mine = this.turn.then(async () => {
      if (this.resting) throw new Refused(`${this.name} is left alone for now`);
      const wait = this.next - Date.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      this.count.sent++;
      let status = 0, after = 0;
      try {
        const r = await this.ask(url, { method: body ? "POST" : "GET", body, redirect: "error", signal: AbortSignal.timeout(20_000), headers: { accept: "application/json", ...(body ? { "content-type": "application/json" } : {}), ...this.headers } });
        status = r.status;
        after = Number(r.headers.get("retry-after")) * 1000 || 0;
        if (status < 500 && status !== 429 && status !== 403) {
          const read = await readBounded(r, MAX_READ_BYTES * 2);
          if (!read.ok) throw new Error("too long an answer");
          const said = JSON.parse(read.text) as unknown, age = Number(r.headers.get("age")) || 0;
          this.hold = { until: 0, ms: 0 };
          return { status, body: said, at: Math.floor(Date.now() / 1000 - age) };
        }
        await r.body?.cancel();
      } catch { /* the same as no answer */ } finally { this.next = Date.now() + this.gapMs; }
      const ms = Math.min(Math.max(this.hold.ms * 2, after, 5_000), 120_000);
      this.hold = { until: Date.now() + ms, ms };
      this.count.refused++;
      throw new Refused(`${this.name} ${status === 429 ? "was asked too often" : status ? `answered ${status}` : "did not answer"}`);
    });
    this.turn = mine.catch(() => {});
    return mine;
  }
}

const env = (name: string) => process.env[name]?.trim() || undefined;
/** Jupiter gives half a question a second to anybody, one a second for a free key. */
export const JUPITER = "https://api.jup.ag";
export const jupiterKey = () => env("MERRYMEN_JUPITER_KEY");
export const jupiter = new Service("Jupiter", jupiterKey() ? 1_050 : 2_100, jupiterKey() ? { "x-api-key": jupiterKey()! } : {});
/** 300 questions a minute are allowed there; a fifth of that is asked at most. */
export const dexscreener = new Service("DexScreener", 1_000);
/** Ten a minute are allowed there. */
export const geckoterminal = new Service("GeckoTerminal", 7_000);
export const SOLANA_RPC = env("MERRYMEN_SOLANA_RPC_MAINNET") ?? "https://api.mainnet-beta.solana.com";
export const solanaRpc = new Service("Solana", 1_000);

export const num = (v: unknown): number | null => { const n = typeof v === "string" && v ? Number(v) : v; return typeof n === "number" && Number.isFinite(n) ? n : null; };
/** A count: a whole number that fits its column. One that does not would spoil the whole question it is written with. */
export const count = (v: unknown): number | null => { const n = num(v); return n !== null && Number.isInteger(n) && n >= 0 && n < 2 ** 31 ? n : null; };
export const secs = (v: unknown): number | null => { const t = typeof v === "string" ? Date.parse(v) / 1000 : typeof v === "number" ? v / 1000 : NaN; return t > 0 && t < 1e11 ? Math.floor(t) : null; };

/** What DexScreener says of a coin: its best pool there. */
export interface Pair {
  coin: string; address: string; venue: string; quote: string; price: number; at: number; madeAt: number | null;
  /** What the pool holds of the other side, in dollars. */
  quoteUsd: number | null; quoteSymbol: string;
  usd: Record<Span, number | null>; buys: Record<Span, number | null>; sells: Record<Span, number | null>; change: Record<Span, number | null>;
}
type Span = "m5" | "h1" | "h24";
/** Thirty coins in one question. A coin it does not know is missing from the answer. */
export async function pairsOf(chain: "solana" | "robinhood", coins: readonly string[], ask: Service = dexscreener): Promise<Map<string, Pair>> {
  const got = await ask.get(`https://api.dexscreener.com/tokens/v1/${chain}/${coins.join(",")}`), out = new Map<string, Pair>();
  if (got.status !== 200 || !Array.isArray(got.body)) throw new Refused(`DexScreener answered ${got.status}`);
  // An address of Robinhood Chain comes back with capital letters.
  const same = (a: string) => (chain === "robinhood" ? a.toLowerCase() : a), asked = new Set(coins.map(same));
  for (const p of got.body as Record<string, any>[]) {
    const coin = same(String(p?.baseToken?.address ?? "")), price = num(p?.priceUsd), native = num(p?.priceNative);
    if (!asked.has(coin) || !(price! > 0) || !/^\w{1,80}$/.test(p.pairAddress)) continue;
    const old = out.get(coin), quoteUsd = native! > 0 && num(p.liquidity?.quote) !== null ? (num(p.liquidity.quote)! * price!) / native! : null;
    if (old && (old.quoteUsd ?? 0) >= (quoteUsd ?? 0)) continue;
    const spans = (of: (k: Span) => unknown, by = 1): Record<Span, number | null> => { const one = (k: Span) => { const v = num(of(k)); return v === null ? null : v / by; }; return { m5: one("m5"), h1: one("h1"), h24: one("h24") }; };
    out.set(coin, {
      coin, address: same(p.pairAddress), venue: coinText(p.dexId, 40) ?? "", quote: same(coinText(p.quoteToken?.address, 80) ?? ""), quoteSymbol: coinText(p.quoteToken?.symbol, 40) ?? "", price: price!, at: got.at, madeAt: secs(p.pairCreatedAt), quoteUsd,
      usd: spans((k) => p.volume?.[k]), buys: spans((k) => count(p.txns?.[k]?.buys)), sells: spans((k) => count(p.txns?.[k]?.sells)), change: spans((k) => p.priceChange?.[k], 100),
    });
  }
  return out;
}
/** When the first of a coin's pools was made, as far as DexScreener knows them (it lists thirty). Null: it knows none. */
export async function firstPoolAt(chain: "solana" | "robinhood", coin: string, ask: Service = dexscreener): Promise<number | null> {
  const got = await ask.get(`https://api.dexscreener.com/token-pairs/v1/${chain}/${coin}`);
  if (got.status !== 200 || !Array.isArray(got.body)) throw new Refused(`DexScreener answered ${got.status}`);
  const made = (got.body as Record<string, any>[]).flatMap((p) => secs(p?.pairCreatedAt) ?? []);
  return made.length ? Math.min(...made) : null;
}
