import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { hereOf } from "../../logic/place";
import { keepAgentsWord, lastAgentsWord, LAST_WORD_KEY, WORD_HREF } from "./last-word";

const box = new Map<string, string>();
const store = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v) };
const set = (s: unknown) => Object.defineProperty(globalThis, "localStorage", { value: s, configurable: true });
afterEach(() => { box.clear(); set(store); });

test("the word opened last is opened again, and only one of ours", () => {
  set(store); assert.equal(lastAgentsWord(), "talk");
  keepAgentsWord("ranking"); assert.equal(box.get(LAST_WORD_KEY), "ranking"); assert.equal(lastAgentsWord(), "ranking");
  box.set(LAST_WORD_KEY, "now"); assert.equal(lastAgentsWord(), "now", "another tab of this device chose");
  box.set(LAST_WORD_KEY, "javascript:alert(1)"); assert.equal(WORD_HREF[lastAgentsWord()].startsWith("/"), true, "whatever lies in the store, it leads to one of our own pages");
});
test("a browser that keeps nothing remembers for this visit", () => {
  set({ getItem() { throw new Error("no"); }, setItem() { throw new Error("no"); } }); keepAgentsWord("now"); assert.equal(lastAgentsWord(), "now");
});
test("each word leads to its own page", () => { for (const [word, href] of Object.entries(WORD_HREF)) { const [path, hash] = href.split("#"), h = hereOf(path!, hash ? `#${hash}` : ""); assert.deepEqual([h.place, h.page], ["agents", word]); } });
