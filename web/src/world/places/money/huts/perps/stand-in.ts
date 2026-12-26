/** WHAT THE SERVER SAYS ABOUT A PERPS WALLET, put together by hand for the tests: every state is one small difference to a day on which all is well. Not used by the app. */
import { DAY, HOUR, HUT, json, ME, NOW, type Server } from "../stand-in";

const own = ME.toLowerCase(), sec = (ms: number) => Math.floor(ms / 1000);
type Any = Record<string, unknown>;
export const BTC = (more: Any = {}): Any => ({ market: "BTC-PERP", side: "long", baseAmount: "0.00130", entryPrice: "95240.0", markPrice: "97118.5", leverage: 5, marginMicro: "24770000", liqPrice: "77335.2", unrealizedMicro: "2442050", stopTrigger: "92400.0", fundingMicro: "-1200", ...more });
export const SOL = (more: Any = {}): Any => ({ market: "SOL-PERP", side: "short", baseAmount: "0.250", entryPrice: "198.420", markPrice: "201.150", leverage: 3, marginMicro: "16540000", liqPrice: "261.910", unrealizedMicro: "-682500", stopTrigger: "206.000", fundingMicro: null, ...more });
/** The worker's report. */
export const book = (positions: Any[], more: Any = {}): Any => ({ state: "ok", accountMode: "paper", report: { v: 1, mode: "paper", blocker: null, venueReadAt: NOW - 9000, protectAt: NOW - 12_000, accountIndex: null, positions, openNotionalMicro: "126254050", collateralMicro: "1003214000", inTransitMicro: "0", minLiqDistanceBps: 1904, stopsMissing: 0, incident: false, entriesHalted: false, ...more } });
/** An address of the login, as every answer about this wallet names it. */
const whose = (has: boolean, who: string | null) => ({ owner: who, account: has ? { smartAccount: HUT, chainId: 4663 } : null });

export interface Hut { out?: boolean; /** Signed in, and no Perps wallet. */ none?: boolean; says?: Any; grant?: Any; status?: Any; pilot?: string; paper?: boolean; on?: boolean; acts?: Any[]; actsMore?: Any; candles?: Any }
export function perps(w: Hut = {}, more: Server = {}): Server {
  const has = !w.none && !w.out, who = w.out ? null : own, says = w.says ?? book([BTC()]); let version = 7, on = w.on ?? true;
  const chart = (q: URLSearchParams) => json({ ...whose(has, who), market: q.get("market"), book: "paper", window: q.get("window"), state: "ok", generatedAtMs: Date.now(), entries: [], unknownFills: 0, truncated: false, candles: w.candles ?? { state: "none", bars: [], gaps: [], stale: false, asOfMs: null } });
  return {
    "GET /api/auth/session": () => json({ hosted: true, address: w.out ? null : ME }),
    "GET /api/grants": () => json(!has ? { exists: false, wallet: "perps", tenant: who } : { exists: true, wallet: "perps", tenant: who, workerAliveAt: sec(Date.now() - 20_000), workerStale: false, mode: "paper", balances: null, perps: null, ...w.status,
      grant: { purpose: "perps", smartAccount: HUT, owner: ME, chainId: 4663, sessionKeyAddress: "0x7c00000000000000000000000000000000000002", grantedAt: sec(NOW - 9 * DAY), expiresAt: sec(NOW + 21 * DAY + 4 * HOUR), features: [], caps: { perTradeUsdg: 25, dailyUsdg: 100, expiryDays: 30, maxDrawdownPct: 10, maxOpsPerDay: 48 }, ...w.grant } }),
    "GET /api/perps/account": () => json(!has ? { state: "not-configured", ...whose(false, who), generatedAtMs: Date.now(), report: { state: "not-said" }, activityCounts: { state: "ready", paper: 0, scope: "recorded-fills-all-epochs" } } : { state: "ready", ...whose(true, who), account: { smartAccount: HUT, chainId: 4663, agentId: HUT.toLowerCase(), collateral: null }, generatedAtMs: Date.now(), report: says, activityCounts: { state: "ready", paper: 7, scope: "recorded-fills-all-epochs" } }),
    "GET /api/perps/activity": () => json({ ...whose(has, who), market: "all", book: "paper", state: "ok", generatedAtMs: Date.now(), items: w.acts ?? [], unknownRows: 0, truncated: false, ...w.actsMore }),
    "GET /api/perps/chart": ({ q }) => chart(q), "GET /api/perps/market": ({ q }) => chart(q),
    "GET /api/perps/pilot": () => json({ tenant: own, status: w.pilot ?? "allowed", revision: 3, paperAvailable: w.paper !== false, admin: false }),
    "GET /api/perps/offered": () => json({ offered: true, mode: "paper" }),
    "GET /api/settings": () => json({ owner: who, version: `v${version}`, values: { perpsEnabled: on, perpsMarkets: ["BTC-PERP", "ETH-PERP", "SOL-PERP"], perpsDriver: "perp-trend", perpsMaxLeverage: 5 } }),
    "PUT /api/settings": ({ body }) => { version++; on = body?.perpsEnabled as boolean; return json({ ok: true }); },
    "POST /api/orders": () => json({ id: "order-1", state: "queued", queued: true }, 202), "GET /api/orders": () => json({ id: "order-1", state: "queued", result: null }),
    "POST /api/paper-reset": () => json({ id: "reset-1", state: "queued", queued: true }, 202), "GET /api/paper-reset": () => json({ id: "reset-1", state: "queued", result: null }),
    "DELETE /api/grants": () => json({ ok: true }),
    ...more,
  };
}
