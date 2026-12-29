/** The two things a rehearsal does not have: the public list of coins, and the model that says yes. */
import { createServer, type Server } from "node:http";
import type { Coin } from "./coins";
import { listen, readBody } from "./source";

/** The product's own name for a coin it found itself (trencher-discovery.ts). */
export const nameOf = (coin: Pick<Coin, "token">): string => `T${coin.token.slice(-11).toUpperCase()}`;

/** One page of coins, all of them busy: what the list says of a coin is not what is rehearsed, so it passes. Prices are the copy's. */
export async function serveList(coins: readonly Coin[], priceUsd: (c: Coin) => Promise<number>): Promise<{ url: string; server: Server }> {
  const windows = (n: Record<string, unknown>) => Object.fromEntries(Object.entries({ m5: 1, m15: 3, m30: 6, h1: 12, h6: 60, h24: 200 }).map(([w, x]) => [w, Object.fromEntries(Object.entries(n).map(([k, v]) => [k, Number(v) * x]))]));
  const flat = (key: string, n: number) => Object.fromEntries(Object.entries(windows({ [key]: n })).map(([w, v]) => [w, String(v[key])]));
  const row = async (c: Coin) => ({
    id: `robinhood_${c.pool}`, type: "pool",
    attributes: {
      address: c.pool, name: `${c.symbol} / ${c.quote.toLowerCase().startsWith("0x5fc") ? "USDG" : "WETH"} ${c.fee / 10_000}%`, base_token_price_usd: String(await priceUsd(c)),
      reserve_in_usd: String(c.depthUsd * 2), fdv_usd: String(c.fdvUsd), pool_created_at: new Date(Date.now() - 60 * 86_400_000).toISOString(),
      price_change_percentage: flat("p", 0.02), volume_usd: flat("v", 4_000), transactions: windows({ buys: 6, sells: 4, buyers: 5, sellers: 3 }),
    },
    relationships: { base_token: { data: { id: `robinhood_${c.token}`, type: "token" } }, quote_token: { data: { id: `robinhood_${c.quote.toLowerCase()}`, type: "token" } }, dex: { data: { id: "uniswap-v3-robinhood", type: "dex" } } },
  });
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1"), one = /\/tokens\/(0x[0-9a-fA-F]{40})\/pools$/.exec(url.pathname)?.[1]?.toLowerCase();
    const list = one ? coins.filter((c) => c.token === one) : /\/(trending_pools|pools)$/.test(url.pathname) && (url.searchParams.get("page") ?? "1") === "1" ? coins : [];
    res.setHeader("content-type", "application/json");
    const more = /\/pools\/(0x[0-9a-fA-F]{40})\/(ohlcv|trades)/.exec(url.pathname), of = coins.find((c) => c.pool === more?.[1]?.toLowerCase());
    if (of) {
      const px = await priceUsd(of).catch(() => null), now = Date.now();
      if (px === null) { res.statusCode = 503; return void res.end("{}"); }
      // Two hours in which it rose a little, and a few people trading it.
      if (more![2] === "ohlcv") return void res.end(JSON.stringify({ data: { attributes: { ohlcv_list: Array.from({ length: 24 }, (_, i) => {
        const close = px * (1 - i * 0.001);
        return [Math.floor(now / 300_000) * 300 - i * 300, close * 0.999, close * 1.001, close * 0.998, close, 4_000];
      }) } }, meta: { base: { address: of.token }, quote: { address: of.quote } } }));
      return void res.end(JSON.stringify({ data: Array.from({ length: 20 }, (_, i) => ({ id: `${i}`, type: "trade", attributes: {
        block_timestamp: new Date(now - i * 20_000).toISOString(), kind: i % 5 < 3 ? "buy" : "sell", volume_in_usd: "400", tx_hash: `0x${String(i + 1).padStart(64, "0")}`, tx_from_address: `0x${String(i + 1).padStart(40, "a")}`,
        from_token_address: i % 5 < 3 ? of.quote : of.token, to_token_address: i % 5 < 3 ? of.token : of.quote,
      } })) }));
    }
    if (!/pools$/.test(url.pathname)) { res.statusCode = 404; return void res.end("{}"); }
    // A price that does not read is an answer that does not come, as it would be out there.
    await Promise.all(list.map(row)).then((data) => res.end(JSON.stringify({ data })), () => { res.statusCode = 503; res.end("{}"); });
  });
  return { url: await listen(server), server };
}

export type Wish = { action: "buy" | "sell"; usd: number };

/** Says what `wishes` says of a coin and "hold" to all others, in the form of the product's model service. */
export async function serveModel(wishes: ReadonlyMap<string, Wish>): Promise<{ url: string; server: Server; asked: Map<string, number> }> {
  const asked = new Map<string, number>();
  let n = 0;
  const server = createServer(async (req, res) => {
    res.setHeader("content-type", "application/json");
    if (req.method !== "POST") return void res.end(JSON.stringify({ ok: true, capabilities: [], lens_keys: [] }));
    const q = JSON.parse(await readBody(req)) as { agent_id: string; trigger_id: string | null; market: { instrument_id: string; symbol: string } };
    const { symbol, instrument_id } = q.market, wish = wishes.get(symbol), action = wish?.action ?? "hold";
    asked.set(symbol, (asked.get(symbol) ?? 0) + 1);
    res.end(JSON.stringify({ ok: true, seconds: 0, decision: {
      schema_version: "1", decision_id: `dec_rehearsal_${process.pid}_${++n}`, agent_id: q.agent_id, created_at: Math.floor(Date.now() / 1000), trigger_id: q.trigger_id,
      action, instrument_id, symbol, confidence: 0.7, suggested_delta_usdg: Math.round((wish?.usd ?? 0) * 1e6) * (action === "sell" ? -1 : 1), target_position_usdg: null,
      thesis: "A rehearsal asks for this and for nothing else.", evidence: [], bull_case: "It is a rehearsal.", bear_case: "It is a rehearsal.", risks: [], invalidation: ["The rehearsal ends."],
      time_horizon: "next review", tier: "research", depth_used: "adaptive", escalation_reasons: [], candidate_action: null, models: [], cost: { model_calls: 1, tokens_in: 1, tokens_out: 1, usd: 0 },
      gate_verdict: "proceed", hold_kind: action === "hold" ? "MODEL_HOLD" : null,
    } }));
  });
  return { url: await listen(server), server, asked };
}
