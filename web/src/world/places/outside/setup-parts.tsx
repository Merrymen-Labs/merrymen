"use client";
/** WHAT THE SETUP IS MADE OF: what an assistant prepared, facts one under the other, the hoops of a signature, and the face. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { fullDateTime } from "@/lib/format";
import type { McpCreateReview } from "@/terminal/mcp-create-setup";
import { Portrait } from "../../frame/Portrait";
import { Face, FaceWith } from "../../kit/face";
import { Hoops, type HoopState } from "../../kit/hoops";
import { Paper } from "../../kit/paper";
import { Plate } from "../../kit/plate";
import { draftLook, keepDraft } from "../../logic/looks";
import { STRATEGIES, type Create } from "../../logic/useCreate";
import { keptLook, lookFrom, type Look } from "../../look";
import { useWords } from "../../words";
import { statusWords } from "../first/readable";
import { BEHIND, HOOPS, momentOf, type Moment } from "../first/view";
import { FIRST } from "../first/words";
import { RISK_LABELS, riskFigure, WAYS } from "./setup-words";

export function Facts({ rows, label }: { rows: [string, ReactNode][]; label?: string }) {
  return <dl className="o-pairs o-facts" aria-label={label}>{rows.map(([what, is]) => <div key={what}><dt>{what}</dt><dd>{is}</dd></div>)}</dl>;
}
/** While it is being tried again the board says so and hears nobody. */
export function Again({ retrying, onRetry }: { retrying: boolean; onRetry: () => void }) {
  return <Plate small busy={retrying} onPress={onRetry}>{retrying ? "Trying again…" : "Try again"}</Plate>;
}

/** The letter of the assistant: whose words these are stands first. */
export function Prepared({ setup, guide }: { setup: McpCreateReview; /** What the wallet will be asked is said with it. */ guide?: boolean }) {
  const way = WAYS[setup.strategy], held = STRATEGIES.some((s) => s.id === setup.strategy && s.circle), risk = Object.entries(setup.riskSettings);
  return <Paper className="o-prepared">
    <p className="o-from">Prepared with {setup.requestedBy}</p><h2 className="mw-paper-title">{setup.name}</h2>
    <p><strong>{way?.name ?? setup.strategy}{setup.riskLevel ? ` · ${setup.riskLevel} settings` : ""}{setup.basket.length ? ` · ${setup.basket.join(", ")}` : ""}</strong></p>
    <p>{setup.assetMode === "stocks" ? "Stocks only" : setup.assetMode === "crypto" ? "Crypto only" : "Stocks and crypto"}. {way?.does}</p>
    <p>Setup expires {fullDateTime(setup.expiresAt * 1000)}.</p>
    {risk.length > 0 && <details><summary>Review strategy settings</summary><Facts rows={risk.map(([key, value]) => [RISK_LABELS[key] ?? key, riskFigure(key, value)])} /><p>Price-impact safety limits stay unchanged.</p></details>}
    {guide && <p>Your wallet confirms the limits below. Then return to your chat.</p>}
    {held && <p>This strategy requires a qualifying $MERRYMEN holding. Until you qualify, it opens no new positions. Ask your assistant for a different strategy if you want to start without that requirement.</p>}
  </Paper>;
}

const WORD = { saved: "hSaved", written: "hWritten", signed: "hSigned", handed: "hHanded" } as const;
/** One hoop for each thing that really happens. The arrow lands when our service has the permission, and at no other moment. */
export function Signing({ c, title }: { c: Pick<Create, "status" | "busy" | "armed" | "grant">; title: ReactNode }) {
  const say = useWords("first", FIRST), stored = !!c.grant && c.armed, start: Moment = c.grant ? "handing" : "saving", [at, setAt] = useState<Moment>(start), box = useRef<HTMLElement>(null);
  useEffect(() => { setAt((m) => momentOf(c.status, m, stored)); }, [c.status, stored]);
  // Whoever pressed the bow far down the page sees what became of it, and so does the keyboard.
  useEffect(() => { box.current?.focus({ preventScroll: true }); box.current?.scrollIntoView?.({ block: "nearest" }); }, []);
  const behind = BEHIND[at];
  return <section ref={box} tabIndex={-1} className="o-signing o-asked" aria-label={say("hLabel")}>
    <h2>{title}</h2>
    <Hoops label={say("hLabel")} steps={HOOPS.map((h, i) => ({ label: say(WORD[h]), state: (i < behind ? "done" : i > behind ? "todo" : "now") as HoopState }))} />
    <p role="status" className="o-wait">{statusWords(say, c.status) || say("hStay")}</p>
  </section>;
}

const dice = () => crypto.getRandomValues(new Uint32Array(1))[0]!;
/** Who it will be. A face is thrown, never picked from a row, and kept in this browser until its agent has an address. */
export function Dress({ name, busy }: { name: string; busy: boolean }) {
  const [look, setLook] = useState<Look | null>(null), wear = (l: Look) => { keepDraft(l); setLook(l); };
  useEffect(() => { const had = draftLook(); if (had) setLook(had); else wear(lookFrom(dice())); }, []);
  return <div className="o-dress"><FaceWith draw={Portrait}><Face slug={null} look={look ?? undefined} size={148} mood="glad" label={name} /></FaceWith>
    <Plate small disabled={busy || !look} onPress={() => wear(lookFrom(dice(), look ?? undefined))}>Another face</Plate></div>;
}
/** The one they dressed, on the day it works. */
export function Dressed({ name }: { name: string }) {
  // As it was when this page came: the face is on its way to the agent and is forgotten here as soon as it is there.
  const [look] = useState(() => (typeof window === "undefined" ? null : draftLook()));
  return look ? <div className="o-dress"><FaceWith draw={Portrait}><Face slug={null} look={look} size={148} mood="cheer" label={name} /></FaceWith><p className="o-ready">{name} is ready!</p></div> : null;
}
/** The face chosen here goes to the agent that was made here, once it has an address. One that was dressed since keeps its clothes. */
export function useHandOver(on: boolean, owner: string | null): void {
  const asked = useRef(false);
  useEffect(() => {
    if (!on || asked.current) return; const look = draftLook(); if (!look) return; asked.current = true;
    void (async () => {
      for (let i = 0; i < 4; i++) {
        const r = await fetch("/api/look", { cache: "no-store" }); const b = r.ok ? ((await r.json()) as { slug?: string | null; look?: unknown }) : null;
        if (b?.look && b.slug && keptLook(b.look, b.slug)) return;
        const put = await fetch("/api/look", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ owner, look }) });
        if (put.ok) { try { localStorage.removeItem("merryman.look.v1:draft"); } catch { /* then it is asked again, and answered the same */ } return; }
        // The address is given out a moment after the permission is taken.
        await new Promise((ok) => setTimeout(ok, 4000));
      }
    })().catch(() => {});
  }, [on, owner]);
}
