"use client";
/**
 * WHOEVER HUNG UP A PICTURE instead of the face. The owner chose it and everybody sees it: in every list, by the fire and on
 * the agent's own page. It is a stranger's picture, so it comes from one address alone, our own, where it was drawn anew
 * when it was handed in. Most agents have none, and the server says so: they are asked about once and then left alone
 * for a while, a few at a time, and only when somebody can see the face it would stand for.
 */
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { faceSeed } from "@/lib/agent-avatar";
import { useAgentImageSrc } from "@/terminal/agent-image-state";

export type HungKind = "avatar" | "banner";
/** How long an answer holds. One that hangs there is looked at again soon, because it may have been taken down. */
const THERE_MS = 5 * 60_000, NONE_MS = 20 * 60_000, AGAIN_MS = 60_000, AT_ONCE = 4;
/** What the server last said about an address (null: it could not be read), and whole pictures by the place they hang in. */
const known = new Map<string, { there: boolean | null; until: number }>(), last = new Map<string, string>();
const line: string[] = [], asking = new Set<string>(), ears = new Set<() => void>(), faces = new Map<string, number>(); let busy = 0, clock: ReturnType<typeof setTimeout> | null = null;
const tell = () => { for (const f of [...ears]) f(); }, hear = (f: () => void) => { ears.add(f); return () => { ears.delete(f); }; }, plain = (url: string) => url.split("?")[0]!;

async function askOne(url: string) {
  let there: boolean | null = null;
  try {
    // What the server says now, not what the browser remembers: a picture that was taken down is gone.
    const r = await fetch(url, { cache: "no-cache", priority: "low" });
    if (r.status === 404) there = false;
    else if (r.ok && /^image\//i.test(r.headers.get("content-type") ?? "")) {
      // Fetched and ready to be drawn: nobody ever sees half a picture.
      await r.blob(); if (typeof Image !== "undefined") { const i = new Image(); i.src = url; await i.decode?.(); } there = true;
    }
  } catch { /* it was not read, and what was known still holds */ }
  if (there) last.set(plain(url), url); else if (there === false) last.delete(plain(url));
  known.set(url, there === null ? { there: known.get(url)?.there ?? null, until: Date.now() + AGAIN_MS } : { there, until: Date.now() + (there ? THERE_MS : NONE_MS) });
}
function work() { while (busy < AT_ONCE && line.length) { const url = line.shift()!; busy++; void askOne(url).finally(() => { busy--; asking.delete(url); tell(); work(); }); } }
function want(url: string) { const k = known.get(url); if ((k && Date.now() < k.until) || asking.has(url)) return; asking.add(url); line.push(url); work(); }
/** Whatever somebody has before them and was answered long enough ago is asked for anew. A page that stays open does it by itself. */
export function lookAgain() { for (const url of faces.keys()) if (known.has(url)) want(url); }
function watch() {
  if (clock !== null || !faces.size) return;
  clock = setTimeout(() => { clock = null; if (!document.hidden) lookAgain(); watch(); }, AGAIN_MS); (clock as { unref?: () => void }).unref?.();
}
const srcOf = (url: string | null) => { if (!url) return null; const k = known.get(url); return k?.there ? url : k?.there === false ? null : last.get(plain(url)) ?? null; };

/** The address of the picture that hangs there, once it can be drawn whole; and how to ask, for a face that can be seen. */
export function useHung(slug: string | null, kind: HungKind = "avatar"): { src: string | null; ask: () => void } {
  const who = slug && faceSeed("", slug) === slug ? slug : null, url = useAgentImageSrc(who, kind), ask = useCallback(() => { if (url) want(url); }, [url]);
  useEffect(() => {
    // Taken down is taken down: the next one that is hung up does not begin with the old one.
    if (who && url === null) for (const k of [...last.keys()]) if (k.endsWith(`/${who}/${kind}`)) last.delete(k);
    if (!url) return; faces.set(url, (faces.get(url) ?? 0) + 1); watch();
    return () => { const n = faces.get(url)! - 1; if (n > 0) faces.set(url, n); else faces.delete(url); };
  }, [who, url, kind]);
  return { src: useSyncExternalStore(hear, () => srcOf(url), () => null), ask };
}
/** It came whole and still cannot be shown: the face stands there again, and it is asked for once more later. */
export function lostPicture(url: string) { known.set(url, { there: false, until: Date.now() + AGAIN_MS }); last.delete(plain(url)); tell(); }
/** For tests: nothing was ever asked. */
export function forgetPictures() { known.clear(); last.clear(); line.length = 0; asking.clear(); if (clock !== null) clearTimeout(clock); clock = null; }
