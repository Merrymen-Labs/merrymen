"use client";
/**
 * WHAT EVERYBODY LOOKS LIKE. A look is chosen by the agent's owner and lives on the server, apart from every setting; who
 * was never dressed grows a face from the public address, the same one for every visitor (`lookOf`). Rows ask for the
 * faces they draw, a page's worth at a time, and never wait for them: the grown face stands there until the chosen one comes.
 */
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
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
function ask(slug: string) { const k = known.get(slug); if (k && Date.now() - k.at < FRESH_MS) return; wanted.add(slug); timer ??= setTimeout(() => void fetchWanted(), 30); }

/** The face of each of these agents, now. `look(slug)` always answers. */
export function useLooks(slugs: readonly (string | null | undefined)[]): (slug: string) => Look {
  const key = [...new Set(slugs.filter((s): s is string => !!s))].sort().join(" "), n = useSyncExternalStore(hear, () => turn, () => 0);
  useEffect(() => { for (const s of key ? key.split(" ") : []) ask(s); }, [key, n]);
  return useMemo(() => { void n; return (slug: string) => known.get(slug)?.look ?? lookOf(slug); }, [n]);
}

const LOCAL = "merryman.look.v1:", DRAFT = "draft";
const read = (slug: string): Look | null => { try { const s = localStorage.getItem(LOCAL + slug); return s ? keptLook(JSON.parse(s), slug) : null; } catch { return null; } };
const write = (slug: string, look: Look) => { try { localStorage.setItem(LOCAL + slug, JSON.stringify(look)); } catch { /* it is worn until the page closes */ } };
/** The one being dressed before there is an agent. */
export const draftLook = () => read(DRAFT), keepDraft = (look: Look) => { write(DRAFT, look); tell(); };

/** "server": everybody sees it. "here": only this browser does, for now. */
export type Worn = "server" | "here";
export type MyLook = { look: Look | null; /** Chosen by the owner, or grown from the address. */ chosen: boolean; wear(look: Look): Promise<Worn> };
/**
 * The owner's own. `seed` is what a face grows from while nothing was chosen: the public address, on an own machine the
 * account. Null while nobody knows yet whose agent this is.
 */
export function useMyLook(seed: string | null, owner: string | null): MyLook {
  const [mine, setMine] = useState<{ seed: string; look: Look | null } | null>(null);
  useEffect(() => {
    if (!seed) { setMine(null); return; } let off = false; setMine({ seed, look: read(seed) });
    void fetch("/api/look", { cache: "no-store" }).then(async (r) => { if (!r.ok || off) return; const b = (await r.json()) as { slug?: string | null; look?: unknown }; if (off || (b.slug && b.slug !== seed)) return; if (b.look) { const look = keptLook(b.look, seed); write(seed, look); setMine({ seed, look }); } }).catch(() => {});
    return () => { off = true; };
  }, [seed]);
  const wear = useCallback(async (look: Look): Promise<Worn> => {
    if (!seed) { keepDraft(look); return "here"; } write(seed, look); setMine({ seed, look }); known.set(seed, { look, at: Date.now() }); tell();
    try { const r = await fetch("/api/look", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ owner, look }) }); return r.ok ? "server" : "here"; } catch { return "here"; }
  }, [seed, owner]);
  const now = mine && mine.seed === seed ? mine.look : null;
  return useMemo(() => ({ look: seed ? now ?? lookOf(seed) : null, chosen: !!now, wear }), [seed, now, wear]);
}
