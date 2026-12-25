"use client";
/**
 * WHAT EVERYBODY LOOKS LIKE. A look is chosen by the agent's owner and lives on the server, apart from every setting; who
 * was never dressed grows a face from the public address, the same one for every visitor (`lookOf`). Rows ask for the
 * faces they draw, a page's worth at a time, and never wait for them: the grown face stands there until the chosen one comes.
 */
import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { faceSeed } from "@/lib/agent-avatar";
import { keptLook, lookOf, type Look } from "../look";

const MOST = 60, FRESH_MS = 5 * 60_000, AGAIN_MS = 60_000;
const known = new Map<string, { look: Look | null; at: number }>(), wanted = new Set<string>(), ears = new Set<() => void>(); let turn = 0, timer: ReturnType<typeof setTimeout> | null = null;
const tell = () => { turn++; for (const f of [...ears]) f(); }, hear = (f: () => void) => { ears.add(f); return () => { ears.delete(f); }; };

async function fetchWanted() {
  timer = null; const all = [...wanted].sort(); wanted.clear();
  for (let i = 0; i < all.length; i += MOST) {
    const some = all.slice(i, i + MOST);
    try {
      const r = await fetch(`/api/look?slugs=${some.map(encodeURIComponent).join(",")}`); if (!r.ok) throw new Error(String(r.status)); const body = (await r.json()) as { looks?: Record<string, unknown> };
      for (const s of some) known.set(s, { look: body.looks && s in body.looks ? keptLook(body.looks[s], s) : null, at: Date.now() });
    } catch { for (const s of some) known.set(s, { look: known.get(s)?.look ?? null, at: Date.now() - FRESH_MS + AGAIN_MS }); }
  }
  tell();
}
/**
 * Whether this is a public address at all. A row of the ranking that has none carries a stand-in for it ("unlinked-3"),
 * and the server refuses the whole question when one of those is in it: everybody else on the page would lose the look
 * their owner chose.
 */
const addressed = (slug: string) => faceSeed("", slug) === slug;
function ask(slug: string) { if (!addressed(slug)) return; const k = known.get(slug); if (k && Date.now() - k.at < FRESH_MS) return; wanted.add(slug); timer ??= setTimeout(() => void fetchWanted(), 30); }

/** The same question from outside a page: how this one looks, as soon as that is known. */
export const lookSoon = (slug: string): Promise<Look> => new Promise((ok) => { let off = () => {}; const see = () => { if (addressed(slug) && !known.has(slug)) return; off(); ok(known.get(slug)?.look ?? lookOf(slug)); }; ask(slug); off = hear(see); see(); });

/** The face of each of these agents, now. `look(slug)` always answers. */
export function useLooks(slugs: readonly (string | null | undefined)[]): (slug: string) => Look {
  const key = [...new Set(slugs.filter((s): s is string => !!s))].sort().join(" "), n = useSyncExternalStore(hear, () => turn, () => 0);
  useEffect(() => { for (const s of key ? key.split(" ") : []) ask(s); }, [key, n]);
  return useMemo(() => { void n; return (slug: string) => known.get(slug)?.look ?? lookOf(slug); }, [n]);
}

const LOCAL = "merryman.look.v1:", DRAFT = "draft";
const read = (slug: string): Look | null => { try { const s = localStorage.getItem(LOCAL + slug); return s ? keptLook(JSON.parse(s), slug) : null; } catch { return null; } };
/** What this browser remembers of somebody it has dressed. */
export const keptHere = read;
/** What each agent of the owner wears, as this browser knows it: one answer for the figure, his face in the row and the mirror. */
const own = new Map<string, Look>(); let putting = 0, changed = 0;
const write = (slug: string, look: Look) => { try { localStorage.setItem(LOCAL + slug, JSON.stringify(look)); } catch { /* it is worn until the page closes */ } };
/** The one being dressed before there is an agent. The same object as long as nothing was changed. */
let drafted: [string, Look] | null = null;
export function draftLook(): Look | null {
  let s: string | null = null; try { s = localStorage.getItem(LOCAL + DRAFT); } catch { return drafted?.[1] ?? null; } if (!s) return null;
  if (drafted?.[0] !== s) { const look = read(DRAFT); if (!look) return null; drafted = [s, look]; } return drafted![1];
}
export const keepDraft = (look: Look) => { write(DRAFT, look); tell(); };
/** The same, and it is heard when it changes. */
export const useDraftLook = (): Look | null => useSyncExternalStore(hear, draftLook, () => null);

/** "server": everybody sees it. "here": only this browser does, for now. */
export type Worn = "server" | "here";
export type MyLook = { look: Look | null; /** Chosen by the owner, or grown from the address. */ chosen: boolean; wear(look: Look): Promise<Worn> };
/**
 * The owner's own. `seed` is what a face grows from while nothing was chosen: the public address, on an own machine the
 * account. Null while nobody knows yet whose agent this is.
 */
export function useMyLook(seed: string | null, owner: string | null): MyLook {
  const n = useSyncExternalStore(hear, () => turn, () => 0);
  useEffect(() => {
    if (!seed) return; let off = false; if (!own.has(seed)) { const kept = read(seed); if (kept) { own.set(seed, kept); tell(); } }
    // An answer that was asked for before something new was put on tells what was worn before.
    const asked = changed, busy = putting > 0;
    void fetch("/api/look", { cache: "no-store" }).then(async (r) => { if (!r.ok || off) return; const b = (await r.json()) as { slug?: string | null; look?: unknown }; if (off || busy || putting || asked !== changed || (b.slug && b.slug !== seed) || !b.look) return; const look = keptLook(b.look, seed); write(seed, look); own.set(seed, look); tell(); }).catch(() => {});
    return () => { off = true; };
  }, [seed]);
  const wear = useCallback(async (look: Look): Promise<Worn> => {
    if (!seed) { keepDraft(look); return "here"; } write(seed, look); own.set(seed, look); known.set(seed, { look, at: Date.now() }); changed++; putting++; tell();
    try { const r = await fetch("/api/look", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ owner, look }) }); return r.ok ? "server" : "here"; } catch { return "here"; } finally { putting--; }
  }, [seed, owner]);
  void n; const now = seed ? own.get(seed) ?? null : null;
  return useMemo(() => ({ look: seed ? now ?? lookOf(seed) : null, chosen: !!now, wear }), [seed, now, wear]);
}
