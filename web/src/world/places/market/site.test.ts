import assert from "node:assert/strict";
import test from "node:test";
import type { Research } from "../../logic/useAlpha";
import type { Say } from "../../words";
import { siteSaid } from "./site";
import { SCOUT } from "./words-scout";

const say = ((key: keyof typeof SCOUT, vars: Record<string, string | number> = {}) => SCOUT[key].replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k]))) as Say<typeof SCOUT>;
const site = (over: Partial<Research>): Research => ({ publishedNothing: null, siteReachable: null, siteNamesContract: null, siteHypeWords: null, siteOutboundDomains: null, ...over }) as Research;

test("nobody looked, and nothing was published, are two things", () => {
  assert.equal(siteSaid(null, say), null); assert.equal(siteSaid(site({}), say), null); assert.equal(siteSaid(site({ publishedNothing: true }), say), "Its makers published nothing."); assert.equal(siteSaid(site({ siteReachable: false }), say), "Its website is down.");
});
test("only what was counted is said, and a nought is a count", () => {
  assert.equal(siteSaid(site({ siteReachable: true }), say), "Its website is up.");
  assert.equal(siteSaid(site({ siteReachable: true, siteNamesContract: true, siteHypeWords: 2, siteOutboundDomains: 5 }), say), "Its website is up. It names this coin's address, makes 2 loud promises and links to 5 other websites.");
  assert.equal(siteSaid(site({ siteReachable: true, siteNamesContract: false, siteHypeWords: 0 }), say), "Its website is up. It never names this coin's address and makes no loud promises.");
  assert.equal(siteSaid(site({ siteReachable: true, siteOutboundDomains: 1 }), say), "Its website is up. It links to one other website.");
});
