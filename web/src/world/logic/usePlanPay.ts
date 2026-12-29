"use client";
/**
 * FROM THE PRESS UNTIL THE SERVER HAS COUNTED IT.
 *
 * "Sent" is said when the chain has it, and "paid until" never by this page: only the server's next answer says that.
 * Each payment bears a number, and the chain takes a number once (lib/plan-pay.ts), so nothing is lost by pressing
 * again. That it was pressed is kept in this browser all the same, so that a page which was loaded anew says where
 * things stand and does not ask for a payment that is on its way.
 *
 * MONEY THAT IS BEING TAKEN OUT GOES FIRST. As long as nobody knows how a withdrawal ended, from whichever window, no
 * payment starts, and one that is signed already is not handed over. The other way round nothing waits: the way out is
 * always open, and of two that meet all the same the chain carries one and turns the other back.
 */
import { useEffect, useRef, useState } from "react";
import type { Hex } from "viem";
import type { Paid } from "@/lib/plan-pay";
import type { BrowserWallet } from "@/lib/recover-client";
import { leaving, type Leaving } from "./left-out";
import type { OwnPlan } from "./plan";

export type PayAt = { kind: "idle" } | { kind: "busy" } | { kind: "unsure" } | { kind: "sent"; tx: string | null } | { kind: "none"; why: Exclude<Extract<Paid, { kind: "none" }>["why"], "leaving"> };
export type PayFn = (w: BrowserWallet, pay: { to: Hex; usd6: bigint; nth: number; fresh: boolean }, held: () => boolean) => Promise<Paid>;

const KEY = "merrymen.plan.sent.", KEEP_MS = 60 * 60_000, LOOK_MS = 8_000, SLOW_MS = 30_000, LONG_MS = 15 * 60_000;
type Kept = { nth: number; tx: string | null; atMs: number };
const place = (account: string) => KEY + account.toLowerCase();
export function keepPay(account: string, k: Kept | null): void {
  try { if (k) localStorage.setItem(place(account), JSON.stringify(k)); else localStorage.removeItem(place(account)); } catch { /* the next page will not know of it, and pressing again is safe */ }
}
/** Where a payment under this number stands, as this browser remembers it. An hour later the server has long told. */
export function keptPay(account: string, nth: number, nowMs = Date.now()): PayAt {
  try {
    const k = JSON.parse(localStorage.getItem(place(account)) ?? "null") as Partial<Kept> | null;
    if (!k || k.nth !== nth || typeof k.atMs !== "number" || Math.abs(nowMs - k.atMs) > KEEP_MS) return { kind: "idle" };
    return typeof k.tx === "string" && /^0x[0-9a-f]{64}$/i.test(k.tx) ? { kind: "sent", tx: k.tx } : { kind: "unsure" };
  } catch { return { kind: "idle" }; }
}
/** The same engine as taking money out, fetched only when somebody pays. */
const payNow: PayFn = async (w, pay, held) => (await import("@/lib/plan-pay")).payFromBrowser(w, pay, held);
async function handIn(tx: string): Promise<boolean> {
  try { const r = await fetch("/api/plan", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tx }) }); return r.ok && ((await r.json()) as { counted?: unknown }).counted === true; } catch { return false; }
}

export function usePlanPay({ plan, account, wallet, onSent, onCounted, pay = payNow, hand = handIn }: {
  plan: OwnPlan; account: string; /** Whoever can sign for this account in this browser. */ wallet: BrowserWallet | null;
  /** The dollars are gone or may be, and it was this page that sent them. */ onSent: () => void;
  /** Time to read the owner's answer again. */ onCounted: () => void; pay?: PayFn; hand?: (tx: string) => Promise<boolean>;
}): { at: PayAt; /** Money is being taken out, and paying waits for that. */ waits: Leaving | null; press: () => Promise<void> } {
  const nth = plan.paid + 1, [state, set] = useState<{ of: string; at: PayAt }>({ of: "", at: { kind: "idle" } }), going = useRef(false), of = `${account.toLowerCase()} ${nth}`;
  useEffect(() => { if (!going.current) set({ of, at: keptPay(account, nth) }); }, [of]); // eslint-disable-line react-hooks/exhaustive-deps
  // What was said about one number says nothing about the next.
  const at: PayAt = state.of === of ? state.at : { kind: "idle" }, tx = at.kind === "sent" ? at.tx : null, open = at.kind === "sent" || at.kind === "unsure";
  const [waits, setWaits] = useState<Leaving | null>(() => leaving(account));
  useEffect(() => {
    const look = () => setWaits(leaving(account)); look(); const id = setInterval(look, LOOK_MS); window.addEventListener("storage", look);
    return () => { clearInterval(id); window.removeEventListener("storage", look); };
  }, [account]);

  const press = async () => {
    if (going.current || !wallet) return;
    const out = leaving(account); setWaits(out); if (out) return;
    const before = keptPay(account, nth); going.current = true; set({ of, at: { kind: "busy" } }); keepPay(account, { nth, tx: null, atMs: Date.now() });
    let r: Paid;
    try { r = await pay(wallet, { to: plan.payTo as Hex, usd6: BigInt(Math.round(plan.price * 1e6)), nth, fresh: plan.fresh }, () => leaving(account) !== null); } catch { r = { kind: "unsure" }; } finally { going.current = false; }
    if (r.kind === "none") {
      setWaits(leaving(account));
      // An earlier one may still be on its way. That this one was not sent says nothing about that one.
      if (r.why !== "turned" && before.kind !== "idle") { set({ of, at: { kind: "unsure" } }); return; }
      const why = r.why; keepPay(account, null); set({ of, at: why === "leaving" ? { kind: "idle" } : { kind: "none", why } }); return;
    }
    onSent(); if (r.kind === "unsure") { set({ of, at: r }); return; }
    keepPay(account, { nth, tx: r.tx, atMs: Date.now() }); set({ of, at: { kind: "sent", tx: r.tx } });
  };

  const counted = useRef(onCounted); counted.current = onCounted;
  useEffect(() => {
    if (!open) return; let off = false, busy = false; const since = Date.now();
    const look = async () => {
      if (off || busy || document.visibilityState !== "visible") return; if (Date.now() - since > LONG_MS) { clearInterval(id); return; }
      busy = true; const go = tx === null || (await hand(tx)); busy = false; if (go && !off) counted.current();
    };
    const id = setInterval(() => void look(), tx === null ? SLOW_MS : LOOK_MS); return () => { off = true; clearInterval(id); };
  }, [open, tx, of, hand]);
  return { at, waits, press };
}
