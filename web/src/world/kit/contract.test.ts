/** The names and props the rest of the app was promised, used exactly as promised. A renamed prop breaks the type check here, a part that needs more than it was promised breaks the drawing. */
import "./test-window";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h, Fragment, type ReactElement } from "react";
import { testDom } from "@/terminal/test-dom";
import * as kit from "./index";
import { deafnessForTest } from "./calm";
import { nameOf } from "./test-hand";

const nop = () => {}, noText = (_: string) => {}, steps = [{ label: "You say yes", state: "done" as const }, { label: "Your wallet signs", state: "now" as const, note: "Look at your phone." }, { label: "It is on the chain", state: "todo" as const }, { label: "It came back", state: "failed" as const }];
const all = (): Record<string, ReactElement[]> => ({
  Gold: [h(kit.Gold, { href: "/a", children: "a" }), h(kit.Gold, { onPress: nop, small: true, current: true, children: "b" })],
  Big: [h(kit.Big, { children: "$1,204", label: "$1,204 in all" }), h(kit.Big, { children: "Robin", label: "Robin", tone: "name", roll: true, onPress: nop })],
  Say: [h(kit.Say, { children: "I bought." }), h(kit.Say, { as: "h2", size: "m", children: "I sold." }), h(kit.Say, { as: "p", size: "s", children: "I waited." })],
  Why: [h(kit.Why, { children: "Because." }), h(kit.Why, { lines: 2, quiet: true, children: "Because." })],
  Bow: [h(kit.Bow, { onDraw: nop, children: "Buy $5" }), h(kit.Bow, { onDraw: async () => {}, busy: true, disabled: true, why: "Not yet.", deafMs: 1000, tone: "paper", children: "Sign" })],
  Plate: [h(kit.Plate, { onPress: nop, children: "Try again" }), h(kit.Plate, { href: "/b", busy: false, disabled: true, why: "Not yet.", children: "Go" })],
  Aside: [h(kit.Aside, { onPress: nop, children: "Not now" }), h(kit.Aside, { href: "/c", children: "Another way" })],
  Arrow: [h(kit.Arrow, { value: null, stops: [5, 25, 100], onChange: (_: number | null) => {}, format: (n: number) => `$${n}`, label: "How much" }), h(kit.Arrow, { value: 5, stops: [5, 25], onChange: nop, format: String, label: "How many", min: 1, max: 50, other: true })],
  Flip: [h(kit.Flip, { on: null, onFlip: nop, label: "Not read" }), h(kit.Flip, { on: true, onFlip: nop, label: "Posts", hint: "On X", busy: false, disabled: true, why: "Not yet." })],
  Pegs: [h(kit.Pegs, { options: [{ id: "a", label: "Careful", hint: "small" }, { id: "b", label: "Bold", disabled: true, why: "Not yet." }], value: null, onPick: noText, label: "How I trade" })],
  Basket: [h(kit.Basket, { items: [{ id: "a", label: "PEPE", art: h("i"), note: "2 days" }], onTake: noText, max: 10, onAdd: nop, empty: "Empty." }), h(kit.Basket, { items: [], empty: "Empty." })],
  Quill: [h(kit.Quill, { value: "", onChange: noText, label: "Name" }), h(kit.Quill, { value: "", onChange: noText, label: "Key", placeholder: "paste", max: 64, lines: 2, secret: false, onSend: nop, error: "Too long.", disabled: false, inputMode: "text" })],
  Tick: [h(kit.Tick, { checked: false, onChange: (_: boolean) => {}, children: "I have read this." })],
  Hoops: [h(kit.Hoops, { steps })],
  Stones: [h(kit.Stones, { items: [{ id: "a", label: "Money", state: "missing", onPress: nop }, { id: "b", label: "Wallet", state: "done" }, { id: "c", label: "Telegram", state: "unknown" }], at: "a" }), h(kit.Stones, { items: [], at: null })],
  Ribbon: (["open", "saving", "kept", "failed"] as const).map((state) => h(kit.Ribbon, { count: 2, onKeep: nop, onUndo: nop, state, note: "From my next look." })),
  Words: [h(kit.Words, { items: [{ id: "a", label: "Coins" }], value: "a", onPick: noText, label: "Market" })],
  Rows: [h(kit.Rows, null, h(kit.Row, { title: "PEPE", under: "$5", right: "+$1", rightUnder: "20%", art: h("i"), onPress: nop, tone: "more", note: "Practice" }), h(kit.Row, { title: "Apple", href: "/d" }))],
  Address: [h(kit.Address, { value: `0x${"ab".repeat(20)}`, label: "My address" }), h(kit.Address, { value: `0x${"cd".repeat(20)}`, label: "Seen before", copy: false })],
  Note: [h(kit.Note, { children: "By the way." }), h(kit.Note, { tone: "warn", onAway: nop, children: "Look." }), h(kit.Note, { tone: "plain", children: "Fine." })],
  Mist: [h(kit.Mist), h(kit.Mist, { children: "Reading the chain." })],
  Trouble: [h(kit.Trouble, { onRetry: nop, busy: false, children: "I could not read it." })],
  Fold: [h(kit.Fold, { label: "For experts", open: true, children: "Few." })],
  Paper: [h(kit.Paper, { title: "Was and will be", children: "5 to 10" }), h(kit.Paper, { children: "Only words." })],
  YesCard: [h(kit.YesCard, { title: "Buy PEPE?", lines: ["$5"], warn: "It can go to nothing.", yes: "Buy it", no: "Leave it", onYes: nop, onNo: nop, deafMs: 340, dead: undefined, busy: false }), h(kit.YesCard, { title: "Buy PEPE?", lines: [], yes: "Yes", no: "No", onYes: nop, onNo: nop, dead: "This was yesterday." })],
  Receipt: (["waiting", "done", "back", "unknown"] as const).map((state) => h(kit.Receipt, { lines: [{ t: "10:04", text: "Sent", href: "https://example.test/tx" }, { t: "10:05", text: "Waiting" }], state })),
  Tag: [h(kit.Tag, { children: "Practice" }), h(kit.Tag, { tone: "warn", children: "Stopped" })],
  Face: [h(kit.Face, { slug: "robin", look: {}, size: 64, mood: "glad", label: "Robin" }), h(kit.Face, { slug: null, size: 40 })],
  Art: kit.ART_NAMES.map((name) => h(kit.Art, { name, size: 24 })),
});

test("every part promised is here, draws with nothing but what was promised, and never leaves a control without a name", async () => {
  const d = testDom(); deafnessForTest(0); try {
    for (const [name, list] of Object.entries(all())) for (const [i, el] of list.entries()) {
      await d.render(h(Fragment, { key: `${name}${i}` }, el)); assert.ok(d.container.innerHTML.length > 0 || name === "Stones", `${name} ${i} draws something`);
      for (const c of d.container.querySelectorAll("button,a,input,textarea,select,[role=radio],[role=switch],[role=tab]")) assert.ok(nameOf(c).trim() || c.getAttribute("aria-labelledby") || (c as HTMLInputElement).labels?.length, `${name} ${i}: ${c.outerHTML.slice(0, 120)}`);
      for (const c of d.container.querySelectorAll("a")) assert.ok(c.hasAttribute("href") || c.getAttribute("aria-disabled") === "true", `${name} ${i}: a link that goes nowhere`);
      assert.equal(d.container.innerHTML.includes("undefined"), false, `${name} ${i}: something was not given and was written out`); assert.equal(d.container.innerHTML.includes("NaN"), false, `${name} ${i}: a size that is not a number`);
    }
  } finally { deafnessForTest(1); await d.close(); }
});

test("the two switches the whole app may ask for", async () => {
  const d = testDom(); const seen: unknown[] = []; const Ask = () => { seen.push(kit.useCalm(), kit.useDeaf(30)); return null; };
  try { await d.render(h(Ask)); assert.deepEqual(seen.slice(0, 2), [false, true]); } finally { await d.close(); }
});
