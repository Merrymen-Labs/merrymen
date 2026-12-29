/**
 * THE COINS IT WOULD LIKE, told apart by what their owner can do about them now. Pure.
 *
 * A yes puts a coin on the owner's list, and only a signature lets the agent trade it. In between it waits, and it still
 * waits on another day and on another device: then it is on the list and in the basket already, and nobody is asked twice.
 */
import type { Proposal } from "@/app/api/proposals/route";
import { knownAs, sharedWith, type KnownName } from "../../../logic/shared-name";
import { setting, type Settings } from "./may-sell";

/** `asked`: a yes is possible. `waits`: said, and not signed. `aside`: not now. `shared`: something else has that name, so nobody is asked at all. */
export interface Wish { id: string; p: Proposal; is: "asked" | "waits" | "aside" | "shared" }

export function wishesOf(list: readonly Proposal[], o: { names: readonly KnownName[]; added: ReadonlySet<string>; settings: Settings; aside: ReadonlySet<string>; /** The one this address is about is never left folded. */ open: string | null }): Wish[] {
  // Two of them can have one name as well, and then neither is safe to say.
  const names = [...o.names, ...list.flatMap((p) => knownAs(p.token, "coin", [p.symbol]))], basket = setting(o.settings, "basketSymbols"), inBasket = (s: string) => Array.isArray(basket) && basket.includes(s);
  return list.map((p) => {
    const id = p.token.toLowerCase(), shared = sharedWith(names, id, [p.symbol], "buy") !== null;
    return { id, p, is: shared ? "shared" : o.added.has(p.token) || (p.watched && inBasket(p.symbol)) ? "waits" : o.aside.has(id) && id !== o.open?.toLowerCase() ? "aside" : "asked" };
  });
}

/** As they stand on the page: what waits for an answer, then what was put aside. One that is `looked` at again opens where its short line stood, so that nothing goes away from under a finger. */
export function inLine(all: readonly Wish[], looked: readonly string[]): Wish[] {
  const place = (w: Wish) => (w.is === "aside" ? looked.length + 1 : looked.indexOf(w.id) + 1); return all.filter((w) => w.is !== "waits").sort((a, b) => place(a) - place(b));
}
/** Which one the keyboard goes on to when this one's words are gone: the next to answer, else the one before it, else its own short line. */
export function onFrom(line: readonly Wish[], w: Wish): string { const open = line.filter((x) => x.is !== "aside"), i = open.findIndex((x) => x.id === w.id); return (open[i + 1] ?? open[i - 1] ?? w).id; }

/** The settings take no longer list than this to buy from (app/api/settings). */
export const LIST_HOLDS = 10;
/** How many more names fit on it. Null: it was not read, and then nobody is turned away. */
export function roomIn(s: Settings): number | null { const list = setting(s, "basketSymbols"); return Array.isArray(list) ? Math.max(0, LIST_HOLDS - list.length) : null; }

/** One yes for several: those that may be asked for and were not put off, and only while all of them fit. Never one that shares its name, never one that was answered with "not now". */
export function allAtOnce(all: readonly Wish[], room: number | null): readonly Wish[] { const some = all.filter((w) => w.is === "asked"); return some.length > 1 && (room === null || some.length <= room) ? some : []; }

/** Why the settings did not take it. A full list has a way out, everything else is said in their own words, without the name of the field in front. */
export function turnedDown(error: string): "full" | { said: string } {
  if (/basketSymbols: at most \d+/.test(error)) return "full"; const said = error.replace(/\b[a-z]+(?:[A-Z][a-z]+)+: /g, "").trim(); return { said: said.charAt(0).toUpperCase() + said.slice(1) };
}

/** The owner wants stocks only: then no signature makes the agent buy any of these. */
export const stocksOnly = (s: Settings): boolean => setting(s, "assetMode") === "stocks";

// ── kept on this device ───────────────────────────────────────────────────

/** What was put off, and what was said yes to and not signed for yet. Each login has its own. */
export interface Kept { aside: Record<string, number>; yes: Record<string, { symbol: string; atMs: number }> }
export const NOTHING_KEPT: Kept = { aside: {}, yes: {} };
const KEY = "merrymen.wishes.v1", MOST = 40, FOR_MS = 30 * 86_400_000, ADDRESS = /^0x[0-9a-f]{40}$/;
type Store = Pick<Storage, "getItem" | "setItem">;

/** Only what we wrote ourselves counts, and nothing older than a month. */
function clean(x: unknown, nowMs: number): Kept {
  const { aside, yes } = (x && typeof x === "object" ? x : {}) as { aside?: unknown; yes?: unknown }, rows = (o: unknown) => (o && typeof o === "object" ? Object.entries(o as Record<string, unknown>).filter(([k]) => ADDRESS.test(k)) : []), fresh = (at: unknown): at is number => typeof at === "number" && nowMs - at < FOR_MS;
  return {
    aside: Object.fromEntries(rows(aside).filter((r): r is [string, number] => fresh(r[1])).slice(-MOST)),
    yes: Object.fromEntries(rows(yes).filter((r): r is [string, { symbol: string; atMs: number }] => { const v = r[1] as { symbol?: unknown; atMs?: unknown } | null; return typeof v?.symbol === "string" && fresh(v.atMs); }).slice(-MOST)),
  };
}
const whole = (store: Store): Record<string, unknown> => { try { const x: unknown = JSON.parse(store.getItem(KEY) ?? "{}"); return x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : {}; } catch { return {}; } };
export const readKept = (store: Store | null, owner: string, nowMs: number): Kept => (store ? clean(whole(store)[owner.toLowerCase()], nowMs) : NOTHING_KEPT);
/** Read again before it is written: another tab may have put something off meanwhile. */
export function changeKept(store: Store | null, owner: string, nowMs: number, change: (k: Kept) => Kept): Kept {
  const next = clean(change(readKept(store, owner, nowMs)), nowMs); if (store) try { store.setItem(KEY, JSON.stringify({ ...whole(store), [owner.toLowerCase()]: next })); } catch { /* a browser that keeps nothing keeps it for this page only */ } return next;
}
export const without = <T,>(o: Record<string, T>, ids: readonly string[]): Record<string, T> => Object.fromEntries(Object.entries(o).filter(([k]) => !ids.includes(k)));
