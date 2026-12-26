/**
 * WHY THIS AGENT IS QUIET, as reasons an owner can read (why-quiet.ts holds
 * the list). The first is the one a screen shows. The rest are for a question
 * the first does not answer: "I am not looking for new coins" explains a quiet
 * day and refuses no order, and a reached loss limit behind it does.
 *
 * Nothing new is decided here. inactivity.ts picks the cause, attention.ts
 * says what needs whom, and this puts them in order:
 *
 *  1. What stops the agent altogether, as the diagnosis ranks it. Where the
 *     two services differ (a permission the worker could not start with, or
 *     has not picked up) attention.ts is followed, because it reads the
 *     worker's own row against the permission now in force.
 *  2. What Merrymen or the owner has switched off.
 *  3. What holds back buying now: the loss limit, the day's money, the day's
 *     trades, the day's energy, then the newest line the worker itself wrote.
 *  4. What it did with its time: traded, looked, was turned back.
 *
 * Records only. A state whose start no record gives has `since: null`, and an
 * agent about which nothing is written gets "nothing-recorded". The worker's
 * text is used to recognise a reason and never returned: it can carry raw
 * provider errors, chat ids and addresses.
 */
import type { Db } from "../../../../worker/src/db";
import { spellings } from "../../../../worker/src/mcp/notify";
import { accountsIn, LOCAL, type OwnAgent } from "../own-agent";
import { why, type WhyCode, type WhyQuiet } from "../why-quiet";
import { OPENINGS, standing, type Said } from "../why-quiet-said";
import { readAgentAttention, type AttentionItem } from "./attention";
import { SHADOW_DECISION_SOURCES, type RuleFamily } from "./decisions";
import { diagnoseInactivity, readInactivityInputs, type CauseKind, type Diagnosis, type InactivityInputs } from "./inactivity";
import type { SettingsView } from "./settings-view";

const DAY = 86_400;
/** How far back a line that is only written once per change is looked for. */
const SAID_BACK = 7 * DAY;
/** How long a new permission may take to be picked up, as attention.ts allows a first heartbeat. */
const PICK_UP_GRACE = 15 * 60;

export interface QuietQuestion {
  tenant: string;
  /** The account the permission in force names; null when there is none. */
  account: string | null;
  /** Every account this owner's agent has had. */
  accounts: readonly string[];
  chainId: number | null;
  grantedAt: number | null;
  expiresAt: number | null;
  /** Null when they could not be read. */
  settings: SettingsView | null;
  /** The day's energy for new trades is used up. */
  energySpent: boolean;
  /** The agent thinks with a key its owner brought. */
  ownKey: boolean;
  /** Not a hosted agent: nobody but the owner looks after it. */
  ownMachine: boolean;
  now: number;
}

export interface QuietFacts extends Pick<QuietQuestion, "chainId" | "energySpent" | "ownKey" | "ownMachine" | "now"> {
  hadOne: boolean;
  inputs: InactivityInputs;
  diagnosis: Diagnosis;
  attention: readonly AttentionItem[];
  said: Said | null;
  /** The agent's own newest decisions since its permission was signed. */
  lastBuy: number | null;
  lastHold: number | null;
}

/** What holds now for an owner's own agent, the best explanation first. `db` is null on an own machine that has no ledger yet. */
export async function reasonsOf(db: Db | null, agent: OwnAgent, o: { energySpent: boolean; now: number }): Promise<WhyQuiet[]> {
  const { grant } = agent;
  const question = {
    tenant: agent.asker, account: grant?.smartAccount ?? null, chainId: grant?.chainId ?? null,
    grantedAt: grant?.grantedAt ?? null, expiresAt: grant?.expiresAt ?? null,
    settings: agent.settings, ownKey: agent.ownKey, ownMachine: agent.asker === LOCAL, ...o,
  };
  return db ? readReasons(db, { ...question, accounts: await accountsIn(db, agent) }) : [whyWithoutLedger(question)];
}

/** Throws when the ledger cannot be read: unread is never "nothing recorded". */
export async function readReasons(db: Db, q: QuietQuestion): Promise<WhyQuiet[]> {
  const inputs = await readInactivityInputs(db, { ...q, windowSec: DAY });
  const attention = await readAgentAttention(db, { ...q, slug: "-", links: { grant: null, deposit: null, settings: null } });
  const floor = Math.max(q.now - SAID_BACK, q.grantedAt ?? 0);
  return reasons({
    ...q,
    hadOne: q.accounts.length > 0,
    inputs,
    diagnosis: diagnoseInactivity(inputs),
    attention: attention.items,
    ...(q.account ? await readOwnWords(db, q.account, floor) : { said: null, lastBuy: null, lastHold: null }),
  });
}

/** An own machine whose agent has never run has no ledger yet. Its permission is all there is to go by. */
export function whyWithoutLedger(q: Pick<QuietQuestion, "account" | "grantedAt" | "expiresAt" | "ownMachine" | "now">): WhyQuiet {
  if (!q.account) return why("never-signed", q.ownMachine);
  if (q.expiresAt !== null && q.expiresAt <= q.now) return why("permission-ended", q.ownMachine, { since: q.expiresAt });
  return why(q.now - (q.grantedAt ?? 0) > PICK_UP_GRACE ? "not-picked-up" : "just-signed", q.ownMachine, { since: q.grantedAt });
}

async function readOwnWords(db: Db, account: string, floor: number): Promise<Pick<QuietFacts, "said" | "lastBuy" | "lastHold">> {
  const ids = spellings(account);
  const mine = `agent_id IN (${ids.map(() => "?").join(", ")})`;
  const line = (await db.prepare(
    `SELECT message, created_at FROM events WHERE ${mine} AND created_at >= ? AND (${OPENINGS.map(() => "message LIKE ?").join(" OR ")})
      ORDER BY created_at DESC, id DESC LIMIT 1`,
  ).get(...ids, floor, ...OPENINGS.map((o) => `${o}%`))) as { message: string; created_at: number } | undefined;
  const decided = (await db.prepare(
    `SELECT action, MAX(at) AS at FROM decisions WHERE ${mine} AND at >= ? AND action IN ('buy', 'hold')
      AND source NOT IN (${SHADOW_DECISION_SOURCES.map(() => "?").join(", ")}) GROUP BY action`,
  ).all(...ids, floor, ...SHADOW_DECISION_SOURCES)) as Array<{ action: string; at: number }>;
  const last = (action: string) => {
    const at = Number(decided.find((d) => d.action === action)?.at);
    return Number.isFinite(at) && at > 0 ? at : null;
  };
  return {
    said: line ? { message: String(line.message), at: Number(line.created_at) } : null,
    lastBuy: last("buy"),
    lastHold: last("hold"),
  };
}

/** Never empty: what it did with its time is always one. Pure. */
export function reasons(f: QuietFacts): WhyQuiet[] {
  const say = (code: WhyCode, when?: Parameters<typeof why>[2]) => why(code, f.ownMachine, when);
  const stops = whatStopsIt(f, say);
  // No agent, or a permission its worker has yet to take up: what else is written is about an earlier one.
  if (!f.inputs.account || !pickedUp(f)) return stops;
  return [...stops, ...whatIsSwitchedOff(f, say), ...whatHoldsBuying(f, say), whatItDid(f, say)];
}

type Say = (code: WhyCode, when?: Parameters<typeof why>[2]) => WhyQuiet;

const about = (f: QuietFacts, kind: AttentionItem["kind"]) => f.attention.find((x) => x.kind === kind);
/** Reads that are failing now, by what is read: attention.ts keys them so. */
const failing = (f: QuietFacts, ...what: Array<"market" | "coins" | "brain" | "model">) =>
  f.attention.find((x) => x.kind === "provider-failure" && what.some((w) => x.key.endsWith(`:${w}`)));
const checked = (f: QuietFacts, category: string) => f.diagnosis.checks.find((c) => c.category === category);

// ── 1 ──

const RAIL: Readonly<Record<string, WhyCode>> = {
  "rollout-hold": "rollout-hold",
  "real-trading-not-open": "real-trading-not-open",
  "sells-only": "sells-only",
  "no-executor": "no-executor",
  "dead-policy": "dead-policy",
  "wrong-chain": "wrong-chain",
  "grant-too-wide": "grant-too-wide",
  "not-armed": "getting-ready",
};

function whatStopsIt(f: QuietFacts, say: Say): WhyQuiet[] {
  const { inputs: i, diagnosis: dx } = f;
  if (!i.account) return [f.hadOne ? say("stopped", { since: i.killAt }) : say("never-signed")];
  const all: WhyQuiet[] = [];
  // While its books are checked nothing its owner signs or sends would help, so that is said before all else.
  if (about(f, "recovery-hold")) all.push(say("held-for-check"));
  const failed = about(f, "arm-error");
  if (failed) all.push(say("could-not-start", { since: failed.started_at }));
  const { grantedAt, expiresAt } = i.permission;
  if (expiresAt !== null && expiresAt <= f.now) all.push(say("permission-ended", { since: expiresAt }));
  if (about(f, "worker-stale")?.key.includes(":since-")) all.push(say("not-picked-up", { since: grantedAt }));
  if (!pickedUp(f)) return [...all, say("just-signed", { since: grantedAt })];

  const kinds: Partial<Record<CauseKind, (cause: { since: number | null }) => WhyQuiet | null>> = {
    not_permitted: (cause) => i.agentRow?.status === "killed" ? say("stopped", { since: i.killAt }) : say("permission-ended", { since: cause.since }),
    worker_not_reporting: (cause) => say("silent", { since: cause.since }),
    paused: (cause) => say("paused", { since: cause.since }),
    unfunded: () => unfunded(f, say),
    consent_off: () => consentOff(i.settings, say),
    live_rail_blocked: () => {
      const rule = i.agentRow?.live_blocker;
      return rule ? say(RAIL[rule] ?? "blocked") : null;
    },
    missing_data: (cause) => {
      const c = checked(f, "market_data")!;
      const old = Number(c.observed.last_valuation_age_s) > Number(c.threshold?.last_valuation_within_s);
      return old ? say("prices-unread", { since: cause.since }) : say("coins-unread", { since: failing(f, "coins")?.started_at });
    },
    provider_failure: () => notThinking(f, say),
  };
  // The diagnosis picks one cause. What else blocks comes after it, but not a failing thinking service: an agent may trade beside one.
  const also = dx.checks.filter((c) => c.category !== dx.primary.category && c.category !== "provider");
  for (const cause of [dx.primary, ...also]) {
    const found = cause.kind && checked(f, cause.category)?.status === "blocking" ? kinds[cause.kind]?.(cause) : null;
    if (found) all.push(found);
  }
  return all;
}

/** The worker has taken up the permission now in force: attention.ts `adopted`. */
function pickedUp({ inputs: i, chainId }: QuietFacts): boolean {
  const row = i.agentRow;
  const signed = i.permission.grantedAt ?? row?.granted_at ?? null;
  if (signed === null) return true;
  return row !== null && row.beat_at !== null && row.beat_at >= signed
    && row.expires_at === i.permission.expiresAt && (chainId === null || row.chain_id === chainId);
}

function unfunded(f: QuietFacts, say: Say): WhyQuiet | null {
  const rule = f.inputs.agentRow?.live_blocker;
  if (rule === "no-gas" || rule === "no-cash") return say(rule);
  const seen = checked(f, "funding")!.observed;
  if (seen.eth_wei === "0" && seen.gas_sponsored !== true) return say("no-gas");
  return typeof seen.cash_usdg === "number" && seen.cash_usdg <= 0 ? say("no-cash") : null;
}

function consentOff(s: SettingsView | null, say: Say): WhyQuiet | null {
  if (!s) return null;
  if (!s.liveTradingEnabled && !s.paperTradingEnabled) return say("both-off");
  if (s.strategy !== "trencher") return null;
  return s.assetMode === "stocks" ? say("stocks-only") : s.trencherLiveEnabled !== true ? say("new-coins-off") : null;
}

const notThinking = (f: QuietFacts, say: Say) =>
  say(f.ownKey ? "own-key-failing" : "thinking-failed", { since: failing(f, "brain", "model")?.started_at });

// ── 2 ──

function whatIsSwitchedOff(f: QuietFacts, say: Say): WhyQuiet[] {
  const row = f.inputs.agentRow;
  const rule = row?.live_blocker ?? null;
  // Theirs to lift, whichever way the owner's own switch stands.
  if (rule === "rollout-hold" || rule === "real-trading-not-open" || rule === "sells-only") return [say(rule)];
  // The worker trading for real is newer than any switch we read.
  if (row?.mode === "live" && rule === null) return [];
  const wanted = f.inputs.settings?.liveTradingEnabled;
  if (wanted === false || (wanted === undefined && rule === "live-not-enabled")) return [say("live-not-enabled")];
  // Switched on, and the worker has yet to notice.
  return rule === "live-not-enabled" || rule === "not-armed" ? [say("getting-ready")] : [];
}

// ── 3 ──

function whatHoldsBuying(f: QuietFacts, say: Say): WhyQuiet[] {
  const i = f.inputs;
  const all: WhyQuiet[] = [];
  const trip = about(f, "breaker");
  if (trip) all.push(say(i.breaker?.by === "contract" ? "own-breaker" : "loss-stop", { since: trip.started_at }));
  const day = about(f, "daily-cap");
  if (day) all.push(say("day-spent", { since: day.started_at }));
  const count = about(f, "ops-cap");
  if (count) all.push(say("trades-spent", { since: count.started_at }));

  const cash = i.liveFunding && i.liveFunding.cash_usdg !== null ? { at: i.liveFunding.at, usdg: i.liveFunding.cash_usdg } : null;
  const told = standing(f.said, { now: f.now, assetMode: i.settings ? i.settings.assetMode : undefined, cash });
  // It bought, or looked and held, since: then the line is no longer its newest word.
  const word = told && told.at >= Math.max(f.lastBuy ?? 0, f.lastHold ?? 0) ? told : null;
  const limit = word?.code === "day-spent" || word?.code === "trades-spent";
  if (word && limit) all.push(say(word.code, { at: word.at }));
  if (f.energySpent) all.push(say("energy-spent"));

  // Failing now, and nothing has worked since the last failure.
  const unread = failing(f, "market");
  if (unread && (i.events.market_unreadable.last_at ?? 0) > (i.valuation?.at ?? 0)) all.push(say("prices-unread", { since: unread.started_at }));
  const failed = Math.max(i.events.provider_failure.last_at ?? 0, i.decisions.brain_failure_last_at ?? 0);
  if (failing(f, "brain", "model") && failed > Math.max(f.lastBuy ?? 0, f.lastHold ?? 0, word?.at ?? 0)) all.push(notThinking(f, say));
  if (word && !limit) all.push(say(word.code === "thinking-failed" && f.ownKey ? "own-key-failing" : word.code, { at: word.at }));
  return all;
}

// ── 4 ──

const TURNED_BACK: Partial<Record<CauseKind, { code: WhyCode; families: readonly RuleFamily[] }>> = {
  policy_refusal: { code: "turned-back", families: ["policy", "preflight"] },
  quote_failure: { code: "no-price", families: ["quote"] },
  execution_failure: { code: "did-not-land", families: ["execution"] },
  live_rail_blocked: { code: "turned-back", families: ["live_rail"] },
  unfunded: { code: "turned-back", families: ["funding"] },
  consent_off: { code: "turned-back", families: ["consent"] },
  unrecognised_refusal: { code: "turned-back", families: ["other"] },
};
/** Refused because the permission in force does not cover the coin. */
const NOT_COVERED: ReadonlySet<string> = new Set(["no-exit", "asset-allowlist"]);

function whatItDid(f: QuietFacts, say: Say): WhyQuiet {
  const { inputs: i, diagnosis: dx } = f;
  const refusal = TURNED_BACK[dx.primary.kind];
  if (refusal) {
    // The most frequent of the kind that made the diagnosis say so.
    const bucket = dx.refusals.find((b) => refusal.families.includes(b.family));
    if (!bucket) return say("nothing-recorded");
    if (NOT_COVERED.has(bucket.key) && bucket.last_at >= (i.permission.grantedAt ?? 0)) return say("coins-locked", { at: bucket.last_at });
    return say(refusal.code, { at: bucket.last_at, rule: bucket.label ? bucket.key : null });
  }
  switch (dx.primary.kind) {
    case "trading": return say("traded", { at: i.lastLive?.at });
    case "model_hold":
    case "hold_kind_unrecorded": return say("looked-and-held", { at: f.lastHold ?? i.decisions.last_at });
    case "brain_gate_hold": return say("checks-said-wait", { at: f.lastHold ?? i.decisions.last_at });
    case "stale_mark_hold": return say("prices-old", { at: f.lastHold ?? i.decisions.last_at });
    case "strategy_idle": return say("nothing-to-do", { at: i.decisions.last_at });
    case "brain_refused": return say("undecided", { at: i.decisions.last_at });
    case "proposal_dropped": return say("turned-back", { at: i.decisions.last_at });
    case "no_trade_reached_wall": return say("decided-not-sent", { at: f.lastBuy ?? i.decisions.last_at });
    case "awaiting_confirmation": return say("waiting-for-chain", { at: i.trades.rows.find((t) => t.status === "submitted")?.created_at });
    case "stale_records": return say("records-late", { since: dx.primary.since });
    default: return say("nothing-recorded");
  }
}
