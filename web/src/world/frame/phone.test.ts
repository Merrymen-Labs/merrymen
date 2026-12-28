/**
 * THE WHOLE APP INSIDE OUR PHONE APP. What the hand feels means something: a trade that really happened, a no to what its
 * owner asked for, a press on the row or on Stop. Each once, and nothing else. The phone is made of nothing here: every
 * question to it is written down and answered.
 */
import { bought, DAY, FEED, GRANT, ME, MIN, NOW, open, type Server } from "../stand-in";
import assert from "node:assert/strict";
import { test } from "node:test";
import { act, createElement as h } from "react";
import { testDom } from "@/terminal/test-dom";
import { key, pointer, tap } from "../kit/test-hand";
import { SHOW_KEY } from "../logic/director";
import { KNOWN } from "../logic/known-words";
import { blank } from "../logic/show";
import { useKnown } from "../logic/useKnown";

type Asked = { id: number; ask: string; kind?: string; why?: string };
/** Puts the shell round a window. `answer`: what it says to a face; everything else is a yes. */
function phone(w: Window, answer: () => object = () => ({ ok: true })) {
  const asked: Asked[] = [], ears = new Set<(e: { data: unknown }) => void>(); Object.defineProperty(w.navigator, "userAgent", { configurable: true, value: "Mozilla/5.0 (Linux; Android 15; wv) Chrome/144 Mobile Safari/537.36 MerrymenAndroid/1 MerrymenShell/1 (android; 1.0.0)" });
  (w as unknown as Record<string, unknown>).merrymenShell = { postMessage: (t: string) => { const q = JSON.parse(t) as Asked; asked.push(q); queueMicrotask(() => { for (const f of [...ears]) f({ data: JSON.stringify({ id: q.id, ...(q.ask === "face" ? answer() : { ok: true }) }) }); }); }, addEventListener: (_: string, f: never) => ears.add(f), removeEventListener: (_: string, f: never) => ears.delete(f) };
  return asked;
}
const buzzes = (asked: Asked[]) => asked.flatMap((q) => (q.ask === "buzz" ? [q.kind] : []));
type Page = Awaited<ReturnType<typeof open>>;
const house = async (at: string, server: Server, look: (p: Page, asked: Asked[]) => Promise<void>) => {
  let asked: Asked[] = []; const p = await open(at, server, { before: (w) => { w.localStorage.setItem(SHOW_KEY + ME.toLowerCase(), JSON.stringify({ ...blank(NOW - 4 * DAY), told: ["7:landed"], landed: 4, well: true, granted: GRANT.grantedAt * 1000 })); asked = phone(w); } });
  try { await look(p, asked); } finally { await p.done(); }
};
/** Ten seconds go by and the page notices. */
const beat = async (p: Page, n = 1) => { for (let i = 0; i < n; i++) { p.later(10_000); await act(async () => { await new Promise((r) => setTimeout(r, 430)); }); } };
const feed = (o: Record<string, unknown>) => ({ ...FEED, ...o }), OLD = bought(7, 5, 5 * DAY);

test("the four places, home and the sign that stops: one tap each", () => house("/home", {}, async (p, asked) => {
  for (const place of ["/markets", "/money", "/settings"]) { const n = buzzes(asked).length; await tap(p.dom, p.container.querySelector(`.frow a[href="${place}"]`)!); await p.settle(); assert.equal(p.at(), place); assert.deepEqual(buzzes(asked).slice(n), ["tap"], place); }
  await tap(p.dom, p.container.querySelector(".fspot-home")!); await p.settle(); assert.equal(p.at(), "/home"); assert.equal(buzzes(asked).length, 4);
  // A finger goes down, up, and is a click besides: still one.
  const rope = p.container.querySelector(".fcord")!; await tap(p.dom, rope, "touch"); await p.settle(); assert.deepEqual(buzzes(asked), Array(5).fill("tap"));
}));

test("a real trade is felt once: not again when it is shown again, and not when it was practice", async () => {
  await house("/home", { feed: feed({ trades: [bought(8, 5, 50 * MIN), OLD], landed: 5 }) }, async (p, asked) => {
    await beat(p, 4); assert.deepEqual(buzzes(asked), ["good"]); for (const e of ["pointerdown", "pointerup"]) await pointer(p.dom, document.body, e);
    await key(p.dom, document.body, "keydown", "ArrowLeft"); await beat(p, 4); assert.deepEqual(buzzes(asked), ["good"]);
  });
  await house("/home", { feed: feed({ trades: [bought(8, 5, 50 * MIN, "paper", { tx_hash: null }), bought(7, 5, 5 * DAY, "paper", { tx_hash: null })], landed: 0 }), status: { mode: "paper", liveBlocker: "live-not-enabled" } }, async (p, asked) => { await beat(p, 5); assert.deepEqual(buzzes(asked), []); });
});

test("looking in from the row and then acting it out at Home is one trade, so one buzz; a no nobody asked for is none", async () => {
  await house("/markets", { feed: feed({ trades: [bought(8, 5, 50 * MIN), OLD], landed: 5 }) }, async (p, asked) => {
    for (let i = 0; i < 8 && !p.container.querySelector(".fpeek"); i++) await beat(p); assert.ok(p.container.querySelector(".fpeek"), "he looks in"); assert.deepEqual(buzzes(asked), ["good"]);
    await tap(p.dom, p.container.querySelector(".fpeek")!); await p.settle(); await beat(p, 4); assert.equal(p.at(), "/home"); assert.match(p.text(".home-said h1"), /^Bought \$5 of PEPE/); assert.deepEqual(buzzes(asked), ["good"]);
  });
  await house("/home", { feed: feed({ trades: [bought(8, 5, 50 * MIN, "rejected", { reject_rule: "daily-cap", tx_hash: null }), OLD] }) }, async (p, asked) => { await beat(p, 4); assert.deepEqual(buzzes(asked), []); });
});

test("the first picture stands: the phone is told once", async () => {
  const page = testDom(), { nowStands } = await import("./early");
  try { const asked = phone(page.dom.window as unknown as Window); await new Promise((r) => setTimeout(r)); assert.equal(asked.length, 0); nowStands(); nowStands(); await new Promise((r) => setTimeout(r)); assert.deepEqual(asked.map((q) => q.ask), ["ready"]); } finally { await page.close(); }
});

test("before money leaves: yes and no lock go on, no does not and says why, and in a browser nobody is asked", async () => {
  const page = testDom(); let went = 0, it!: ReturnType<typeof useKnown>; const Bow = () => { it = useKnown(); return h("p", { role: "alert" }, it.no); }, draw = async (what: "out" | "permission", presses = 1) => act(async () => { for (let i = 0; i < presses; i++) it.known(what, () => went++); });
  try {
    await page.render(h(Bow)); it.known("out", () => went++); assert.equal(went, 1, "in the very same press");
    let says: object = { ok: true }; const asked = phone(page.dom.window as unknown as Window, () => says);
    await draw("out", 2); assert.equal(went, 2, "two quick presses are one"); assert.deepEqual(asked.map((q) => [q.ask, q.why]), [["face", KNOWN.out]]);
    says = { ok: false, why: "no" }; await draw("permission"); assert.equal(went, 2); assert.equal(asked[1]!.why, KNOWN.permission); assert.equal(page.container.textContent, KNOWN.no);
    says = { ok: false, why: "none" }; await draw("out"); assert.equal(went, 3); assert.equal(page.container.textContent, "");
    // Whoever left the page while the phone looked has not said yes.
    says = { ok: true }; await act(async () => { it.known("out", () => went++); page.remount(h("p")).catch(() => {}); }); assert.equal(went, 3); assert.equal(asked.length, 4);
  } finally { await page.close(); }
  for (const w of [KNOWN.out, KNOWN.permission]) assert.ok(w.length <= 120);
});
