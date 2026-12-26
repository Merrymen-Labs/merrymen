/** After a signature people go back to where they were asked for it, and to nowhere that somebody else wrote down. */
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { signedFrom, signingFrom } from "./signed-from";

const kept = new Map<string, string>(), KEY = "merrymen:signing-from", T = 1_800_000_000_000;
beforeEach(() => { kept.clear(); Object.assign(globalThis, { sessionStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) } }); });

describe("where somebody stood when they went to sign", () => {
  it("is where they are sent back to, for an hour", () => {
    assert.equal(signedFrom(T), null, "nobody went anywhere");
    signingFrom("/home#wants", T); assert.equal(signedFrom(T + 5 * 60_000), "/home#wants"); assert.equal(signedFrom(T + 61 * 60_000), null, "that was another visit"); assert.equal(signedFrom(T - 1), null, "a clock that went back proves nothing");
    signingFrom("/t/0x12ab00000000000000000000000000000000ef00", T); assert.equal(signedFrom(T), "/t/0x12ab00000000000000000000000000000000ef00");
  });
  it("is nothing worth saying when it was Home itself, or the permission's own page", () => {
    for (const p of ["/home", "/home/", "/home?x=1", "/grant", "/grant#resign", "/grant?chain=4663#resign", "/grant#limits"]) { signingFrom(p, T); assert.equal(signedFrom(T), null, p); }
  });
  it("is one of our own pages or nothing, whatever stands there", () => {
    for (const href of ["https://evil.test/home#wants", "//evil.test/home", "/\\evil.test", "javascript:alert(1)", "/api/grants", "", 7, null, { a: 1 }]) { kept.set(KEY, JSON.stringify({ href, at: T })); assert.equal(signedFrom(T), null, String(href)); }
    for (const raw of ["", "{", "null", "[]", '{"href":"/home#wants"}', '{"href":"/home#wants","at":"now"}']) { kept.set(KEY, raw); assert.equal(signedFrom(T), null, raw); }
  });
  it("and a browser that keeps nothing breaks nothing", () => {
    Object.assign(globalThis, { sessionStorage: { getItem() { throw new Error("no"); }, setItem() { throw new Error("no"); } } }); signingFrom("/home#wants", T); assert.equal(signedFrom(T), null);
  });
});
