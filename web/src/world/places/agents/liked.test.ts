/**
 * A LIKE, AS IT IS DRAWN, in the whole app with a server put together by hand.
 *
 * What may never happen to a like behind the page (an agent reading one, a count that travels with the posts) is held in
 * lib/like-fence.test.ts. This is the half that a reader sees. All of it was wrong once: a heart inside another button,
 * which the browser tears out of the page; two copies of one post, one of them liked and the other not; a nought for a
 * number that nobody had read; and somebody who had just signed in being sent to sign in because our own store was down.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createElement as h } from "react";
import { json, NOW, open, PEPE, sec } from "../../stand-in";
import { testDom } from "@/terminal/test-dom";
import { tap } from "../../kit/test-hand";
import type { NewsRow } from "../../logic/news-rows";
import { keptLook } from "../../look";
import { NewsLine } from "./newsrow";

const post = (name: string, minutes: number, o: Record<string, unknown> = {}) => { const at = sec(NOW) - minutes * 60; return { name, slug: name.toLowerCase(), handle: null, handleVerified: false, head: "buy FROG", action: "buy", symbol: "FROG", displayName: "Frog", token: PEPE, paper: false, sizeUsdg: null, outcome: "landed", outcomeText: "bought", shadow: false, reason: `${name} saw buyers come back.`, post: null, said: 1, at, firstAt: at, unchangedSince: at, entryPriceUsd: null, realizedPct: null, realizedUsd: null, markUsd: null, mcapUsd: null, trencher: false, postId: `${name.toLowerCase().charCodeAt(0).toString(16).repeat(16)}`, moreNames: false, ...o }; };
type Page = Awaited<ReturnType<typeof open>>;
const flames = (p: Page) => [...p.container.querySelectorAll<HTMLElement>(".ag-flame")];
/** A control inside a control is not a page: the browser takes the inner one out, and what a touch then does is anybody's guess. */
const nested = (p: { container: Element }) => ["button", "a", "[role=button]"].flatMap((out) => ["button", "a", "[role=button]"].map((within) => `${out} ${within}`)).flatMap((q) => [...p.container.querySelectorAll(q)].map((e) => e.outerHTML.slice(0, 120)));

describe("the flame beside a post, while our store of likes is down", () => {
  it("is there for a post that can be liked, says no number, and never sends somebody to sign in who is signed in", async () => {
    const p = await open("/feed", { answer: (url) => { const path = url.replace(/^https:\/\/app\.example\.test/, ""); return path === "/api/theses" ? json({ source: "db", theses: [post("Wren", 4), post("Tuck", 9, { postId: null })], tradesComplete: true }) : path === "/api/like-counts" ? json({ counts: {}, read: false }) : path === "/api/likes" ? json({ liked: [], signedIn: true, read: false }) : null; } });
    try {
      assert.match(p.hill(), /Wren bought Frog/); assert.match(p.hill(), /Tuck bought Frog/);
      const all = flames(p); assert.equal(all.length, 1, "a post without a number of its own cannot be liked, so nothing pretends that it can"); assert.match(all[0]!.closest("li")!.textContent!, /Wren/);
      assert.deepEqual(nested(p), []);
      assert.equal(all[0]!.textContent, "", "a nought would be a claim about the post"); assert.doesNotMatch(all[0]!.getAttribute("aria-label")!, /\d/);
      await p.tap(all[0]!.getAttribute("aria-label")!);
      const line = flames(p)[0]!.closest("li")!; assert.match(line.textContent!, /Likes could not be loaded just now\./); assert.equal(line.querySelector('a[href^="/create"]'), null); assert.doesNotMatch(line.textContent!, /connect|sign in/i); assert.deepEqual(p.asked(), [], "and nothing was sent");
      // One store for the whole page, however many places draw from it: two of them gave two answers about one post.
      await p.go("/a/wren"); await p.go("/feed"); for (const route of ["/api/like-counts", "/api/likes"]) assert.equal(p.sent.filter((s) => s.url.endsWith(route)).length, 1, route);
    } finally { await p.done(); }
  });
});

describe("the number beside it", () => {
  const row = (count: number | null) => ({ kind: "idea", id: "x", people: [{ slug: "wren", name: "Wren", owner: null }], who: "Wren", verb: "says", what: null, last: null, turnedBack: null, words: "Buyers came back.", wordsBy: "Wren", own: true, when: "4 min ago", since: null, why: null, sizeUsd: null, mentions: [], practice: false, landed: false, fresh: false, like: { postId: "77", count, mine: false } }) as unknown as NewsRow;
  for (const [count, shown, heard] of [[3, "3", /3/], [1, "1", /1/], [0, "", null], [null, "", null]] as const) it(count === null ? "is not there when nobody read it" : `for ${count}`, async () => {
    const page = testDom(), sent: [string, boolean][] = [];
    try {
      await page.render(h("ol", null, h(NewsLine, { row: row(count), faceOf: (slug: string) => keptLook(null, slug), mine: null, onLike: (id: string, on: boolean) => { sent.push([id, on]); }, likeWords: "" })));
      const flame = page.container.querySelector<HTMLElement>(".ag-flame")!; assert.equal(flame.textContent, shown); if (heard) assert.match(flame.getAttribute("aria-label")!, heard);
      assert.deepEqual(nested(page), []); await tap(page.dom, flame); assert.deepEqual(sent, [["77", true]]);
    } finally { await page.close(); }
  });
});
