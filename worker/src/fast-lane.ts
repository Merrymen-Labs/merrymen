/**
 * A HELD COIN THAT MOVES IS LOOKED AT WITHIN SECONDS. Off unless MERRYMEN_FINDER=1, like the finder (finder/main.ts).
 *
 * A round looks at what is held once a minute. The finder reads the chain every two seconds anyway, for everybody. So the
 * orchestrator asks its table one question every two seconds, about every coin an agent of this fleet holds, and tells an
 * agent when one of its coins moved:
 *
 *   startFastLane    orchestrator: the question, and one short message over the channel each agent already has.
 *   createFastLane   agent: holds the message against its own positions, with its own exit rule.
 *
 * THE MESSAGE IS A HINT AND NEVER AN ORDER. All it can do is bring the next regular round forward (command-wake.ts
 * wakeDecision). That round reads everything itself and decides itself, and what it reads of one moment only it reads a
 * second time before it sells (`notYet`). A round without a sale is all a wrong hint can cost.
 *
 * NOT EVERYBODY IN THE SAME SECOND. Whoever holds a coin that falls hears of it at once, and starts one after another
 * (`waitMs`): the endpoint they all read and the pool they all sell into carry a few at a time.
 *
 * WHO IS TOLD is decided by the process the message goes to, from the holdings the orchestrator read in that agent's own
 * ledger. Nothing in a message names an owner, and an agent answers nothing.
 */
import type { ChildProcess } from "node:child_process";
import { CHAINS } from "../../packages/core/src/index";
import { finderOn } from "./coin-file";
import { tablePresent, type Db } from "./db";
import { markOf } from "./finder/store";
import { errorText } from "./redact-urls";
import { shouldExit, type ExitCause, type OpenPosition, type TrencherConfig } from "./strategies/trencher";

/** `lane: 1` keeps it apart from what else travels on the channel (fomo/broker.ts, flow-broker.ts). `at`: how far the chain was read, in seconds. `waitMs`: this agent's place in the row. */
export interface PriceHint { lane: 1; coin: string; price: number; sizeUsd: number | null; at: number; waitMs: number }

/** From one agent of the row to the next, and the longest the last one waits: by then its own regular round has come or is near. */
const NEXT_MS = 200, ROW_MS = 50_000;

/** Null for anything that is not exactly a hint. */
export function hintOf(msg: unknown): PriceHint | null {
  const m = msg as PriceHint | null;
  if (typeof m !== "object" || m === null || m.lane !== 1 || typeof m.coin !== "string" || !/^0x[0-9a-f]{40}$/.test(m.coin)) return null;
  if (!Number.isFinite(m.price) || m.price <= 0 || !Number.isFinite(m.at)) return null;
  if (m.sizeUsd !== null && (!Number.isFinite(m.sizeUsd) || m.sizeUsd < 0)) return null;
  if (!Number.isFinite(m.waitMs) || m.waitMs < 0 || m.waitMs > ROW_MS) return null;
  return { lane: 1, coin: m.coin, price: m.price, sizeUsd: m.sizeUsd, at: m.at, waitMs: m.waitMs };
}

// ── the orchestrator's side ─────────────────────────────────────────────────

export const LOOK_EVERY_MS = 2_000;
/** A reading older than this is not told: the finder stands still, or the chain does. */
export const HINT_MAX_AGE_SEC = 20;
const MOVED = 0.01, POOL_LEFT = 0.8;

export interface AgentHere { proc: Pick<ChildProcess, "connected" | "send">; coins: readonly string[] }
export interface FastLaneDeps {
  env: Readonly<Record<string, string | undefined>>;
  db: () => Promise<Db>;
  agents: () => AgentHere[];
  log: (line: string) => void;
  now?: () => number;
  everyMs?: number;
}

/** Asks again and again beside the main loop, never two questions at once, and never throws. The answer stops it; null when it is off. */
export function startFastLane({ env, db, agents, log, now = Date.now, everyMs = LOOK_EVERY_MS }: FastLaneDeps): (() => void) | null {
  if (!finderOn(env)) return null;
  let stopped = false, said = "", made = false, looks = 0, timer: NodeJS.Timeout | undefined;
  /** What each process was told last. By process, so one that was started anew is told anew. */
  const told = new WeakMap<object, Map<string, { price: number; sizeUsd: number | null }>>();
  const look = async (): Promise<string> => {
    const here = agents().filter((h) => h.proc.connected && h.coins.length > 0);
    const coins = [...new Set(here.flatMap((h) => h.coins.map((c) => c.toLowerCase())))];
    if (coins.length === 0) return said;
    const pg = await db();
    if (!(made ||= await tablePresent(pg, "coin_now"))) return "no finder has written here yet";
    const rows = (await pg.prepare(
      `SELECT c.address, n.price, n.size_usd, m.at FROM coin c JOIN coin_now n ON n.coin_id = c.id JOIN finder_mark m ON m.source = ?
       WHERE c.chain = ? AND c.address = ANY(?::text[])`).all(markOf(CHAINS.robinhood), CHAINS.robinhood, coins)) as { address: string; price: number | null; size_usd: number | null; at: number | null }[];
    const read = new Map(rows.map((r) => [r.address, r]));
    // Another one begins the row at every look, so nobody is always the last to sell.
    const first = looks++ % here.length, gap = Math.min(NEXT_MS, ROW_MS / here.length);
    let old = false, place = 0;
    for (const { proc, coins: held } of [...here.slice(first), ...here.slice(0, first)]) {
      let heard = false;
      const before = told.get(proc) ?? new Map<string, { price: number; sizeUsd: number | null }>(), after: typeof before = new Map();
      told.set(proc, after);
      for (const coin of new Set(held.map((c) => c.toLowerCase()))) {
        const r = read.get(coin), last = before.get(coin);
        if (last) after.set(coin, last);
        if (!r || r.at === null) continue;
        if (now() / 1000 - Number(r.at) > HINT_MAX_AGE_SEC) { old = true; continue; }
        const hint = hintOf({ lane: 1, coin, price: Number(r.price), sizeUsd: r.size_usd === null ? null : Number(r.size_usd), at: Number(r.at), waitMs: Math.round(place * gap) });
        if (!hint) continue;
        const moved = !last || Math.abs(hint.price / last.price - 1) >= MOVED || (hint.sizeUsd !== null && last.sizeUsd !== null && hint.sizeUsd <= last.sizeUsd * POOL_LEFT);
        // With a callback, so that a channel that closes at this moment ends in a word and not in an error nobody catches.
        if (moved && !stopped && proc.connected) try { proc.send(hint, undefined, undefined, () => {}); after.set(coin, hint); heard = true; } catch { /* it has just left */ }
      }
      if (heard) place += 1;
    }
    return old ? "waits, the finder's reading is old" : "on";
  };
  const pass = async () => {
    const word = await look().catch((e) => `not read: ${errorText(e).slice(0, 200)}`);
    if (word !== said) { said = word; log(`fast look at held coins: ${word}`); }
    if (!stopped) { timer = setTimeout(pass, everyMs); timer.unref(); }
  };
  void pass();
  return () => { stopped = true; clearTimeout(timer); };
}

// ── the agent's side ────────────────────────────────────────────────────────

/** The shortest pause between two wakes for one coin, and how many five minutes may hold. */
export const WAKE_PAUSE_MS = 20_000, WAKES_MAX = 10;
const WAKES_WITHIN_MS = 300_000;

export interface FastLane {
  /** Whatever came over the channel. */
  hint(msg: unknown): void;
  /** A regular round begins. `sellFirst`: a coin brought it forward for the first time. `fresh`: coins it asks the chain about, however young the kept price is. */
  round(): { sellFirst: boolean; fresh: ReadonlySet<string> };
  /** What that round found open, handed through; and once more after it traded. */
  sees<T extends readonly OpenPosition[]>(open: T): T;
  /**
   * A sale that waits for a second reading, at least WAKE_PAUSE_MS after the first, because the round was brought forward
   * and the reading is of one moment. The pool's own average of a quarter of an hour is believed at once, and so is the
   * clock. `readAtSec`: when the reading was made, if that is known.
   */
  notYet(token: string, seen: { cause: ExitCause; source: string | null; readAtSec?: number }): boolean;
  /** The start the next round is counted from: a round brought forward leaves the agent its old place in the minute. */
  countsFrom(startedAt: number, everyMs: number): number;
  /** A wake was asked for and no round has begun since. */
  waiting(): boolean;
  stop(): void;
}

interface Watched {
  pos: OpenPosition;
  hint: PriceHint | null;
  heardAt: number;
  /** The finder's size of the pool when the last round looked: the two measure a pool differently, so only its change is used. */
  sizeThen: number | null;
  /** Its time ran out since the last round. */
  aged: boolean;
  asked: boolean;
  owed: boolean;
  /** Wakes in a row that each found a reason to sell and left it unsold. */
  tries: number;
  pause: unknown;
  pauseEnds: number;
  /** When the reading was made that a sale still waits on, and what that was when this round began. */
  doubt: number | null;
  before: number | null;
  /** The reading that was not believed at once. Kept as a price it must not sell in the next round either. */
  held: number | null;
}

export function createFastLane(d: {
  now: () => number;
  setTimer: (fn: () => void, ms: number) => unknown;
  clearTimer: (h: unknown) => void;
  /** The rule its strategy sells by now, or null when none of it would sell. */
  cfg: () => TrencherConfig | null;
  /** The pool as the last round measured it. */
  liquidityOf: (token: `0x${string}`) => number | null;
  /** Brings the next regular round forward. */
  wake: () => void;
  log?: (line: string) => void;
}): FastLane {
  const coins = new Map<string, Watched>();
  /** Kept apart from what is open: a coin that is sold and bought again has no new allowance. */
  const wakes = new Map<string, number[]>();
  /** The last word about coins not known here yet: one just bought is told before a round has seen it. */
  const early = new Map<string, { hint: PriceHint; heardAt: number }>();
  let stopped = false, roundAt = 0, woken = false, seen = true, due = 0, limit: unknown = null;

  const verdict = (coin: string, w: Watched): string | null => {
    const cfg = d.cfg();
    if (!cfg) return null;
    if (w.aged) return "its time is up";
    if (!w.hint) return null;
    const price8 = BigInt(Math.round(w.hint.price * 1e8)), depth = d.liquidityOf(w.pos.token);
    // Below what eight places can carry: no price, and that is not a reason to sell.
    if (price8 <= 0n) return null;
    const liquidityUsd = depth !== null && w.hint.sizeUsd !== null && w.sizeThen ? (depth * w.hint.sizeUsd) / w.sizeThen : null;
    const v = shouldExit(w.pos, { price8, liquidityUsd, nowSec: Math.floor(d.now() / 1000) }, cfg);
    // Time has its own timer. A coin past its time that cannot be sold would else ask again at every move.
    return v.exit && v.cause !== "aged" ? v.why : null;
  };
  /** When this coin may next wake a round. Each wake in a row that changed nothing doubles the pause, up to five minutes. */
  const freeAt = (coin: string, w: Watched): number => {
    const past = (wakes.get(coin) ?? []).filter((t) => t > d.now() - WAKES_WITHIN_MS);
    if (past.length === 0) { wakes.delete(coin); return 0; }
    wakes.set(coin, past);
    const pause = Math.min(WAKES_WITHIN_MS, WAKE_PAUSE_MS * 2 ** Math.max(0, w.tries - 1));
    return Math.max(past.at(-1)! + pause, past.length >= WAKES_MAX ? past[0]! + WAKES_WITHIN_MS : 0);
  };
  /** Not lost: whatever was heard last is judged again when the pause ends. */
  const later = (coin: string, w: Watched, at: number): void => {
    w.owed = true;
    if (w.pause !== null && w.pauseEnds <= at) return;
    if (w.pause !== null) d.clearTimer(w.pause);
    w.pauseEnds = at;
    w.pause = d.setTimer(() => { w.pause = null; if (w.owed) look(coin, w); }, Math.max(0, at - d.now()));
  };
  const nothingOwed = (w: Watched): void => {
    w.owed = false;
    if (w.pause !== null) d.clearTimer(w.pause);
    w.pause = null;
  };
  const look = (coin: string, w: Watched, waitMs = 0): void => {
    if (stopped || coins.get(coin) !== w) return;
    const why = verdict(coin, w);
    if (!why) { nothingOwed(w); w.tries = 0; w.doubt = null; return; }
    const at = Math.max(freeAt(coin, w), d.now() + waitMs);
    if (at > d.now()) { later(coin, w, at); return; }
    nothingOwed(w); w.asked = true; w.tries += 1;
    wakes.set(coin, [...(wakes.get(coin) ?? []), d.now()]);
    d.log?.(`[fast] ${w.pos.symbol}: ${why}, the next round comes now`);
    d.wake();
  };
  const drop = (coin: string): void => {
    const w = coins.get(coin);
    if (w && w.pause !== null) d.clearTimer(w.pause);
    coins.delete(coin);
  };
  /** One timer, for whichever position's time runs out first. */
  const watchTime = (): void => {
    if (limit !== null) d.clearTimer(limit);
    limit = null;
    const cfg = d.cfg(), now = d.now();
    if (!cfg || stopped) return;
    const over = (w: Watched) => (w.pos.entrySec + cfg.maxHoldSec + 1) * 1000;
    const next = Math.min(...[...coins.values()].map(over).filter((t) => t > now));
    if (!Number.isFinite(next)) return;
    limit = d.setTimer(() => {
      limit = null;
      for (const [coin, w] of [...coins]) if (over(w) === next && next <= d.now()) { w.aged = true; w.heardAt = d.now(); look(coin, w); }
      watchTime();
    }, Math.min(next - now, 2 ** 31 - 1));
  };

  return {
    hint(msg) {
      const h = stopped ? null : hintOf(msg), w = h && coins.get(h.coin);
      if (!h) return;
      if (!w) {
        early.delete(h.coin); early.set(h.coin, { hint: h, heardAt: d.now() });
        if (early.size > 32) early.delete(early.keys().next().value!);
        return;
      }
      w.hint = h; w.heardAt = d.now(); w.sizeThen ??= h.sizeUsd;
      look(h.coin, w, h.waitMs);
    },
    round() {
      roundAt = d.now(); woken = false; seen = false;
      let sellFirst = false;
      const fresh = new Set<string>();
      for (const [coin, w] of coins) {
        if (w.asked || w.owed || w.held !== null) fresh.add(coin);
        if (!w.asked) continue;
        w.asked = false; woken = true;
        // One that was tried and is still here must not keep the agent from its other work.
        if (w.tries <= 1) sellFirst = true;
        // Until this round has seen it. One that cannot read the chain sees nothing.
        later(coin, w, Math.max(freeAt(coin, w), roundAt + WAKE_PAUSE_MS));
      }
      return { sellFirst, fresh };
    },
    sees(open) {
      if (stopped) return open;
      const now = new Map(open.map((p) => [p.token.toLowerCase(), p])), again = seen;
      seen = true;
      for (const coin of [...coins.keys()]) if (!now.has(coin)) drop(coin);
      for (const [coin, pos] of now) {
        const w = coins.get(coin);
        if (!w) {
          const e = early.get(coin), hint = e && d.now() - e.heardAt < WAKE_PAUSE_MS ? e.hint : null;
          const anew: Watched = { pos, hint, heardAt: d.now(), sizeThen: hint?.sizeUsd ?? null, aged: false, asked: false, owed: false, tries: 0, pause: null, pauseEnds: 0, doubt: null, before: null, held: null };
          coins.set(coin, anew); early.delete(coin);
          // In the round that is about to judge it itself there is nothing to ask for.
          if (hint && again) look(coin, anew, hint.waitMs);
          continue;
        }
        w.pos = pos;
        if (again) continue;
        w.sizeThen = w.hint?.sizeUsd ?? null;
        w.before = w.doubt; w.doubt = null;
        // What was heard before this round began, the round has read for itself.
        if (w.heardAt <= roundAt) { w.aged = false; w.asked = false; nothingOwed(w); }
      }
      watchTime();
      return open;
    },
    notYet(token, { cause, source, readAtSec }) {
      const coin = token.toLowerCase(), w = coins.get(coin);
      if (!w || stopped || cause === "aged" || (source === "pool" && (cause === "stop" || cause === "take"))) return false;
      const read = readAtSec === undefined ? null : readAtSec * 1000;
      // A round in its own time decides as it does without any of this.
      const since = w.before ?? (woken || (read !== null && read === w.held) ? read ?? d.now() : null);
      if (since === null) return false;
      w.doubt = since;
      if ((read ?? roundAt) - since >= WAKE_PAUSE_MS) return false;
      if (w.before === null) w.tries = 0;
      w.held = read ?? since;
      later(coin, w, since + WAKE_PAUSE_MS);
      return true;
    },
    countsFrom(startedAt, everyMs) {
      if (!woken || due === 0) due = startedAt + everyMs;
      else while (due <= d.now()) due += everyMs;
      return due - everyMs;
    },
    waiting: () => !stopped && [...coins.values()].some((w) => w.asked),
    stop() {
      stopped = true;
      for (const coin of [...coins.keys()]) drop(coin);
      if (limit !== null) d.clearTimer(limit);
    },
  };
}
