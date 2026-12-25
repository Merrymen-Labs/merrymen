/**
 * WHAT IS WRONG RIGHT NOW, in one short list of words.
 *
 * A fleet needs things it does not own: a disk, Postgres, an address to read
 * the chain from, somebody to send its orders and somebody who pays the
 * network, a list of coins, a model. When one of them went away, a line in a
 * log said so, and a log is read by whoever already knows. This list is
 * written with every heartbeat (fleet-heartbeat.ts, column `wrong`), and the
 * web reads it back.
 *
 * WHO NOTICES. An agent is the one that meets a refusal, so it keeps its own
 * list (`outside`) and puts it into the heartbeat file of its home. The
 * supervisor reads those files on its way past, adds what only it can see (the
 * disk, the locks, a step that hangs, an agent that is down) and makes one
 * entry of each thing.
 *
 * WORDS FROM A FIXED SET, WHEN THEY ARE WRITTEN AND WHEN THEY ARE READ. Never
 * a sentence, an address, a name or a message somebody else wrote: `wrongOf`
 * makes the list anew out of what it knows, so nothing can ride along in it.
 */

/** What a fleet needs, and each word for how it can be wrong. */
export const WRONG_WHY = {
  /** The fleet's own volume. */
  disk: ["filling", "nearly-full", "full", "unread"],
  database: ["silent", "refused"],
  /** Reading the chain. */
  chain: ["on-reserve", "over-budget", "unreadable"],
  /** Who takes an order to the chain. */
  bundler: ["unreachable", "refused"],
  /** Who pays the network for it. */
  "fee-payer": ["unreachable", "refused", "own-eth", "no-eth"],
  "coin-data": ["on-reserve", "plan", "key", "limit", "unreachable"],
  /** The language model a worker asks itself, on the house's key. */
  model: ["on-reserve", "billing", "key", "limit", "unreachable", "missing"],
  /** The one behind the Brain, which has a key of its own; or the Brain. */
  brain: ["on-reserve", "billing", "key", "limit", "unreachable", "missing"],
  telegram: ["not-polling", "revoked"],
  /** Workers that should run and do not. */
  agents: ["down", "crashing"],
  /** An agent whose own book could not be proven, and which does not trade. */
  book: [
    "no-record", "other-file", "rows-missing", "cursor-behind", "book-lost", "unreadable", "unproven",
    "other-volume", "other-account", "no-identity", "strange-rows", "not-armed", "no-receipt", "no-permission", "repair-open",
  ],
  /** A step of the supervisor's own pass. */
  step: ["failed", "late", "still"],
  /** What this build has no word for yet: only its level and its time are read (wrongOf). */
  other: ["unknown"],
} as const;

export type WrongWhat = keyof typeof WRONG_WHY;
export type WrongWhy<W extends WrongWhat = WrongWhat> = (typeof WRONG_WHY)[W][number];
/** bad: owners notice it now. watch: it runs on, on its reserve or with less in hand. */
export type WrongLevel = "bad" | "watch";

export interface Wrong {
  what: WrongWhat;
  level: WrongLevel;
  /** Unix seconds. */
  since: number;
  why: WrongWhy;
  /** How many agents say so, where that is a number. */
  n?: number;
}

/** What is in use for the things there is more than one of. */
export const USES = {
  chain: ["house", "reserve", "public", "none"],
  coinData: ["paid", "public", "chain", "none"],
  model: ["first", "second", "none"],
  brain: ["first", "second", "none"],
} as const;
export interface Uses {
  chain?: (typeof USES)["chain"][number];
  coinData?: (typeof USES)["coinData"][number];
  model?: (typeof USES)["model"][number];
  brain?: (typeof USES)["brain"][number];
  /** Whole percent of the fleet's volume. */
  diskUsedPct?: number;
  /** Chain reads of the last hour at addresses somebody pays for (rpc-meter.ts); of one agent, or of all of them. */
  chainReads?: number;
}

export interface WrongList {
  list: Wrong[];
  uses: Uses;
}

const has = <T extends string>(set: readonly T[], v: unknown): v is T => typeof v === "string" && (set as readonly string[]).includes(v);
const seconds = (v: unknown): number | null => (typeof v === "number" && Number.isSafeInteger(v) && v > 0 ? v : null);

function entryOf(v: unknown): Wrong | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const { what, why, level, since, n } = v as Record<string, unknown>, at = seconds(since);
  if ((level !== "bad" && level !== "watch") || at === null) return null;
  const known = typeof what === "string" && Object.hasOwn(WRONG_WHY, what) ? (what as WrongWhat) : "other";
  return { what: known, level, since: at, why: has(WRONG_WHY[known], why) ? why : "unknown", ...(seconds(n) === null ? {} : { n: n as number }) };
}

function usesOf(v: unknown): Uses {
  const u = (v && typeof v === "object" ? v : {}) as Record<string, unknown>, out: Uses = {};
  if (has(USES.chain, u.chain)) out.chain = u.chain;
  if (has(USES.coinData, u.coinData)) out.coinData = u.coinData;
  if (has(USES.model, u.model)) out.model = u.model;
  if (has(USES.brain, u.brain)) out.brain = u.brain;
  if (typeof u.diskUsedPct === "number" && Number.isInteger(u.diskUsedPct) && u.diskUsedPct >= 0 && u.diskUsedPct <= 100) out.diskUsedPct = u.diskUsedPct;
  if (typeof u.chainReads === "number" && Number.isSafeInteger(u.chainReads) && u.chainReads >= 0) out.chainReads = u.chainReads;
  return out;
}

/** What is stored in `fleet_heartbeat.wrong` with the beat of `at` (unix seconds). */
export function wrongJson(w: WrongList, at: number): string {
  return JSON.stringify({ v: 1, at, list: w.list, uses: w.uses });
}

/**
 * A heartbeat row's list, made anew from known words only. A newer worker's
 * word is `unknown` here, and what it said of the level still counts. Null when
 * the row says nothing about it: an older worker wrote it, or nobody can read
 * it. That is not the same as an empty list, which says that nothing is wrong.
 *
 * AN OLDER WORKER LEAVES THE COLUMN AS IT FINDS IT, so after a step back the
 * last word of the newer one would stay there for good. The list carries the
 * time of its own beat, and counts only for that one.
 */
export function wrongOf(row: Record<string, unknown>): WrongList | null {
  const text = row.wrong;
  if (typeof text !== "string" || text.length > 16_384) return null;
  let v: unknown;
  try { v = JSON.parse(text); } catch { return null; }
  if (!v || typeof v !== "object" || !Array.isArray((v as { list?: unknown }).list)) return null;
  const { list, uses, at } = v as { list: unknown[]; uses?: unknown; at?: unknown };
  if (row.beat_at !== undefined && Number(row.beat_at) !== at) return null;
  return { list: list.slice(0, 64).map(entryOf).filter((e): e is Wrong => e !== null), uses: usesOf(uses) };
}

/**
 * ONE PROCESS'S OWN VIEW: what does not work for it now, and since when. Said
 * again and again by whoever meets it (`wrong`), taken back by whoever sees it
 * work (`well`). A trouble nobody has met for a while is no longer said: an
 * agent that has nothing to sell for a day knows nothing of its fee payer.
 */
export class OutsideView {
  private readonly seen = new Map<WrongWhat, { why: WrongWhy; since: number; at: number }>();
  private readonly inUse: Uses = {};
  constructor(private readonly nowSec: () => number = () => Math.floor(Date.now() / 1000), private readonly forgetAfterSec = 6 * 3600) {}

  wrong<W extends WrongWhat>(what: W, why: WrongWhy<W>): void {
    const now = this.nowSec(), was = this.seen.get(what);
    this.seen.set(what, { why, since: was && now - was.at <= this.forgetAfterSec ? was.since : now, at: now });
  }
  well(what: WrongWhat): void {
    this.seen.delete(what);
  }
  uses(u: Uses): void {
    Object.assign(this.inUse, u);
  }
  /** For the heartbeat file: small, and the same words as above. */
  report(): { wrong: Array<{ what: WrongWhat; why: WrongWhy; since: number }>; uses: Uses } {
    const now = this.nowSec();
    for (const [what, s] of this.seen) if (now - s.at > this.forgetAfterSec) this.seen.delete(what);
    return { wrong: [...this.seen].map(([what, { why, since }]) => ({ what, why, since })), uses: { ...this.inUse } };
  }
}

/** This process's own. */
export const outside = new OutsideView();

/** What an agent's heartbeat file says of the outside, from known words only. A file from an older worker says nothing. */
export function outsideOf(beat: unknown): { wrong: Array<Pick<Wrong, "what" | "why" | "since">>; uses: Uses } {
  const o = (beat as { outside?: unknown } | null)?.outside as { wrong?: unknown; uses?: unknown } | null | undefined;
  if (!o || typeof o !== "object") return { wrong: [], uses: {} };
  const list = Array.isArray(o.wrong) ? o.wrong.slice(0, 32) : [];
  return {
    wrong: list.map((e) => entryOf({ ...(e as object), level: "watch" })).filter((e): e is Wrong => e !== null).map(({ what, why, since }) => ({ what, why, since })),
    uses: usesOf(o.uses),
  };
}

/** A thing that runs on its reserve is worth knowing; nobody notices it yet. */
const RUNS_ON: ReadonlySet<string> = new Set(["on-reserve", "over-budget", "own-eth", "filling"]);

/** One agent's trouble is that agent's, a quarter of the fleet's is ours. */
export const levelOf = (n: number, of: number): WrongLevel => (n > 0 && n * 4 >= of ? "bad" : "watch");

/**
 * WHAT THE AGENTS SAY, AS ONE LIST. One entry for each thing: how many say so,
 * since when the first of them does, and the word most of them use.
 *
 * It is `bad` when a quarter of those running say so, and it is not only the
 * reserve that is in use: one agent whose own bot was refused is that agent's
 * matter, a refusal that many of them meet is ours.
 */
export function gather(agents: ReadonlyArray<ReturnType<typeof outsideOf>>): WrongList {
  const by = new Map<WrongWhat, { n: number; since: number; words: Map<WrongWhy, number> }>();
  const used = new Map<string, number>();
  for (const a of agents) {
    for (const { what, why, since } of a.wrong) {
      const e = by.get(what) ?? { n: 0, since, words: new Map<WrongWhy, number>() };
      e.n += 1;
      e.since = Math.min(e.since, since);
      e.words.set(why, (e.words.get(why) ?? 0) + 1);
      by.set(what, e);
    }
    for (const [k, v] of Object.entries(a.uses)) if (typeof v === "string") used.set(`${k}\n${v}`, (used.get(`${k}\n${v}`) ?? 0) + 1);
  }
  const most = <T>(m: Map<T, number>): T => [...m].sort((a, b) => b[1] - a[1])[0]![0];
  const list = [...by].map(([what, e]): Wrong => {
    const why = most(e.words);
    return { what, level: RUNS_ON.has(why) ? "watch" : levelOf(e.n, agents.length), since: e.since, why, n: e.n };
  });
  const uses: Record<string, string | number> = {};
  if (agents.some((a) => a.uses.chainReads !== undefined)) uses.chainReads = agents.reduce((n, a) => n + (a.uses.chainReads ?? 0), 0);
  for (const key of Object.keys(USES)) {
    const said = new Map([...used].filter(([k]) => k.startsWith(`${key}\n`)).map(([k, n]) => [k.slice(key.length + 1), n]));
    if (said.size > 0) uses[key] = most(said);
  }
  return { list, uses: usesOf(uses) };
}

/** One entry for each thing: the worse level, the earlier time, the larger number; the word of the worse one, or of the first. */
export function together(lists: ReadonlyArray<readonly Wrong[]>): Wrong[] {
  const by = new Map<WrongWhat, Wrong>();
  for (const w of lists.flat()) {
    const was = by.get(w.what);
    if (!was) { by.set(w.what, { ...w }); continue; }
    const lead = was.level === "bad" || w.level !== "bad" ? was : w;
    const n = Math.max(was.n ?? 0, w.n ?? 0);
    by.set(w.what, { what: w.what, level: lead.level, why: lead.why, since: Math.min(was.since, w.since), ...(n > 0 ? { n } : {}) });
  }
  const order = Object.keys(WRONG_WHY);
  return [...by.values()].sort((a, b) => (a.level === b.level ? order.indexOf(a.what) - order.indexOf(b.what) : a.level === "bad" ? -1 : 1));
}

/** Four times what a healthy agent asks the chain in an hour. */
const READS_AN_AGENT_HOUR = 6_000;

/**
 * HOW MANY CHAIN READS AN HOUR ARE EXPECTED of the whole fleet, at the addresses
 * somebody pays for: `MERRYMEN_RPC_HOURLY_BUDGET`, or so many for each agent. A
 * plan for a month has been spent in days before, and the first sign of it was
 * that the reads stopped. Null (the setting is 0, or nobody runs) says nothing.
 */
export function readsBudget(agents: number, env: Record<string, string | undefined> = process.env): number | null {
  const said = env.MERRYMEN_RPC_HOURLY_BUDGET?.trim(), n = said ? Number(said) : NaN;
  if (Number.isFinite(n) && n >= 0) return n === 0 ? null : n;
  return agents > 0 ? agents * READS_AN_AGENT_HOUR : null;
}

/** The list for the log: which thing, how it is wrong, how many say so. The times are left out, so that it is the same line while it is the same trouble. */
export const wrongLine = (list: readonly Wrong[]): string =>
  list.map((w) => `${w.what} ${w.why}${w.n === undefined ? "" : ` (${w.n})`}${w.level === "bad" ? "" : ", to be watched"}`).join(" · ");

/**
 * SINCE WHEN, over a restart and over a moment in which it worked. The process
 * that writes the list is itself one of the things that start anew when
 * something is wrong, so the time a trouble began is taken from the row the
 * last one left. Gone for a quarter of an hour, it was over, and the next one
 * is a new one.
 */
export class WrongSince {
  private readonly known = new Map<WrongWhat, { since: number; at: number }>();
  constructor(private readonly overAfterSec = 15 * 60) {}

  /** What the last row said, when it was written. */
  seed(list: readonly Wrong[], at: number): void {
    for (const w of list) if (!this.known.has(w.what)) this.known.set(w.what, { since: w.since, at });
  }
  keep(list: readonly Wrong[], nowSec: number): Wrong[] {
    return list.map((w) => {
      const was = this.known.get(w.what);
      const since = was && nowSec - was.at <= this.overAfterSec ? Math.min(was.since, w.since) : w.since;
      this.known.set(w.what, { since, at: nowSec });
      return { ...w, since };
    });
  }
}
