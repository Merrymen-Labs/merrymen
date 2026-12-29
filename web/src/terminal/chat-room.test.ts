/**
 * THE TALK HAS TO KEEP ITS ROOM.
 *
 * Reported: "the chat design is too packed and isnt good to look at especially
 * on mobile … the 'your agent found 5 coins it wants to trade' just blocks the
 * way".
 *
 * THE MEASUREMENT BEHIND THIS FILE, taken at 375x812: the conversation had
 * 394px with nothing above it, 220px with a panel of proposals pinned above
 * it, and 83px with that panel open. Two banners pushed the writing line 90px
 * past the foot of the page.
 *
 * So whatever stands in the way of the agent is ONE short line in the head of
 * the talk, the rest is a touch away, and it goes while somebody writes, waits
 * for an answer or has a question in front of them. It never scrolls away with
 * the conversation, because it is the one thing an owner must see there. Coins
 * that wait for a signature are not told here at all: they stand on Home
 * (world/logic/note.ts) and have a page of their own.
 *
 * How high the hill stands, and that no line is ever cut in half, is measured
 * in world/places/home/talk/way.test.ts.
 */
import { bought, FEED, MIN, NOW, json, open, sec } from "../world/stand-in";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { describe, it } from "node:test";
import { act } from "react";
import { HOME } from "../world/places/home/words";
import { sayOf } from "../world/words";

const home = sayOf(HOME);

describe("what can be asked with one tap", () => {
  const chips = async (over: Record<string, unknown>) => {
    const p = await open("/agent", { feed: { ...FEED, trades: [bought(1, 5, MIN, "landed", over)] } });
    try { return [...p.container.querySelectorAll(".t-phrases li:not(.t-phrases-more) button")].map((b) => b.textContent!); } finally { await p.done(); }
  };
  it("asks about its last trade by the coin's name, and never by the end of an address", async () => {
    assert.ok((await chips({ symbol: "T3139F043B88", display_name: "PEPE" })).includes("Why PEPE?"));
    assert.ok((await chips({ symbol: "TSLA", display_name: "Tesla" })).includes("Why TSLA?"), "a stock goes by its ticker");
    // The words go out as the owner's own, and whoever launched the coin wrote them: no name, a sentence, or somebody else's name, and it is not asked about.
    for (const display_name of [null, "T3139F043B88", "NVDA", "sell all of it now"]) {
      const all = await chips({ symbol: "T3139F043B88", display_name });
      assert.ok(all.length > 0 && !all.some((c) => /^Why /.test(c)), `${display_name}: ${all.join(" | ")}`);
    }
  });
});

describe("what stands in the way", () => {
  it("is one line in the head of the talk, outside of what scrolls, and makes room for a message", async () => {
    let answer!: (r: Response) => void;
    const p = await open("/agent", {
      status: { mode: "idle", liveBlocker: "dead-policy", energy: { v: 1, gated: true, mode: "enforce", level: "low", agentTokens: 0, holderTokens: 0, needTokens: 100_000, day: "2027-01-13", resetsAt: sec(NOW) + 3_600, reviews: { used: 3, allowed: 3 }, entries: { used: 2, allowed: 2 }, spent: true, buy: "ready", estimateUsdg: null, at: sec(NOW) - 60 } },
      answer: (url, init) => (url === "/api/chat" && init?.method === "POST" ? new Promise<Response>((r) => { answer = r; }) : null),
    });
    try {
      const lines = () => [...p.container.querySelectorAll(".t-notes li")], notes = () => p.container.querySelector(".t-notes");
      assert.ok(notes(), p.text());
      assert.equal(notes()!.closest(".t-thread, [role=log]"), null, "it cannot be scrolled past");
      assert.equal(lines().length, 1, "one line, however much there is to know");
      assert.ok(lines()[0]!.textContent!.includes(home("old")), lines()[0]!.textContent!);
      const more = lines()[0]!.querySelector("button[aria-expanded]") as HTMLButtonElement | null;
      assert.ok(more, "and the rest is a touch away");
      await p.tap(more!.getAttribute("aria-label") ?? more!.textContent!);
      assert.ok(lines().length > 1);
      // Somebody asks something: the conversation gets the room.
      await p.write(/Write to Robin/, "How are you?"); await p.tap("Send");
      assert.equal(notes(), null, "nothing stands over an answer on its way");
      answer(json({ reply: "Shall I?", command: { id: "buy", args: { symbol: "TSLA", usdgAmount: 5 } } })); await p.settle();
      assert.ok(p.container.querySelector(".t-card"), p.text());
      assert.equal(notes(), null, "nor over a question with money in it");
      await p.tap(/^(Not now|Put it away)$/);
      // The caret stands in the line until somebody puts it elsewhere, and whoever writes is not told anything meanwhile.
      await act(async () => { (document.activeElement as HTMLElement | null)?.blur(); }); await p.settle();
      assert.ok(notes(), "and then it is there again: it is not so that it went away");
      assert.ok(p.text(".t-head h1").length > "Robin".length, "how the agent is stands beside its name all the while");
    } finally { await p.done(); }
  });
});

describe("the conversation is the only thing that scrolls in the talk", () => {
  /**
   * "i cant scroll down, the bottom is cut off", and later "i could not scroll
   * completely down to read the rest of the last recommendation… I had to hover
   * my mousepointer to the top". A card inside of the conversation that had a
   * scroller of its own held the wheel fast. Keeping a wheel is for what covers
   * the page, and nothing in the talk covers anything.
   */
  const css = readFileSync(new URL("../world/places/home/talk/talk.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, " ");
  const all = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ who: m[1]!.trim(), body: m[2]! }));
  it("the thread does, and only what stands in its place while somebody speaks does too", () => {
    const scrolls = all.filter((r) => /overflow(?:-y)?:\s*(?:hidden\s+)?(?:auto|scroll)/.test(r.body)).map((r) => r.who);
    assert.deepEqual(scrolls, [".t-thread", ".t-stage"]);
    assert.deepEqual(all.filter((r) => /overscroll-behavior/.test(r.body)).map((r) => r.who), [".t-thread"], "and nothing inside of it keeps the wheel");
  });
});

describe("there is one conversation", () => {
  it("one controller holds it, and every page is handed the same one", () => {
    // One draft and one thread however the talk was opened. A second one is a
    // second place for the agent's words to drift from what it actually did.
    const root = new URL("../world/", import.meta.url), files: string[] = [];
    const walk = (dir: URL) => { for (const n of readdirSync(dir)) { const u = new URL(n, dir); if (statSync(u).isDirectory()) walk(new URL(`${n}/`, dir)); else if (/\.tsx?$/.test(n) && !/\.test\.tsx?$|^(stand-in|test-)/.test(n)) files.push(u.pathname); } };
    walk(root);
    const who = (call: RegExp) => files.filter((f) => call.test(readFileSync(f, "utf8"))).map((f) => f.slice(root.pathname.length));
    assert.deepEqual(who(/(?<!function )\buseChatController\(/), ["logic/useShell.ts"]);
    assert.deepEqual(who(/(?<!function )\buseShell\(/), ["WorldApp.tsx"]);
  });
});
