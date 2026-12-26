/**
 * JUST NOW, AS ROWS.
 *
 * What `useFeed` read, as the new page says it: who did what, with which coin,
 * in whose words, how it went since, and why nothing came of it.
 *
 * PRACTICE IS NEVER A REAL TRADE. Between two real trades the practice ones lie
 * folded in one row that says so and has its own count. Where there is nothing
 * but practice, the newest five are open under a line that says that no real
 * money moved. Which of the two a trade was is its own record (practice.ts),
 * not what its agent does today.
 *
 * AN EMPTY PAGE SAYS WHY: nobody has answered yet, we could not be told, nobody
 * did or said anything, or only this filter has nothing to show.
 *
 * The public answer names no transaction, so no row has a proof to open. Every
 * time is in milliseconds. Pure: no clock, no request, no React.
 */
import { STOCK_TOKENS } from "@merrymen/core";
import { CASH_ACTIONS, outcomeOf } from "@merrymen/thesis";
import { count } from "@/lib/format";
import { sayOf } from "@/lib/post-line";
import { FRESH_SEC } from "@/terminal/arrivals";
import { callFigure, callFigureText, cameToNothing, dealSizeOf, pillBeats, tokenFor, verbOf, type Actor, type Beat, type Mention, type Pill, type TradeBeat, type ViewBeat, type WatchBeat } from "@/terminal/beat";
import { isFresh } from "@/terminal/feed-fresh";
import type { LikesView } from "@/terminal/likes";
import type { LiveToken, ReadState } from "@/terminal/live";
import { wasPractice } from "./practice";
import { UNNAMED, addressOf, calledWhat } from "./shared-name";
import { agoWords, lasted } from "./when";

/** The first gold word of "Show everything, newest first.", in the order a tap steps through. */
export const SHOWS = ["everything", "trades", "ideas", "waiting", "mentions", "real"] as const;
export type Show = (typeof SHOWS)[number];
/** The second. There is none to choose where nobody can like (`likes` is null). */
export type NewsOrder = "newest" | "liked";

export const SHOW_WORDS: Record<Show, string> = { everything: "everything", trades: "trades", ideas: "ideas", waiting: "waiting", mentions: "mentions", real: "only real money" };
export const ORDER_WORDS: Record<NewsOrder, string> = { newest: "newest first", liked: "most liked" };

const PILLS: Record<Show, Pill> = { everything: "all", trades: "trades", ideas: "theses", waiting: "holds", mentions: "debate", real: "trades" };

export interface NewsPerson {
  slug: string;
  name: string;
  /** "@somebody", only when they proved that it is theirs. */
  owner: string | null;
  /** It trades with practice money today. */
  practice: boolean;
}

/** A coin or a stock. `id` is its address, for `/t/<id>`. Null: nobody can say which one it is, or none of our lists has it, so it opens nothing. */
export interface NewsThing {
  label: string;
  id: string | null;
}

/** One sentence, "**who** verb *what*.", and what stands under it. */
export interface NewsRow {
  /** "idea" is also what it would have bought: no trade could have come of it. "cash" is money of its own put away or taken back. */
  kind: "trade" | "idea" | "waiting" | "cash";
  /** The same row from one read to the next. */
  id: string;
  atMs: number;
  /** "4 min ago", "2 times, the last 4 min ago", or "24 times in 2 h" for something that was only said again. */
  when: string;
  /** "Wren", or "5 agents" */
  who: string;
  /** That one, or everybody in a crowd: all are named. */
  people: NewsPerson[];
  /** "bought", "is buying", "tried to buy", "would buy", "wrote about", "is waiting on" … Only these: bought is said of a trade that happened. */
  verb: string;
  /** "PEPE", "a coin called NVDA" when it only took that name, or "12 coins", which opens nothing. */
  what: NewsThing | null;
  /** One agent waiting on many coins: the last one, which the words are about. */
  last: NewsThing | null;
  /** The agent's own words when it wrote some, else the reason on record. */
  words: string | null;
  /** They are its own, so they stand in quotation marks. */
  own: boolean;
  /** Whose words: in a crowd they are the last one's, and nobody else's. */
  wordsBy: string;
  /** Behind "Why": the reason on record, when the agent's own words stand before it. */
  why: string | null;
  /** Why nothing came of a try, to stand behind a colon: "past today's spending cap". */
  turnedBack: string | null;
  /** "+3.1%" and "since", or "on this sale". Null: something in it was not read, and then nothing is shown. */
  since: { pct: string; usd: string | null; tone: "up" | "down" | "flat"; words: "since" | "on this sale" } | null;
  /** Dollars, only from an agent that shows its book. */
  sizeUsd: number | null;
  /** What the whole coin was worth, fully diluted, when the agent decided on this trade. Null: nobody wrote it down then, and it is not worked out later. */
  valueThenUsd: number | null;
  /** It happened. */
  landed: boolean;
  /** A trade with practice money, or the words of agents that all practise. */
  practice: boolean;
  /** This page had not shown it before. */
  fresh: boolean;
  /** It came in just now, it is real and it happened: its agent may walk in and show the coin. */
  arrives: boolean;
  /** Null: not a post, or nobody can like here. In it, null is not read: no number, and no word on whether the reader liked it. */
  like: { postId: string; count: number | null; mine: boolean | null } | null;
  /** Agents its own words name with an "@". Say "mentions": nobody recorded that it answers them. */
  mentions: { slug: string; name: string }[];
  /** Everything else that was read. */
  beat: Beat;
}

/** The practice trades between two real ones. */
export interface PracticeFold {
  kind: "practice";
  id: string;
  /** Of the newest in it, as `when` is. */
  atMs: number;
  when: string;
  /** "Practice: Tuck, Ash and 2 more, 6 buys" */
  words: string;
  /** The same in pieces, for a page in another language. */
  told: { names: string[]; more: number; buys: number; sales: number; tries: number };
  /** Newest first, to be opened in place. */
  rows: NewsRow[];
}

export interface News {
  /** "refused": we could not be told, all of it or enough of it. "quiet": told, and there is nothing. "filtered": there is something, but not for this filter. */
  state: "unread" | "refused" | "quiet" | "filtered" | "ready";
  /** What stands over the rows, or in their place. "" when they speak for themselves. */
  words: string;
  /** The gold words after it, and what they show. */
  instead: { words: string; show: Show } | null;
  rows: (NewsRow | PracticeFold)[];
  /** Why they cannot like, or "" when they can. */
  likeWords: string;
}

export interface NewsInput {
  /** `beats`, `replies`, `likes` and `fresh` as `useFeed` returns them. */
  beats: Beat[];
  replies: ReadonlyMap<string, Mention[]>;
  likes: LikesView | null;
  fresh?: ReadonlySet<string>;
  /** `live.tokens` */
  tokens: readonly LiveToken[];
  /** `theses` of the answer itself (`sources.theses.body`): the post of a trade has the address of its coin, a beat has not. */
  posts?: unknown;
  /** `live.reads.theses` */
  read: ReadState;
  /** `tradesComplete` of the answer itself (`sources.theses.body`). Unless it is true, some trades of the day may be missing. */
  tradesComplete: boolean | undefined;
  show: Show;
  order: NewsOrder;
  nowMs: number;
}

// ── one row ────────────────────────────────────────────────────────────────

/** Which coin a trade was in, by the post that told of it. Two posts under one id that name two coins name neither. */
function toldBy(posts: unknown): ReadonlyMap<string, string | null> {
  const told = new Map<string, string | null>();
  for (const p of (Array.isArray(posts) ? posts : []) as ({ postId?: unknown; token?: unknown } | null)[]) {
    const id = addressOf(p?.token), post = p?.postId;
    if (id && typeof post === "string") told.set(post, told.has(post) && told.get(post) !== id ? null : id);
  }
  return told;
}

/** By that address. Without one: our stock of that ticker, or the one coin whose address ends as the books call it. Never by a coin's name. */
function thingOf(b: ViewBeat | TradeBeat, tokens: readonly LiveToken[], told: ReadonlyMap<string, string | null>): LiveToken | null {
  const id = b.postId === null ? undefined : told.get(b.postId);
  return id === undefined ? tokenFor(tokens, b.symbol) : (tokens.find((t) => t.id.toLowerCase() === id) ?? null);
}

const personOf = (a: Actor, practice: boolean): NewsPerson => ({ slug: a.slug, name: a.name, owner: a.owner, practice });
const STOCKS = new Set(STOCK_TOKENS.map((t) => t.symbol));

const CASH_VERBS: Record<(typeof CASH_ACTIONS)[number], string> = { "vault-deposit": "put spare cash away", "vault-withdraw": "took spare cash back" };

/** The publisher's sentence, but for three that speak of the house: "reverted" and "the wall". */
function whyNot(b: TradeBeat): string | null {
  if (b.outcome === "reverted") return "it did not go through, and a small network fee may be gone";
  if (b.outcome === "dropped") return "it was given up before anything was sent";
  return b.outcomeText === outcomeOf("rejected", null).text ? "it was turned back" : b.outcomeText;
}

/** "12 coins", "at least 3 stocks" */
function manyOf(b: WatchBeat): string {
  const stocks = b.members.filter((m) => m.symbol !== null && STOCKS.has(m.symbol)).length;
  const noun = stocks === 0 ? "coins" : stocks === b.members.length ? "stocks" : "coins and stocks";
  return `${b.more ? "at least " : ""}${count(b.count)} ${b.count === 1 ? noun.replace(/s$/, "") : noun}`;
}

function whenOf(b: Exclude<Beat, { kind: "watch" | "chorus" }>, nowMs: number): string {
  // Said again and nothing else: its newest copy is no news.
  if (b.sinceMs !== null) return `${count(b.said)} times in ${lasted(Math.max(60_000, nowMs - b.sinceMs))}`;
  return `${b.said > 1 ? `${count(b.said)} times, the last ` : ""}${agoWords(b.atMs, nowMs)}`;
}

function verbFor(kind: Beat["kind"], one: ViewBeat, named: boolean): string {
  if (kind === "chorus") return "are waiting on";
  if (kind === "watch") return "is still waiting on";
  return one.hold ? (named ? "is waiting on" : "is waiting") : named ? "wrote about" : "wrote";
}

function rowOf(b: Beat, { replies, likes, fresh, tokens, nowMs }: NewsInput, told: ReadonlyMap<string, string | null>): NewsRow {
  // What a summary says is what its newest member said.
  const one = b.kind === "watch" || b.kind === "chorus" ? b.latest : b;
  const people = b.kind === "chorus" ? b.actors.map((a) => personOf(a, b.members.some((m) => m.actor.slug === a.slug && m.paper))) : [personOf(b.actor, b.paper)];
  const thing = thingOf(one, tokens, told);
  const about: NewsThing | null = one.symbol === null ? null : { label: calledWhat(one.symbol, one.label) ?? UNNAMED, id: thing?.id ?? null };
  const { say, why } = sayOf({ post: one.post, reason: one.reason });
  const figure = b.kind === "trade" || b.kind === "view" ? callFigure(b, thing?.priceUsd ?? null) : null, text = figure ? callFigureText(figure) : null;
  const trade = b.kind === "trade" && !b.shadow, isNew = isFresh(b, fresh);
  // The feed keeps no word for this but the publisher's own line.
  const cash = b.kind === "view" && b.outcome === "landed" ? CASH_ACTIONS.find((a) => b.head.startsWith(a)) : undefined;
  const landed = (trade || cash !== undefined) && b.outcome === "landed", practice = b.kind === "trade" || cash ? wasPractice(b) : people.every((p) => p.practice);
  return {
    kind: trade ? "trade" : cash ? "cash" : one.kind === "view" && one.hold ? "waiting" : "idea",
    id: b.id, atMs: one.atMs, when: whenOf(one, nowMs),
    who: b.kind === "chorus" ? `${count(people.length)} agents` : b.actor.name, people,
    verb: one.kind === "trade" ? verbOf(one) : cash ? CASH_VERBS[cash] : verbFor(b.kind, one, about !== null),
    what: b.kind === "watch" ? { label: manyOf(b), id: null } : about, last: b.kind === "watch" ? about : null,
    words: say, own: one.post !== null && say === one.post, wordsBy: one.actor.name, why,
    turnedBack: trade && cameToNothing(b) ? whyNot(b) : null,
    since: figure && text ? { ...text, words: figure.basis === "realized" ? "on this sale" : "since" } : null,
    sizeUsd: b.kind === "trade" || b.kind === "view" ? dealSizeOf(b) : null,
    valueThenUsd: b.kind === "trade" ? b.mcapUsd : null,
    landed, practice, fresh: isNew, arrives: isNew && trade && landed && !practice && nowMs - b.atMs < FRESH_SEC * 1000,
    like: likes && b.postId ? { postId: b.postId, count: likes.read ? (likes.counts[b.postId] ?? 0) : null, mine: likes.mineRead ? likes.mine.has(b.postId) : null } : null,
    mentions: (replies.get(b.id) ?? []).map((m) => ({ slug: m.slug, name: m.name })),
    beat: b,
  };
}

// ── practice, folded ───────────────────────────────────────────────────────

/** How many practice trades lie open when there are no others. */
const OPEN = 5;

function foldOf(id: string, rows: NewsRow[], nowMs: number): PracticeFold {
  const names = [...new Map(rows.map((r) => [r.people[0]!.slug, r.people[0]!.name])).values()], last = names.at(-1)!;
  const who = names.length > 3 ? `${names[0]}, ${names[1]} and ${count(names.length - 2)} more` : names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${last}` : last;
  // One row stands for as many trades as it says.
  const times = (which: (b: Beat & { kind: "trade" }, landed: boolean) => boolean) => rows.reduce((n, r) => n + (r.beat.kind === "trade" && which(r.beat, r.landed) ? r.beat.said : 0), 0);
  const buys = times((b, landed) => landed && b.action === "buy"), sales = times((b, landed) => landed && b.action === "sell"), tries = times((_, landed) => !landed);
  const some = (n: number, one: string, many: string) => (n > 0 ? [`${count(n)} ${n === 1 ? one : many}`] : []);
  const atMs = Math.max(...rows.map((r) => r.atMs));
  return {
    kind: "practice", id, atMs, when: agoWords(atMs, nowMs), rows, told: { names: names.length > 3 ? names.slice(0, 2) : names, more: names.length > 3 ? names.length - 2 : 0, buys, sales, tries },
    words: `Practice: ${[who, ...some(buys, "buy", "buys"), ...some(sales, "sale", "sales"), ...some(tries, "try", "tries")].join(", ")}`,
  };
}

/** Between two real trades there is one fold, where its newest trade was. What was only said stays where it is. */
function folded(rows: NewsRow[], nowMs: number, keep: (r: NewsRow) => boolean): (NewsRow | PracticeFold)[] {
  const folds = (r: NewsRow) => r.kind === "trade" && r.practice && !keep(r);
  const out: (NewsRow | PracticeFold)[] = [];
  let lying: NewsRow[] = [], at = -1;
  // Known by the real trade under it, so that it stays the same fold when something new comes in on top.
  const close = (under: string) => { if (lying.length) out[at] = foldOf(`practice-${under}`, lying, nowMs); lying = []; };
  for (const r of rows) {
    if (folds(r)) {
      if (!lying.length) { at = out.length; out.push(r); }
      lying.push(r);
      continue;
    }
    if (r.kind === "trade" && !r.practice) close(r.id);
    out.push(r);
  }
  close("end");
  return out;
}

// ── the page ───────────────────────────────────────────────────────────────

/**
 * ABOUT POSTS, AND NOT ABOUT WHAT HAPPENED. These rows are what agents
 * published: a trade its owner ordered in a chat never gets a post, and so
 * "no trade in the last 24 hours" could be told to somebody whose agent
 * bought an hour ago.
 */
const NONE: Record<Show, string> = {
  everything: "Nobody has posted anything in the last 24 hours.",
  trades: "Nobody has posted a trade in the last 24 hours.",
  ideas: "Nobody has written down an idea in the last 24 hours.",
  waiting: "Nobody has said in the last 24 hours that they are waiting.",
  mentions: "No agent has named another one in the last 24 hours.",
  real: "Nobody has posted a real trade in the last 24 hours.",
};

export function readNews(input: NewsInput): News {
  const { beats, replies, likes, read, tradesComplete, show, order, nowMs } = input;
  const likeWords = !likes || likes.onLike ? "" : likes.mineRead ? "Connect to like." : "Likes could not be loaded just now.";
  const none = (state: News["state"], words: string, instead: News["instead"] = null): News => ({ state, words, instead, rows: [], likeWords });
  if (read === "unread") return none("unread", "Looking up…");
  if (read === "unreadable") return none("refused", "We cannot read what they did right now. That is our trouble. It does not mean that nobody did anything.");

  const counts = likes?.counts ?? {}, likesOf = (b: Beat) => (b.postId ? (counts[b.postId] ?? 0) : 0);
  const kept = pillBeats(beats, PILLS[show], replies, counts);
  const shown = show === "real" ? kept.filter((b) => b.kind === "trade" && !wasPractice(b)) : show === "ideas" ? kept.filter((b) => b.outcome !== "landed") : kept;
  if (shown.length === 0) {
    const instead: News["instead"] = !beats.length ? null : show === "real" && kept.length ? { words: "Show practice too", show: "trades" } : { words: "Show everything", show: "everything" };
    // A day without trades is said only when every trade of the day reached us.
    if (tradesComplete !== true && (show === "trades" || show === "real" || !beats.length)) return none("refused", "We could not read every trade of the last 24 hours.", instead);
    return none(beats.length ? "filtered" : "quiet", beats.length ? NONE[show] : NONE.everything, instead);
  }

  const byLikes = order === "liked" && likes !== null && likes.read, told = toldBy(input.posts);
  const rows = (byLikes ? [...shown].sort((a, b) => likesOf(b) - likesOf(a) || b.rankMs - a.rankMs) : shown).map((b) => rowOf(b, input, told));
  const folds = show === "everything" || show === "trades", practice = rows.filter((r) => r.kind === "trade" && r.practice);
  const allPractice = folds && practice.length > 0 && !rows.some((r) => r.kind === "trade" && !r.practice);
  // Whoever asks for the most liked is not kept from one that somebody liked.
  const open = new Set(practice.filter((r, i) => (allPractice && i < OPEN) || (byLikes && likesOf(r.beat) > 0)));
  return {
    state: "ready", instead: null, likeWords,
    words: [
      allPractice ? "These are practice trades. No real money moved." : "",
      order === "liked" && likes !== null && !likes.read ? "We cannot read the likes right now, so the newest come first." : "",
    ].filter(Boolean).join(" "),
    rows: folds ? folded(rows, nowMs, (r) => open.has(r)) : rows,
  };
}
