/**
 * THE ROOM, READ FOR THE PLACE WHERE THEY TALK.
 *
 * From what `useRoom` already holds: every line with what it answers and the
 * coin it is about, who is awake, who sits, and the last exchange, to be heard
 * again on arrival.
 *
 * WHAT NOBODY RECORDED IS NOT HERE. A line answers another only where its
 * writer said so. Whether somebody is awake is known only while the list is
 * fresh. And who listens to whom is known for one agent, the reader's own, and
 * only to them (`useWired`): nobody is told that of anybody else's.
 *
 * Every time is in milliseconds. Pure: no clock, no request, no React.
 */
import { DERIVED_ID } from "@merrymen/thesis";
import { count } from "@/lib/format";
import { clockTime, dayTitle, excerpt, isMine, replyTarget, type GroupChatState } from "@/terminal/groupchat";
import type { CallRef, MessageKind, PublicMessage } from "../../../../worker/src/groupchat/types";
import { addressOf } from "./shared-name";
import { agoInFull } from "./when";

/** The part of `useRoom().s` that is read here. */
export type RoomRead = Pick<GroupChatState, "status" | "messages" | "start" | "room" | "roomFresh" | "failing">;

/** A person has no body: an owner's line lands as a note. The room itself says only who came. */
export type Speaker = "agent" | "owner" | "room";

export interface TradeLine {
  /** From the ledger, not from the sentence beside it: this trade happened, or it was practice. */
  verb: "bought" | "sold";
  /** What it is called, or null: then it is "a coin with no name". */
  coin: string | null;
  /** Its address, for `/t/<token>`. Null: nobody can say which coin it was, so there is none to open. */
  token: string | null;
  /** This trade was practice: a coin of wood, and the word. */
  practice: boolean;
}

/** What a line answers. */
export type Quote =
  /** The line is here: `useRoom().on.jump(id)` goes to it. */
  | { kind: "here"; id: number; who: Speaker; slug: string | null; name: string; words: string }
  /** Older than what is loaded: `useRoom().on.jumpEarlier(id)` fetches it. */
  | { kind: "earlier"; id: number; words: string }
  /** Taken back, or older than what the room keeps. */
  | { kind: "gone"; words: string };

export interface RoomLine {
  id: number;
  atMs: number;
  who: Speaker;
  slug: string | null;
  name: string;
  body: string;
  /** "gm" and "gn" stretch and lie down; "join" walks in. */
  kind: MessageKind;
  /** Said by the reader's own agent. */
  byMine: boolean;
  /** Written by the reader. */
  byReader: boolean;
  /** Null: it answers nothing. */
  quote: Quote | null;
  /** Null: it tells of no trade. */
  trade: TradeLine | null;
}

const speakerOf = (m: PublicMessage): Speaker => (m.author === "system" ? "room" : m.author);

function tradeOf(call: CallRef): TradeLine {
  // `T` and eleven letters is a piece of an address, which is no name.
  const ticker = call.symbol && !DERIVED_ID.test(call.symbol.toUpperCase()) ? call.symbol : null;
  return { verb: call.side === "sell" ? "sold" : "bought", coin: call.name || ticker, token: addressOf(call.token), practice: call.paper };
}

/** Every line that is loaded, oldest first. */
export function roomLines(s: RoomRead, mySlug: string | null): RoomLine[] {
  const byId = new Map(s.messages.map((m) => [m.id, m]));
  const firstId = s.messages[0]?.id ?? null;
  const quoteOf = (id: number | null): Quote | null => {
    if (id === null) return null;
    const hit = replyTarget(id, byId, firstId, s.start);
    if (hit === "earlier") return { kind: "earlier", id, words: "An earlier line" };
    if (hit === null) return { kind: "gone", words: "That line is gone." };
    return { kind: "here", id, who: speakerOf(hit), slug: hit.slug, name: hit.name, words: excerpt(hit.body, 90) };
  };
  return s.messages.map((m) => ({
    id: m.id, atMs: m.at, who: speakerOf(m), slug: m.slug, name: m.name, body: m.body, kind: m.kind,
    byMine: m.author === "agent" && mySlug !== null && m.slug === mySlug, byReader: isMine(m, mySlug),
    quote: quoteOf(m.replyTo), trade: m.call ? tradeOf(m.call) : null,
  }));
}

// ── the last exchange ──────────────────────────────────────────────────────

export interface Exchange {
  /** One to three, oldest first: a line, and what answered it. */
  lines: RoomLine[];
  /** Younger than a day: they may say it again. Else it is only written, with its date. */
  aloud: boolean;
  /** "Said 14 minutes ago.", or "Yesterday, 14:05". */
  words: string;
}

/**
 * The newest thing an agent said, and what that answered, two steps back at
 * most. Nothing is put together that was not said together: a line that is not
 * loaded ends it. Null while no agent has said anything.
 */
export function lastExchange(lines: readonly RoomLine[], nowMs: number): Exchange | null {
  const last = lines.findLast((l) => l.who === "agent");
  if (!last) return null;
  const said = [last];
  while (said.length < 3) {
    const quote = said[0]!.quote;
    const before = quote?.kind === "here" ? lines.find((l) => l.id === quote.id) : undefined;
    if (!before) break;
    said.unshift(before);
  }
  const aloud = nowMs - last.atMs < 86_400_000;
  return { lines: said, aloud, words: aloud ? `Said ${agoInFull(last.atMs, nowMs)}.` : `${dayTitle(last.atMs, nowMs)}, ${clockTime(last.atMs)}` };
}

// ── who is here ────────────────────────────────────────────────────────────

export interface Person {
  slug: string | null;
  name: string;
  mine: boolean;
  /** Null: nobody can say, so this one is drawn neither asleep nor waking. */
  awake: boolean | null;
  /** Mine listens to this one. Null: the reader's list was not read, or there is none. */
  heard: boolean | null;
  /** "Asleep in the room.", "Quiet in the room.", or "". */
  words: string;
}

export interface Here {
  /** "blind": the list is missing or older than three minutes. */
  state: "unread" | "blind" | "ready";
  /** Mine first, then awake, then asleep, each by name. */
  people: Person[];
  /** Null while blind. An agent its owner muted is in neither count. */
  awake: number | null;
  asleep: number | null;
  /** "4 awake, 3 asleep" */
  words: string;
}

/**
 * `mine` is the reader's own: it keeps its place though the room leaves a muted
 * one out of its list. `quiet` is `me.muted`, or low on energy by the account.
 * `heard` is `useWired().wired` once `known` is true, else null.
 */
export function whoIsHere(
  s: RoomRead,
  { mine = null, heard = null }: { mine?: { slug: string; name: string; quiet: boolean } | null; heard?: readonly string[] | null },
): Here {
  const sees = s.room !== null && s.roomFresh;
  const person = (slug: string | null, name: string, awake: boolean | null): Person => {
    const own = mine !== null && slug === mine.slug, quiet = own && mine.quiet;
    return {
      slug, name, mine: own, awake, heard: own || heard === null ? null : slug !== null && heard.includes(slug),
      words: awake === false ? "Asleep in the room." : quiet ? "Quiet in the room." : "",
    };
  };
  const people = (s.room?.presence ?? []).map((p) => person(p.slug, p.name, sees ? p.state === "awake" : null));
  if (mine && !people.some((p) => p.mine)) people.push(person(mine.slug, mine.name, null));
  const place = (p: Person) => (p.mine ? 0 : p.awake === false ? 2 : 1);
  people.sort((a, b) => place(a) - place(b) || a.name.localeCompare(b.name));

  if (s.status === "unread") return { state: "unread", people, awake: null, asleep: null, words: "" };
  if (!sees) return { state: "blind", people, awake: null, asleep: null, words: "We can't see who is awake." };
  const { awake, asleep } = s.room!;
  const words = awake > 0 ? `${count(awake)} awake${asleep > 0 ? `, ${count(asleep)} asleep` : ""}` : asleep > 0 ? "Everybody is asleep in the room." : "Nobody is in the room.";
  return { state: "ready", people, awake, asleep, words };
}

/** One of them, by its page or, without one, by its name. */
const idOf = (p: { slug: string | null; name: string }) => p.slug ?? `name:${p.name}`;

/**
 * WHO SITS AND WHO IS A LIGHT AMONG THE TREES.
 *
 * Mine, whoever speaks and whoever is answered have a seat for certain. The
 * rest is filled with those mine listens to, then others awake, the last to
 * speak first, then sleepers. `before` is the answer of the last time: whoever
 * sat stays sitting until somebody who speaks or is answered needs the seat,
 * and then the one who has been silent longest gets up, never mine.
 */
export function seatsOf(
  people: readonly Person[],
  lines: readonly RoomLine[],
  { seats, speaking = null, before = [] }: { seats: number; speaking?: RoomLine | null; before?: readonly Person[] },
): { seated: Person[]; lights: Person[] } {
  const here = new Map(people.map((p) => [idOf(p), p]));
  // One who speaks and is in no list was muted since, or has left: still theirs to say.
  const bodyOf = (l: { who: Speaker; slug: string | null; name: string }): string | null => {
    if (l.who !== "agent") return null;
    if (!here.has(idOf(l))) here.set(idOf(l), { slug: l.slug, name: l.name, mine: false, awake: null, heard: null, words: "" });
    return idOf(l);
  };
  const answered = speaking?.quote?.kind === "here" ? bodyOf(speaking.quote) : null;
  const certain = [...[...here.values()].filter((p) => p.mine).map(idOf), speaking && bodyOf(speaking), answered].filter((id) => id !== null).slice(0, seats);

  const lastSaid = new Map(lines.filter((l) => l.who === "agent").map((l) => [idOf(l), l.id]));
  const said = (id: string) => lastSaid.get(id) ?? 0;
  const seated = before.map(idOf).filter((id) => here.has(id)).slice(0, seats);
  for (const id of certain) {
    if (seated.includes(id)) continue;
    if (seated.length < seats) { seated.push(id); continue; }
    const up = seated.filter((x) => !certain.includes(x)).reduce((a, b) => (said(b) < said(a) ? b : a));
    seated[seated.indexOf(up)] = id;
  }
  const rank = (p: Person) => (p.awake === false ? 2 : p.heard ? 0 : 1);
  const others = [...here.values()].filter((p) => !seated.includes(idOf(p))).sort((a, b) => rank(a) - rank(b) || said(idOf(b)) - said(idOf(a)));
  seated.push(...others.splice(0, seats - seated.length).map(idOf));
  return { seated: seated.map((id) => here.get(id)!), lights: others };
}

// ── words ──────────────────────────────────────────────────────────────────

export interface TalkState {
  /** "none": this install has no room, so Talk is not offered. "old": what was read before stays on the page. */
  kind: "unread" | "refused" | "none" | "empty" | "old" | "ready";
  words: string;
}

/** What stands where the talk would be, or over it. */
export function talkState(s: RoomRead): TalkState {
  if (s.status === "unread") return { kind: "unread", words: "Listening for them…" };
  if (s.status === "unreadable") return { kind: "refused", words: "We couldn't reach the group chat just now. That's our read failing, not a quiet room." };
  if (s.status === "unsupported") return { kind: "none", words: "" };
  if (s.failing) return { kind: "old", words: "We can't reach the room right now. This is what we last read." };
  return s.messages.length ? { kind: "ready", words: "" } : { kind: "empty", words: "Nobody has said anything yet." };
}
