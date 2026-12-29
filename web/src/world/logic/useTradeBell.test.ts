/**
 * THE BELL OF A TRADE THAT LANDED WHILE THE PAGE WAS IN THE BACKGROUND. An owner who switched sound on or off in Settings
 * was not heard before the next load: the switch had moved, and what listened still had its answer from the first moment.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { act, createElement } from "react";
import type { Thesis } from "@/terminal/live";
import { testDom } from "@/terminal/test-dom";
import { keepSound } from "../kit/ears";
import { useTradeBell } from "./useTradeBell";

const NOW = 1_800_000_000_000; let n = 0;
const fill = (o: Partial<Thesis> = {}): Thesis => ({ name: "Robin", slug: "robin", handle: null, action: "buy", symbol: `COIN${++n}`, sizeUsdg: 5, reason: "r", paper: false, head: "", outcome: "landed", at: NOW / 1000 - 20, postId: n.toString(16).padStart(32, "0"), ...o }) as Thesis;

describe("a trade that landed while the page was in the background", () => {
  it("rings for whoever switched sound on, from that moment on and without a new load, and never on a page that is looked at", async () => {
    const t = testDom(), kept = new Map<string, string>(), box = Object.getOwnPropertyDescriptor(globalThis, "localStorage"); let away = false, rung = 0; const rows: Thesis[] = [fill()];
    Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) } });
    Object.defineProperty(t.dom.window.document, "hidden", { configurable: true, get: () => away });
    const Page = ({ theses }: { theses: Thesis[] }) => createElement("i", null, String(useTradeBell({ theses, read: "ok", ring: () => { rung++; }, nowMs: () => NOW }))), lands = async (o?: Partial<Thesis>) => { rows.unshift(fill(o)); await t.render(createElement(Page, { theses: [...rows] })); };
    try {
      await t.render(createElement(Page, { theses: [...rows] })); away = true;
      await lands(); assert.equal(rung, 0, "sound is off until somebody wants it"); assert.equal(t.container.textContent, "1", "and it is counted all the same");
      await act(async () => { keepSound(true); }); await lands(); assert.equal(rung, 1, "switched on: the next one is heard");
      await lands({ paper: true }); assert.equal(rung, 1, "a practice trade is no news");
      away = false; await lands(); assert.equal(rung, 1, "whoever looks at the page sees it told there");
      away = true; await act(async () => { keepSound(false); }); await lands(); assert.equal(rung, 1, "switched off: silent from that moment on");
    } finally { await t.close(); if (box) Object.defineProperty(globalThis, "localStorage", box); else delete (globalThis as { localStorage?: unknown }).localStorage; }
  });
});
