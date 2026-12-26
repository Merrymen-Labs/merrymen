"use client";
/**
 * WHY NOTHING HAPPENS, from the server that knows: the newest thing recorded, in the agent's own voice. Asked when Home
 * opens and at most once a minute while somebody looks at it. What could not be read stays unread; an answer that was
 * given once stays until a better one comes.
 */
import { useEffect, useState } from "react";
import { WHY_CODES, type WhyQuiet } from "@/lib/why-quiet";

const EVERY = 60_000; let kept: { owner: string; why: WhyQuiet; at: number } | null = null;
const known = new Set<string>(WHY_CODES);
export function whyFrom(body: unknown): WhyQuiet | null {
  const b = body as Partial<WhyQuiet> | null; if (!b || typeof b !== "object" || typeof b.code !== "string" || !known.has(b.code) || typeof b.say !== "string" || !b.say.trim()) return null;
  const time = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : null);
  return { code: b.code, whose: b.whose === "owner" || b.whose === "merrymen" ? b.whose : "nobody", say: b.say.trim(), since: time(b.since), at: time(b.at), rule: typeof b.rule === "string" ? b.rule : null } as WhyQuiet;
}
/** `on`: Home is open and there is an agent. `owner`: whose question it is; another owner's answer is never shown. */
export function useWhyQuiet(on: boolean, owner: string | null): WhyQuiet | null {
  const [why, setWhy] = useState<WhyQuiet | null>(null);
  useEffect(() => {
    if (!owner) { setWhy(null); return; } setWhy(kept?.owner === owner ? kept.why : null); if (!on) return;
    let off = false; const read = async () => {
      if (document.visibilityState === "hidden" || (kept?.owner === owner && Date.now() - kept.at < EVERY - 2000)) return;
      try { const r = await fetch("/api/why-quiet", { cache: "no-store" }); if (!r.ok) return; const w = whyFrom(await r.json()); if (!w || off) return; kept = { owner, why: w, at: Date.now() }; setWhy(w); } catch { /* what was known stays */ }
    };
    void read(); const id = setInterval(() => void read(), EVERY), back = () => void read(); document.addEventListener("visibilitychange", back); return () => { off = true; clearInterval(id); document.removeEventListener("visibilitychange", back); };
  }, [on, owner]);
  return why;
}
