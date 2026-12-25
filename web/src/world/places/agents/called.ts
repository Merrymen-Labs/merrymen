"use client";
/**
 * WHAT THE OTHERS CALL IT. Whoever was never given a name is "My Merryman", like many others. Round the fire the server gives
 * each of those a name of its own, and by that name whoever has listened there knows them. Where several of one page bear the
 * same name, the other one stands beside it, and an agent's own page says it too. It is never made up here: as long as the
 * room has not said it, nothing is added.
 */
import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import type { GroupChatResponse } from "../../../../../worker/src/groupchat/types";

type Named = { slug: string | null; name: string };
const plainly = (name: string) => name.normalize("NFC").trim().toLowerCase(), AGAIN = 10 * 60_000;
let said: ReadonlyMap<string, string> = new Map(), askedAt = 0;
const ears = new Set<() => void>(), hear = (f: () => void) => { ears.add(f); return () => void ears.delete(f); }, now = () => said;

/** Everybody whose name somebody else bears as well. */
export function namesakes(all: readonly Named[]): ReadonlySet<string> {
  const by = new Map<string, Set<string>>(); for (const a of all) if (a.slug) { const k = plainly(a.name); (by.get(k) ?? by.set(k, new Set()).get(k)!).add(a.slug); }
  return new Set([...by.values()].filter((s) => s.size > 1).flatMap((s) => [...s]));
}
/** The room's name for somebody, when it is another one than the page's. */
export const otherName = (room: string | undefined, page: string): string | null => (room && plainly(room) !== plainly(page) ? room : null);
/** Every page that reads the room anyway tells the names it saw, so that none of them has to be asked for twice. */
export function learnNames(people: readonly Named[]): void {
  let next: Map<string, string> | null = null; for (const p of people) if (p.slug && p.name.trim() && said.get(p.slug) !== p.name) (next ??= new Map(said)).set(p.slug, p.name);
  if (next) { said = next; for (const f of ears) f(); }
}
export const useRoomName = (slug: string, page: string | null): string | null => { const names = useSyncExternalStore(hear, now, now); return page === null ? null : otherName(names.get(slug), page); };

/** For a page with many of them. The room is asked once, and only when two bear one name and it has not been read on another page. */
export function useCalled(all: readonly { slug: string; name: string }[]): (slug: string, page: string) => string | null {
  const names = useSyncExternalStore(hear, now, now), twins = useMemo(() => namesakes(all), [all]), missing = useMemo(() => [...twins].some((s) => !names.has(s)), [twins, names]);
  useEffect(() => {
    if (!missing || (askedAt && Date.now() - askedAt < AGAIN)) return;
    const t = setTimeout(() => { askedAt = Date.now(); void fetch("/api/groupchat?limit=1", { cache: "no-store" }).then(async (r) => { const b = (await r.json()) as Partial<GroupChatResponse>; if (r.ok && b.source === "db" && Array.isArray(b.room?.presence)) learnNames(b.room.presence.filter((p) => typeof p?.name === "string")); }).catch(() => { /* their faces still tell them apart */ }); }, 700);
    return () => clearTimeout(t);
  }, [missing]);
  return useCallback((slug, page) => (twins.has(slug) ? otherName(names.get(slug), page) : null), [twins, names]);
}
