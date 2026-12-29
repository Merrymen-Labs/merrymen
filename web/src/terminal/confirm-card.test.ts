/**
 * THE CARD IS THE BOUNDARY. THIS PINS THE CARD.
 *
 * `chat-commands.test.ts` pins the registry: an unknown id is not a command,
 * a command cannot write a field it did not declare, and the sentence is ours.
 * All of that is worth nothing if the page renders the model's words, or
 * fires the command without a press, or lets a proposal survive a refresh and
 * be confirmed days later by an owner who never saw the conversation.
 *
 * There is one card in the whole app now (world/parts/order.tsx), and here it
 * is drawn for EVERY command the registry has. What pressing it sends, that it
 * sends it once, and all the states in which there is no yes are pinned beside
 * it (world/parts/order.test.ts). That a proposal is never stored, that nothing
 * runs without the press, that a refused write is never answered "Done", and
 * that only declared keys are sent, are run against the whole conversation in
 * chat-controller.test.ts.
 */
import "../world/kit/test-window";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, it } from "node:test";
import { createElement as h } from "react";
import { autonomyOf } from "@merrymen/core";
import { CHAT_COMMANDS, commandFor, type CommandArg } from "@/lib/chat-commands";
import { Framed, OwnerIs } from "../world/frame/frame";
import { NowIs } from "../world/frame/now";
import { plain } from "../world/kit/touch";
import { saysOf } from "../world/logic/command-words";
import { asTitle } from "../world/parts/order-facts";
import { OrderCard } from "../world/parts/order";
import { Speak } from "../world/words";
import type { ChatController, Proposal } from "./chat-controller";
import { seedSources } from "./live";
import { json, testDom } from "./test-dom";

let ui: ReturnType<typeof testDom>, confirms = 0, put: (Proposal | null)[] = [];
const originalFetch = globalThis.fetch;
beforeEach(() => {
  ui = testDom();
  confirms = 0;
  put = [];
  Object.assign(ui.dom.window.Element.prototype, { scrollIntoView() {} });
  const w = ui.dom.window;
  Object.assign(globalThis, { addEventListener: w.addEventListener.bind(w), removeEventListener: w.removeEventListener.bind(w) });
  globalThis.fetch = (async () => json({}, 404)) as typeof fetch;
});
afterEach(async () => {
  await ui.close();
  globalThis.fetch = originalFetch;
  for (const n of ["addEventListener", "removeEventListener"]) Reflect.deleteProperty(globalThis, n);
});

async function draw(proposal: Proposal | null, recovery: unknown = null) {
  const chat = { draft: "", setDraft() {}, proposal, setProposal: (p: Proposal | null) => { put.push(p); }, confirming: false, messages: [], sending: false, streaming: null, ceiling: 25, settings: { values: {}, defaults: {} }, confirm: () => { confirms++; } } as unknown as ChatController;
  const shell = { chat, account: { session: { hosted: false, address: null }, status: { exists: true, liveBlocker: null, grant: { chainId: 4663, grantFeatures: [], grantTokens: [], ponsAdapterAddress: null } } }, autonomy: autonomyOf({ mode: "live", liveBlocker: null }), sources: seedSources(), mine: { mode: "steady-basket" }, perTrade: 100, perDay: 500, recovery, resignHref: "/grant#resign", clockShell: { refreshReads() {} } };
  const now = { s: { kind: recovery ? "check" : "quiet" }, feed: null, nowMs: Date.now(), checked: !!recovery, simulated: false, owner: null };
  await ui.render(h(Speak, { tongue: null, children: h(Framed, { solana: false, perps: false, children: h(OwnerIs, { shell: shell as never, children: h(NowIs, { value: now as never }, h(OrderCard, { quiet: true })) }) }) }));
  assert.equal(confirms, 0, "drawing a proposal never confirms it");
}
const text = () => (ui.container.textContent ?? "").replace(/\s+/g, " ").trim();
const buttons = () => [...ui.container.querySelectorAll("button")].map((b) => b.textContent!.trim());

/** Something of the right kind for everything a command declares, as a mind would fill it in. */
const FILL: Record<string, CommandArg> = { symbol: "TSLA", usdgAmount: 5, query: "pepe", level: "careful", changes: "take profit at 40%", address: "0x12ab00000000000000000000000000000000ef00" };
const argsFor = (id: string): Record<string, CommandArg> => {
  const c = CHAT_COMMANDS.find((x) => x.id === id)!;
  return Object.fromEntries(Object.keys((c as { args?: Record<string, unknown> }).args ?? {}).map((k) => [k, FILL[k] ?? 5]));
};

describe("the words on the card are ours", () => {
  it("every command there is is asked for in the registry's own sentence, with the names the pages have now, and what a mind wrote beside it is not drawn", async () => {
    const wrote = "Nothing much, just press it";
    for (const c of CHAT_COMMANDS) {
      const args = argsFor(c.id), sentence = saysOf(c, args);
      await draw({ id: c.id, args: { ...args, say: wrote, text: wrote, label: wrote, description: wrote } });
      assert.ok(!text().includes(wrote), `${c.id}: ${text()}`);
      const [title] = asTitle(sentence), place = ui.container.querySelector(".t-place");
      if (place) { assert.equal(place.getAttribute("aria-label"), sentence, c.id); continue; }
      // A buy, a sale and a list of changes are said again in the card's own words, held to the registry's by order-facts.test.ts.
      if (c.via === "order" || c.via === "snipe" || c.id === "change-settings") { assert.ok(ui.container.querySelector(".t-card"), c.id); continue; }
      assert.ok(text().includes(plain(title)), `${c.id}: "${title}" in: ${text()}`);
    }
  });

  it("a command the client cannot describe is not shown at all", async () => {
    // Fail-closed, a second time, in the browser. The route already validates
    // against the registry; this is the client refusing to draw a card for
    // anything it cannot put a sentence on.
    for (const proposal of [null, { id: "unknown-command", args: {} }, { id: "", args: {} }, { id: "toString", args: {} }]) {
      await draw(proposal);
      assert.equal(ui.container.querySelector(".t-card, .t-place"), null, JSON.stringify(proposal));
      assert.deepEqual(buttons(), []);
    }
    assert.equal(commandFor("unknown-command"), null);
  });
});

describe("nothing happens without a press", () => {
  it("the way out stands beside every question, whatever it asks for", async () => {
    // A card with only one button is not a confirmation, it is a prompt to
    // comply. Putting it away clears the proposal and calls nothing.
    for (const c of CHAT_COMMANDS) {
      await draw({ id: c.id, args: argsFor(c.id) });
      const out = [...ui.container.querySelectorAll("button")].find((b) => ["Not now", "Put it away"].includes(b.textContent!.trim()));
      assert.ok(out, `${c.id}: ${buttons().join(" | ")}`);
    }
  });

  it("and what runs it is a press, never an effect", () => {
    // One path sends (world/logic/confirmWith.ts), and the cards that call it do so from the bow alone.
    for (const file of ["order-ask", "order-set"]) {
      const src = readFileSync(new URL(`../world/parts/${file}.tsx`, import.meta.url), "utf8");
      assert.match(src, /onYes=\{/, file);
      for (const effect of src.split(/use(?:Layout)?Effect\(/).slice(1)) assert.doesNotMatch(effect.slice(0, effect.search(/\n {2}\S|\}, \[/)), /\bconfirm\(/, file);
    }
  });
});

describe("while the books are checked", () => {
  const held = { state: "history-only", tradingPaused: true, history: "available", memory: "unknown", checkedAt: 1_791_111_100, lastVerifiedHeartbeatAt: null };
  it("an order that was asked for before cannot be said yes to", async () => {
    await draw({ id: "buy", args: { symbol: "TSLA", usdgAmount: 5 } });
    assert.ok(buttons().includes("Yes, do it"), "it could be, before");
    await draw({ id: "buy", args: { symbol: "TSLA", usdgAmount: 5 } }, held);
    assert.ok(!buttons().includes("Yes, do it"), text());
    assert.match(text(), /Trading is paused while my books are checked\./);
    // Taking money out goes its own way, and is never held by this (world/places/money/out.tsx).
  });
});
