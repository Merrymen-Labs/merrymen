/**
 * Agent history for the dashboard: events + equity series, read from the
 * shared SQLite file the worker writes (.data/merrymen.db).
 */

import { readFileSync } from "node:fs";
import { homePaths } from "@merrymen/home";
import { isHostedMode, sameBookAsLatest } from "@merrymen/core";
import { getSettingsStore } from "@merrymen/settings-store";
import { getIdentityStore } from "@merrymen/identity-store";
import { tenantOf } from "@/lib/auth";
import { withReadDb, fmtEpoch } from "@/lib/ledger";
import { readDeskPositions } from "@/lib/desk-positions";
import { readOwnerTape, readRunEpoch } from "@/lib/desk-trades";
import { accountOf } from "@/lib/agent-for";
import { IDENTITY_FALLBACK, identityOf as identityFrom, resolveAgentName, type FeedIdentity, type IdentitySources } from "@/lib/feed-identity";
import { readMeasuredMark } from "@/lib/held-marks";
import { CapitalFlowsWithheld, netFlows, readDistinctFlows } from "@/lib/distinct-flows";
import { distinctTrades } from "@/lib/distinct-trades";
import type { FeedMeasured } from "@/lib/feed-pnl";
import { orNotYet } from "@/lib/not-yet";
import { walletNotSupported } from "@/lib/route-guard";
import { sharedAnswers } from "@/lib/shared-answer";
import { ownJson } from "@/lib/shared-json";
import { budget, whileItAnswers, within } from "@/lib/within";
import type { Db } from "../../../../../worker/src/db";
import { newsOf } from "../../../../../worker/src/ledger-copies";

/**
 * Where identity is read from on this deploy — see lib/feed-identity.ts for
 * what is read and why. Hosted, a tenant's settings live in the sealed
 * per-tenant store and never in this container's file.
 */
const IDENTITY_SOURCES: IdentitySources = {
  hosted: isHostedMode,
  settingsOf: (tenant) => getSettingsStore("spot").get(tenant),
  settingsFile: () => readFileSync(homePaths.settings(), "utf8"),
  slugOf: async (tenant) => (await getIdentityStore().get(tenant))?.slug ?? null,
};

/** Name (and where it came from) + slug + strategy + basket, for this tenant. */
const identityOf = (fromLedger: string | null, tenant: `0x${string}` | null) =>
  identityFrom(fromLedger, tenant, IDENTITY_SOURCES);

export const dynamic = "force-dynamic";

export interface FeedEvent {
  level: "ok" | "warn" | "err";
  message: string;
  created_at: string;
}
export interface EquityPoint {
  cash_usdg: number;
  vault_usdg: number;
  equity_usdg: number;
  at: string;
}
export interface PositionRow {
  symbol: string;
  /** Address and display label; symbol remains the original ledger key. */
  token?: string | null;
  display_symbol?: string | null;
  raw_balance: string;
  ui_multiplier: string;
  price_usd: number;
  price_stale: number;
  /**
   * 'chainlink' or 'pool'. A pool price is a Uniswap TWAP that passed the depth
   * and divergence guards — trustworthy enough to act on, but a thinner claim
   * than an external feed, and the UI says so rather than blurring them.
   */
  price_source: string;
  value_usdg: number;
  /**
   * What this holding cost, in WHOLE USDG like every other `_usdg` field here.
   *
   * The column behind it is not: `cost_basis.cost_usdg` is a decimal string of
   * the worker's micro-USDG bigint, so it is converted at this boundary rather
   * than in each browser that reads it — see `basisUsdg`. Sent raw it reads as a
   * position that cost $8,332,500 and is now worth $8.32.
   *
   * NULL when the ledger has no basis for it — never 0, which would say the
   * position was free and make the whole mark look like profit. It is here
   * because the chat sends positions to the model, and an agent asked "what did
   * NVDA cost you" with no basis on the row can only say it does not know —
   * which is what one did, while the panel beside it listed the position.
   */
  cost_usdg?: number | null;
  /**
   * Whether a fill booked from the pre-trade quote, not its receipt, may still
   * be in `cost_usdg`. False only when the fills were replayed and said so; null
   * when they could not be (see lib/desk-positions.ts). The desk shows no % on
   * a cost it cannot vouch for.
   */
  cost_from_quote?: boolean | null;
  /**
   * THIS POSITION'S OWN STOP, in bps below cost, graded when it was opened.
   *
   * NULL for a holding that carries no grade — one opened before grading
   * existed, or one whose grade could not be made — and those fall back to the
   * owner's single setting, which is what the whole book used to do. It travels
   * because the agent is asked "what would make you sell" about a SPECIFIC
   * holding, and until now it could only answer about the book.
   */
  stop_floor_bps?: number | null;
  /** The sentence that level was graded for, written at entry. */
  stop_floor_why?: string | null;
}
export interface TradeRecord {
  /** Canonical owner-only ledger row, absent on an older feed. */
  id?: number;
  kind: string;
  sell_token: string | null;
  buy_token: string | null;
  amount_usdg: number;
  tx_hash: string | null;
  status: "landed" | "reverted" | "rejected" | "paper";
  reject_rule: string | null;
  sim_quote_out: string | null;
  sim_min_out: string | null;
  sim_fee_tier: number | null;
  sim_gas: string | null;
  created_at: string;
  /** What the ledger knows the trade WAS — see lib/desk-trades.ts. Absent on an older ledger. */
  fill_side?: string | null;
  symbol?: string | null;
  display_name?: string | null;
  action?: string | null;
  reason?: string | null;
  realized_pnl_usdg?: number | null;
  /** True only when the shared basis replay vouches for this completed sell. */
  realized_vouched?: boolean;
}
export interface AgentFinancials {
  hwm_usdg: number;
  accrued_fee_usdg: number;
}
/** Live identity: the user-given name (soul, mirrored into the agents table by
 * the worker) + the strategy/basket actually configured in settings.json, and
 * where the name was read from. See lib/feed-identity.ts. */
export type AgentIdentity = FeedIdentity;
export interface FeedResponse {
  source: "sqlite" | "none";
  /** Hosted only: the authenticated tenant this private feed belongs to. */
  tenant?: `0x${string}` | null;
  events: FeedEvent[];
  equity: EquityPoint[];
  positions: PositionRow[];
  trades: TradeRecord[];
  financials: AgentFinancials | null;
  agent: AgentIdentity | null;
  /**
   * Capital the owner put in, less what they took out. Subtract it from equity
   * to get P&L. Without it the dashboard's headline counts a deposit as a gain,
   * which is exactly what it did until 2026-08-26.
   *
   * NULL when nothing is on record, which is NOT zero: a ledger written before
   * flow tracking knows nothing about what was put in, and equity minus zero is
   * the bankroll presented as profit. Show no P&L rather than a wrong one.
   */
  netContributionsUsdg: number | null;
  /**
   * WHAT A RETURN IS MEASURED AT (lib/feed-pnl.ts): the newest mark of the
   * `equity` book NOT taken while flow inference was held, and the net
   * contributions booked at or before it. `equity` keeps held marks — they are
   * the book's value — but one can carry a top-up or withdrawal the flows
   * table has not booked yet, and a return over it calls the owner's own cash
   * profit or loss for as long as the hold lasts. Null when that book has no
   * measured mark yet.
   */
  measured: FeedMeasured | null;
  /**
   * WHY `netContributionsUsdg` IS NULL when the flows are on record but cannot
   * be summed (distinct-flows.ts): "review" for one transfer booked two ways,
   * "unread" for records that contradict each other. Null otherwise. Without
   * it a withheld figure reaches the owner's desk as null contributions, and
   * the desk calls a funded account "no deposit on record".
   */
  contributionsWithheld: "review" | "unread" | null;
  /**
   * Gas paid in USDG, and how many settled operations' (landed or reverted)
   * gas could NOT be priced. P&L is equity − contributions − gas; the count is
   * what says whether that is the full gas cost or only the priceable part.
   * Null when nobody added it up, which is not a cost of nothing.
   */
  gasUsdg: number | null;
  gasUnpricedTrades: number | null;
  /**
   * Fills that actually landed. Zero means there is no return to measure, and
   * is only ever a count. Null: they were not counted.
   */
  landed: number | null;
  /** The worker's verdict on the denominator: true, false, or null for never assessed. */
  contributionsKnown: boolean | null;
  /**
   * Only on an answer that is late: how many seconds ago it was read. A newer
   * reading could not be had, and this is the last good one.
   */
  readAgoS?: number;
  /** The number of the last news that is surely in here. /api/news says a higher one when there is more. Null where nobody counts. */
  newsSeq?: number | null;
}

/** A book with nothing in it, and nothing said about what was not looked at. */
const NOTHING: Omit<FeedResponse, "source" | "agent"> = {
  events: [],
  equity: [],
  positions: [],
  trades: [],
  financials: null,
  netContributionsUsdg: null,
  measured: null,
  contributionsWithheld: null,
  gasUsdg: null,
  gasUnpricedTrades: null,
  landed: null,
  contributionsKnown: null,
};

/** Whose feed this is, on a hosted answer; a page checks it against its own session. */
const whose = (tenant: `0x${string}` | null) => (isHostedMode() ? { tenant } : {});

/**
 * The feed nobody read: no ledger, no session, or a database that did not
 * answer. Its lists are empty because nothing was asked, and `source: "none"`
 * is how every client knows not to call that a quiet agent. Never a leak.
 *
 * Takes the tenant because identity resolves per-tenant now: a signed-in owner
 * whose ledger has no rows yet should still see the name and strategy THEY
 * configured, not the house defaults. No ledger name was read, so an
 * unconfigured name here is a fallback and says so.
 */
async function unreadFeed(tenant: `0x${string}` | null, ms: number): Promise<FeedResponse> {
  const { strategy, basket } = IDENTITY_FALLBACK;
  return {
    source: "none",
    ...whose(tenant),
    ...NOTHING,
    agent: await within(ms, identityOf(null, tenant), () => ({ ...resolveAgentName(null, false, null), slug: null, strategy, basket })),
  };
}

/** How long the database may say nothing to anybody before an owner is told that their book could not be read. */
const WAIT_MS = 1_500;
/** An answer older than this was not read for the one who asked, and says how old it is. */
const LATE_MS = 2_000;

/**
 * AN OWNER'S FEED, READ ONCE however many of their own pages ask in the same
 * moment. The key begins with the login it is read for, so nothing here can
 * reach anybody else.
 *
 * It is never handed out while a newer reading can be had: `freshMs` is zero,
 * and a trade or a new name is there with the next question. Only when that
 * reading is late or fails does the last good one stand in, for a minute, and
 * a reading that came too late for the one who asked is there for the next.
 */
const feeds = sharedAnswers<FeedResponse>({
  read: (key) => {
    const [tenant, account] = key.split("|") as [`0x${string}` | "", string];
    return withReadDb((db) => readFeed(db, tenant || null, account || null), "spot");
  },
  ok: (feed) => feed.source !== "none",
  freshMs: 0,
  staleMs: 0,
  keepMs: 60_000,
  waitMs: WAIT_MS,
  ours: true,
  hangMs: 15_000,
  max: 200,
});

export async function GET(req: Request) {
  const walletRefused = walletNotSupported(req);
  if (walletRefused) return walletRefused;
  const left = budget(WAIT_MS);
  // HOSTED: the tenant is the SIWE-authenticated wallet, resolved up front. No
  // session → nothing to show. The feed must scope to THIS tenant's agent, never
  // the global "armed or newest" heuristic below (which on a shared ledger is
  // whichever tenant is armed across the whole fleet).
  //
  // THE TENANT IS NOT THE AGENT, and the grant store is the only index that
  // maps one to the other. Resolved here rather than in SQL, because the query
  // this replaced — `WHERE LOWER(owner_address) = <tenant>` — could never match:
  // hosted, `owner_address` is the owner key the BROWSER generated, so it is
  // never the tenant.
  const tenant = isHostedMode() ? tenantOf(req) : null;
  if (isHostedMode() && !tenant) return ownJson(await unreadFeed(null, left()));
  try {
    // A store that cannot be read has not said that there is no agent.
    const account = tenant ? await whileItAnswers(WAIT_MS, accountOf(tenant, "spot"), late) : null;
    const got = await feeds.get(`${tenant ?? ""}|${account ?? ""}`);
    if (got.value && got.state !== "unread") {
      return ownJson(got.ageMs < LATE_MS ? got.value : { ...got.value, readAgoS: Math.round(got.ageMs / 1_000) });
    }
  } catch {
    console.warn("[feed] an owner's book could not be read");
  }
  return ownJson(await unreadFeed(tenant, left()));
}

function late(): never {
  throw new Error("late");
}

/**
 * SELF-HOSTED ONLY: whichever agent the ledger names, armed before not, then
 * the newest. Hosted this is never asked: on a shared ledger it is some other
 * customer's book.
 */
async function onlyAgent(db: Db): Promise<string | null> {
  // The tie-break: `status` DEFAULTs to 'armed' so it discriminates less than
  // it looks, and created_at is whole seconds. smart_account is the final
  // deterministic key (there is no cross-dialect rowid).
  const row = (await orNotYet(db
    .prepare(
      `SELECT smart_account FROM agents
        ORDER BY (status = 'armed') DESC, created_at DESC, smart_account DESC LIMIT 1`,
    )
    .get(), undefined)) as { smart_account: string } | undefined;
  return row?.smart_account ?? null;
}

/** What the ledger keeps of the agent itself. A column an older worker never made is simply absent. */
interface AgentRow {
  epoch?: number;
  name?: string;
  hwm_usdg?: number;
  accrued_fee_usdg?: number;
  contributions_known?: number | null;
}

/**
 * ONE AGENT'S BOOK, its parts read side by side.
 *
 * Reads go through the ledger driver: read-only sqlite (self-hosted) or the
 * shared Postgres a worker child wrote (hosted). The SQL is dialect-neutral: no
 * datetime('unixepoch') (timestamps are raw epoch, formatted by fmtEpoch) and
 * no rowid.
 *
 * IT THROWS WHEN ANY PART COULD NOT BE READ, and the caller says so. Each part
 * used to swallow its own failure, so a database that was away for a moment
 * was sent as an agent without trades, holdings or history, and Home told an
 * owner "I haven't traded yet." A table or column that is not there yet is
 * another thing (lib/not-yet.ts): that ledger has nothing to say about it.
 */
async function readFeed(db: Db | null, tenant: `0x${string}` | null, hostedAccount: string | null): Promise<FeedResponse> {
  // No ledger file at all: nothing was read.
  if (!db) return unreadFeed(tenant, WAIT_MS);
  // WHOSE numbers these are. Re-granting mints a new smart account and leaves
  // the old one's rows in the same tables, and every query below used to read
  // the lot — so two agents' equity curves interleaved and the dashboard's
  // P&L spanned both.
  const account = tenant ? hostedAccount : await onlyAgent(db);
  // Before everything else: what is counted while the rest is being read may be missing from it.
  const newsSeq = tenant ? await orNotYet(newsOf(db, tenant), null) : null;
  // Nobody has an agent here yet: there is nothing to read, and that is a fact.
  if (!account) return { source: "sqlite", ...whose(tenant), ...NOTHING, landed: 0, agent: await identityOf(null, tenant), newsSeq };

  const nowSec = Math.floor(Date.now() / 1000);
  // The whole row, so that a column an older worker never wrote is missing from
  // it instead of failing the question.
  const row = (await orNotYet(db.prepare("SELECT * FROM agents WHERE smart_account = ?").get(account), undefined)) as AgentRow | undefined;
  // …and to the current RUN of that agent. Everything written before the
  // accounting was fixed stays epoch 1: no flow records, fills booked off a
  // slippage floor rather than a receipt, and an equity curve that can hold a
  // phantom crater from a failed balance read. The first arm after the fix
  // opens epoch 2. Charting the two together draws a cliff that never
  // happened — a 200 USDG live book after a 1,000 USDG paper one reads as an
  // 80% collapse — and every derived figure inherits it. Epoch 1 is kept for
  // forensics and never mixed into a number anyone is shown.
  //
  // A CLAUSE, not a constant: this app can be running against a database an
  // older worker wrote, where `epoch` does not exist. Every row in one is
  // epoch 1 by definition, so it is read unfiltered.
  const epoch = row ? row.epoch ?? null : await readRunEpoch(db, account);
  const run: Run = epoch === null ? { where: "", args: [] } : { where: " AND epoch = ?", args: [epoch] };
  const newest = (await orNotYet(
    db.prepare(`SELECT at, mode FROM equity WHERE agent_id = ?${run.where} ORDER BY at DESC, id DESC LIMIT 1`).get(account, ...run.args),
    undefined,
  )) as { at: number; mode: string | null } | undefined;

  const [events, equity, positions, tape, capital, gas, agent] = await Promise.all([
    readEvents(db, account),
    newest ? orNotYet(readMarks(db, account, run, newest, nowSec), []) : [],
    // What each holding is worth, what it cost, the stop it was graded and
    // whether that cost can be vouched for — see lib/desk-positions.ts.
    //
    // WHICH BOOK THE WORKER ACTUALLY RAN, from the mark it wrote — not from
    // what settings say it should be doing. The two disagree for a tick after
    // an owner flips the switch, and the cost basis is keyed on it.
    orNotYet(readDeskPositions(db, account, newest?.mode === "paper" ? "paper" : "live"), []),
    // One row per operation, with the side, the coin and the decision's
    // reason, inside a window as well as a limit — and beside it the count of
    // what landed. See lib/desk-trades.ts.
    readOwnerTape(db, account, epoch, nowSec),
    readCapital(db, account, epoch),
    readGas(db, account, run),
    // SCOPED to the same agent as every other number here: on a re-grant the
    // name and high-water mark shown could belong to a different one.
    identityOf(typeof row?.name === "string" && row.name ? row.name : null, tenant),
  ]);
  const known = row?.contributions_known;
  return {
    source: "sqlite",
    ...whose(tenant),
    events,
    equity,
    positions,
    trades: (tape.trades ?? []).map((r) => ({ ...r, status: r.status as TradeRecord["status"], created_at: fmtEpoch(r.created_at) })),
    financials: row && row.hwm_usdg !== undefined && row.accrued_fee_usdg !== undefined
      ? { hwm_usdg: row.hwm_usdg, accrued_fee_usdg: row.accrued_fee_usdg } : null,
    agent,
    ...capital,
    ...gas,
    // WHAT THE BOOK MAY CLAIM, carried to the one page the owner reads: it
    // routes through the shared gate, which needs both of these. Null where a
    // ledger cannot count it: "none ever landed" is said of an agent only
    // when somebody counted.
    landed: tape.landed,
    contributionsKnown: known === null || known === undefined ? null : Number(known) === 1,
    newsSeq,
  };
}

/** The current run as SQL, or nothing for a ledger older than runs. */
interface Run {
  where: string;
  args: number[];
}

/** Deliberately not limited to the run: neither `events` nor `positions` has the column. */
async function readEvents(db: Db, account: string): Promise<FeedEvent[]> {
  const rows = (await orNotYet(db
    .prepare(
      `SELECT level, message, created_at
       FROM events WHERE agent_id = ? ORDER BY created_at DESC, id DESC LIMIT 40`,
    )
    .all(account), [])) as { level: FeedEvent["level"]; message: string; created_at: number }[];
  return rows.map((r) => ({ level: r.level, message: r.message, created_at: fmtEpoch(r.created_at) }));
}

const DAY_SEC = 86_400;
/** What the curve reaches back from its newest point: a day, and an hour to spare. */
const CURVE_SEC = DAY_SEC + 3_600;

/**
 * THE LAST DAY OF THE BOOK'S WORTH, AND THE POINT A DAY AGO.
 *
 * This was the newest 288 rows once, which at the production tick of 240
 * seconds is 19.2 hours — and `chg24` needs a point at or before twenty-four
 * hours ago (terminal/live.ts, equityDayAgo). "Daily change unavailable" on a
 * working, funded account was not the agent being new: it was a window bug that
 * looked like an honest silence. Then it was 900 rows, sixty hours, three
 * quarters of which nobody draws, and each of which lies on another page of the
 * longest table there is: the first owner after a quiet hour waited seconds.
 *
 * Now it is asked for as what it is. The window hangs on the newest mark, not
 * on the clock, so an agent that stopped a week ago still has a worth. Where
 * the rows do not reach the point a day ago (a tick of a minute, a gap) that
 * one point is asked for by name, and no further back than three days: worth
 * from a month ago is not what a day has changed.
 */
async function readMarks(db: Db, account: string, run: Run, newest: { at: number; mode: string | null }, nowSec: number): Promise<EquityPoint[]> {
  type Mark = { cash_usdg: number; vault_usdg: number; equity_usdg: number; at: number; mode: string | null };
  const columns = "cash_usdg, vault_usdg, equity_usdg, at, mode";
  const marks = (await db
    .prepare(`SELECT ${columns} FROM equity WHERE agent_id = ?${run.where} AND at > ? ORDER BY at DESC, id DESC LIMIT 900`)
    .all(account, ...run.args, newest.at - CURVE_SEC)) as Mark[];
  // ONE SERIES, ONE BOOK. The paper book opens at 1,000 USDG and the funded
  // one holds what the owner sent, and both write here — so an agent that
  // practised and then went live had a curve that stepped between two
  // different books, and `chg24` read the step as a day's performance. An
  // owner was shown "−$950.17 today" for a book down 2.7 cents.
  const series = sameBookAsLatest(marks.reverse());
  const dayAgo = nowSec - DAY_SEC;
  if (series.length && series[0]!.at > dayAgo) {
    const book = series[series.length - 1]!.mode ?? null;
    const before = (await db
      .prepare(
        `SELECT ${columns} FROM equity WHERE agent_id = ?${run.where} AND at <= ? AND at > ?${book === null ? "" : " AND mode = ?"}
          ORDER BY at DESC, id DESC LIMIT 1`,
      )
      .get(account, ...run.args, dayAgo, dayAgo - 2 * DAY_SEC, ...(book === null ? [] : [book]))) as Mark | undefined;
    if (before) series.unshift(before);
  }
  return series.map((r) => ({ cash_usdg: r.cash_usdg, vault_usdg: r.vault_usdg, equity_usdg: r.equity_usdg, at: fmtEpoch(r.at) }));
}

/** What the owner put in, less what they took out, and the pair a return is measured on. */
async function readCapital(db: Db, account: string, epoch: number | null): Promise<Pick<FeedResponse, "netContributionsUsdg" | "measured" | "contributionsWithheld">> {
  // The return's newest measured mark is read on its own, not off the tail of
  // `equity`: a dropped op holds for 26 hours, and the curve is not always that
  // far back.
  const [flows, mark] = await Promise.all([
    // EACH MOVEMENT ONCE (distinct-flows.ts): a carry or a log on record twice
    // is one deposit. Rows that contradict each other throw, and both figures
    // stay null — no return — rather than sum them or pick one, and the
    // response says why, so the desk does not read null as "no deposit".
    //
    // A DELIBERATE CORRECTION, besides: under EVERY spelling of the account
    // (LOWER(agent_id)), as the public board and the profile read it. This read
    // `agent_id = ?`, exact, so a deposit booked under the checksummed spelling
    // was in the book's cash and missing from what was subtracted from it —
    // the owner's own money published as profit. The equity reads beside it
    // are unchanged.
    orNotYet(readDistinctFlows(db, account, epoch), null).catch((error: unknown) => {
      if (error instanceof CapitalFlowsWithheld) return error;
      throw error;
    }),
    orNotYet(readMeasuredMark(db, account, epoch), null),
  ]);
  if (flows instanceof CapitalFlowsWithheld) return { netContributionsUsdg: null, measured: null, contributionsWithheld: flows.verdict };
  // Flows arrives with a worker migration: null, never zero.
  if (!flows) return { netContributionsUsdg: null, measured: null, contributionsWithheld: null };
  const all = netFlows(flows);
  // The same movements, collapsed over the whole run, then cut off at the mark.
  const by = mark ? netFlows(flows, mark.at) : null;
  return {
    netContributionsUsdg: all.n === 0 ? null : all.net,
    measured: mark && by ? { equityUsdg: mark.equity, at: fmtEpoch(mark.at), netContributionsUsdg: by.n === 0 ? null : by.net } : null,
    contributionsWithheld: null,
  };
}

/**
 * A DELIBERATE CORRECTION: one row per OPERATION (distinctTrades), and
 * reverted operations as well as landed ones. This summed raw landed rows, so
 * a redeploy's re-recorded copy of a paid op charged its gas twice, and a
 * revert, which burns gas too, was never charged at all. It now counts what
 * the profile and the board charge (readOperationCounts, gasAt), over the
 * whole run as before.
 */
async function readGas(db: Db, account: string, run: Run): Promise<Pick<FeedResponse, "gasUsdg" | "gasUnpricedTrades">> {
  const row = (await orNotYet(db
    .prepare(
      `SELECT COALESCE(SUM(t.gas_usdg), 0) AS usdg,
              COUNT(CASE WHEN t.gas_wei IS NOT NULL AND t.gas_usdg IS NULL THEN 1 END) AS unpriced
         FROM ${distinctTrades(`LOWER(t.agent_id) = LOWER(?)${run.where}`)}
        WHERE t.status IN ('landed', 'reverted')`,
    )
    .get(account, ...run.args), undefined)) as { usdg: number; unpriced: number | null } | undefined;
  // gas_usdg arrives with a worker migration; until then nobody added it up.
  return { gasUsdg: row ? row.usdg ?? 0 : null, gasUnpricedTrades: row ? row.unpriced ?? 0 : null };
}
