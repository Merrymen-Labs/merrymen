"use client";
/**
 * WHAT A STRANGER SEES OF OTHERS: the newest real trade of each agent, and the last thing somebody said at the fire.
 *
 * Only what landed on the chain is read, with the time it landed. Nothing here is made up, rounded up or filled with
 * practice: where there is no real trade the page says so, and where nobody answered it says that.
 */
import { useCallback, useEffect, useState } from "react";
import { postOf, sayOf } from "@/lib/post-line";
import { messageOf } from "@/terminal/groupchat";
import { answer, REAL } from "../../logic/ahead";
import { roomLines, type RoomLine } from "../../logic/room-lines";
import { readOffer, type PlanOffer } from "../../logic/plan";
import { addressOf, calledWhat, plainName } from "../../logic/shared-name";
import { msOf } from "../../logic/when";

export interface Real {
  key: string; slug: string | null; name: string; side: "buy" | "sell";
  /** What the coin is called, or null: it has no name. */
  coin: string | null;
  /** Its address, for its page. Null: nobody can say which one it was, so it opens nothing. */
  token: string | null;
  /** The agent's own words when it wrote some, else the reason on record. Null: none. */
  words: string | null; own: boolean;
  atMs: number;
}

/** The answer of `/api/theses?real=1`, one trade for each agent, newest first. Null: it could not be read. */
export function readReal(body: unknown): Real[] | null {
  const b = body as { source?: unknown; theses?: unknown } | null; if (!b || b.source === "none" || !Array.isArray(b.theses)) return null;
  const out: Real[] = [], met = new Set<string>();
  for (const t of b.theses as Record<string, unknown>[]) {
    if (!t || t.outcome !== "landed" || (t.action !== "buy" && t.action !== "sell")) continue;
    const name = plainName(t.name), atMs = msOf(t.at), slug = typeof t.slug === "string" && t.slug ? t.slug : null; if (!name || atMs === null) continue;
    const who = slug ?? name; if (met.has(who)) continue; met.add(who);
    const text = (k: string) => (typeof t[k] === "string" ? (t[k] as string) : null), line = { post: text("post"), reason: text("reason"), outcome: "landed", action: t.action as string };
    out.push({ key: `${who}:${String(t.postId ?? t.at)}`, slug, name, side: t.action, coin: calledWhat(text("symbol"), text("displayName")), token: addressOf(t.token), words: sayOf(line).say, own: postOf(line) !== null, atMs });
  }
  return out;
}

/** The answer of `/api/groupchat`: the last thing each agent said there, newest first. */
export function readFire(body: unknown): RoomLine[] | null {
  const b = body as { messages?: unknown } | null; if (!b || !Array.isArray(b.messages)) return null;
  const messages = b.messages.flatMap((m) => { const one = messageOf(m); return one ? [one] : []; }), met = new Set<string>();
  return roomLines({ status: "ok", messages, start: true, room: null, roomFresh: false, failing: false }, null).reverse().filter((l) => { const who = l.slug ?? l.name; if (l.who !== "agent" || met.has(who)) return false; met.add(who); return true; });
}

const MINUTE = 60_000;
/** "failed": we answered, and just this could not be read. "unreached": nothing answered at all. */
type Read<T> = { state: "unread" | "failed" | "unreached" | "ready"; value: T };
/** Reads an address when the page opens and once a minute while somebody looks. What was read before stays when a later read fails. */
function useRead<T>(address: string, read: (body: unknown) => T | null, empty: T): Read<T> & { again(): void; busy: boolean } {
  const [at, set] = useState<Read<T>>({ state: "unread", value: empty }), [busy, setBusy] = useState(false), [n, setN] = useState(0);
  useEffect(() => {
    let off = false; const go = async () => { setBusy(true); let value: T | null = null, answered = false; try { const r = await answer(address); answered = true; value = r.ok ? read(await r.json()) : null; } catch { value = null; } if (off) return; setBusy(false); set((was) => (value !== null ? { state: "ready", value } : was.state === "ready" ? was : { state: answered ? "failed" : "unreached", value: was.value })); };
    void go(); const id = setInterval(() => { if (document.visibilityState === "visible") void go(); }, MINUTE); return () => { off = true; clearInterval(id); };
  }, [address, read, n]);
  return { ...at, busy, again: useCallback(() => setN((x) => x + 1), []) };
}
const NONE: Real[] = [], NO_FIRE: RoomLine[] = [];
export const useReal = () => useRead(REAL, readReal, NONE);
export const useFire = () => useRead("/api/groupchat?limit=20", readFire, NO_FIRE);

/** What a new agent may do today (`/api/opening`). Null: not read yet. Only "trade" lets anybody say that it is open. */
export type Opening = "trade" | "exits-only" | "paper" | "observe" | "held" | "unknown";
const LEVELS: ReadonlySet<string> = new Set<Opening>(["trade", "exits-only", "paper", "observe", "held", "unknown"]);
export const readOpening = (b: unknown): Opening => { const l = (b as { level?: unknown } | null)?.level; return typeof l === "string" && LEVELS.has(l) ? (l as Opening) : "unknown"; };
/** The same answer names what one costs, while the house asks a price (logic/plan.ts). Null: it asks none, or nobody has said so yet. */
type Today = { opening: Opening; offer: PlanOffer | null };
const readToday = (b: unknown): Today => ({ opening: readOpening(b), offer: readOffer(b) }), NO_WORD: Today = { opening: "unknown", offer: null };
export function useToday(): { opening: Opening | null; offer: PlanOffer | null } { const r = useRead<Today>("/api/opening", readToday, NO_WORD); return { opening: r.state === "unread" ? null : r.value.opening, offer: r.value.offer }; }
