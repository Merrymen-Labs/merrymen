/** What the owner's agent wears is one answer in the whole app, also when the network is slow or says no. */
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import "../kit/test-window";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { lookOf, type Look } from "../look";
import { draftLook, keepDraft, useDraftLook, useMyLook, type MyLook } from "./looks";

const A = "0xaaaa", kept = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k), clear: () => kept.clear() } });
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const wait = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
let roots: Root[] = [], asked: { url: string; method: string; answer: (body: unknown, ok?: boolean) => void }[] = [];
const real = globalThis.fetch;
beforeEach(() => { localStorage.clear(); asked = []; globalThis.fetch = ((url: string, init?: RequestInit) => new Promise((res) => asked.push({ url, method: init?.method ?? "GET", answer: (body, ok = true) => res(new Response(JSON.stringify(body), { status: ok ? 200 : 500 })) }))) as typeof fetch; });
afterEach(async () => { await act(async () => { for (const r of roots) r.unmount(); }); roots = []; globalThis.fetch = real; });
async function two(seed: string) {
  const got: { one?: MyLook; two?: MyLook } = {}, One = () => { got.one = useMyLook(seed, "0xowner"); return null; }, Two = () => { got.two = useMyLook(seed, "0xowner"); return null; };
  for (const C of [One, Two]) { const r = createRoot(document.createElement("div")); roots.push(r); await act(async () => r.render(createElement(C))); } return got;
}

test("what is put on in front of the mirror is worn everywhere at once", async () => {
  const got = await two(A + "1"), grown = lookOf(A + "1"), next = lookOf("somebody else entirely");
  assert.deepEqual(got.one!.look, grown); assert.equal(got.one!.chosen, false);
  let worn: string | null = null; await act(async () => { void got.one!.wear(next).then((w) => { worn = w; }); });
  assert.deepEqual(got.two!.look, next, "the one on Home changed with it"); assert.equal(got.two!.chosen, true);
  asked.find((q) => q.method === "PUT")!.answer({}); await wait(); assert.equal(worn, "server"); assert.deepEqual(got.two!.look, next);
});
test("an answer that was asked for before that does not undress anybody", async () => {
  const got = await two(A + "2"), next = lookOf("a new coat"), before = lookOf("an old coat"), gets = asked.filter((q) => q.method === "GET");
  await act(async () => { void got.one!.wear(next); }); await act(async () => { for (const g of gets) g.answer({ look: before }); }); await wait();
  assert.deepEqual(got.two!.look, next); asked.find((q) => q.method === "PUT")!.answer({}); await wait(); assert.deepEqual(got.one!.look, next);
});
test("where the server says no it is still worn here, and says so", async () => {
  const got = await two(A + "3"), next = lookOf("only here"); let worn: string | null = null; await act(async () => { void got.one!.wear(next).then((w) => { worn = w; }); });
  asked.find((q) => q.method === "PUT")!.answer({}, false); await wait(); assert.equal(worn, "here"); assert.deepEqual(got.two!.look, next);
});
test("what the server keeps is worn by all of them", async () => {
  const got = await two(A + "4"), there = lookOf("kept there"); await act(async () => { asked.find((q) => q.method === "GET")!.answer({ slug: A + "4", look: there }); }); await wait();
  assert.deepEqual(got.one!.look, there); assert.deepEqual(got.two!.look, there);
});
test("the one being made is heard when it changes, and stays the same object when it does not", async () => {
  let seen: Look | null = null, times = 0; const D = () => { seen = useDraftLook(); times++; return null; }, r = createRoot(document.createElement("div")); roots.push(r); await act(async () => r.render(createElement(D)));
  assert.equal(seen, null); const look = lookOf("begun"); await act(async () => keepDraft(look)); assert.deepEqual(seen, look); assert.equal(draftLook(), draftLook()); assert.ok(times < 5);
});
