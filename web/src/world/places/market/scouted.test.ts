/**
 * WHAT SOMEBODY READS WHO MAY NOT SEE THE SCOUT'S WORK.
 *
 * The lock is the server's and is proven there (app/api/alpha/gate.test.ts): the research never leaves it. What a locked
 * reader does get is the size of the thing and the price of entry, and three different reasons, because "connect", "hold
 * some" and "we could not check" have three different next steps and only two of them are about the reader.
 */
import { json, open } from "../../stand-in";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import type { DiscoveryRow } from "@/lib/read-discoveries";
import { MARKET } from "./words";
import { SCOUT } from "./words-scout";

type Page = Awaited<ReturnType<typeof open>>;
const TOKEN = "0x0a1b2c3d4e5f60718293a4b5c6d7e8f901234567";
/** What the route answers for whoever may not see it. The price is a number that nobody would type. */
const shut = (over: Record<string, unknown> = {}) => ({ locked: true, why: "balance", picks: 3, passed: 21, need: { tokens: 123_456, name: "Merryman", emoji: "", perks: [] }, token: { symbol: "MERRYMEN", address: TOKEN }, ...over });
/** And for whoever may. */
const desk = (over: Record<string, unknown> = {}) => ({ locked: false, tier: null, fetchedAt: 1_799_845_000, picks: [], passed: [], verdictsWhy: null, researched: true, truncated: false, degraded: false, indexUnreachable: false, ...over });
async function on(body: unknown, look: (p: Page, asked: () => number) => void | Promise<void>, status = 200) {
  const p = await open("/alpha", { answer: (url) => (url.includes("/api/alpha") ? json(body, status) : null) });
  try { await look(p, () => p.sent.filter((s) => s.url.includes("/api/alpha")).length); } finally { await p.done(); }
}
const says = (p: Page, ...words: string[]) => { for (const w of words) assert.ok(p.hill().includes(w), `"${w}" is not in: ${p.hill()}`); };
const never = (p: Page, ...words: (string | RegExp)[]) => { for (const w of words) assert.ok(typeof w === "string" ? !p.hill().includes(w) : !w.test(p.hill()), `${String(w)} is in: ${p.hill()}`); };

/**
 * THE ADVERTISEMENT, WHICH IS THE ONLY THING A LOCKED READER GETS.
 *
 * The route sends `picks` and `passed` so somebody deciding whether to buy that many tokens can see how much is behind the
 * lock. A polish pass once replaced them with a static list of what is in there, which describes the shelf without saying
 * whether anything is on it, and asks for the tokens on trust.
 */
describe("the locked page says how much is behind the lock", () => {
  it("SAYS THE COUNTS THE ROUTE SENDS", async () => {
    await on(shut(), (p) => says(p, "The scout has read 24 coins. It likes 3 of them."));
    await on(shut({ picks: 0, passed: 2 }), (p) => says(p, "The scout has read 2 coins. It likes none of them."));
    await on(shut({ picks: 1, passed: 0 }), (p) => says(p, "The scout has read one coin. It likes it."));
  });
  it("and the price of entry, from the tier rather than typed", async () => {
    // WHAT MATTERS IS THE SOURCE. The threshold has to come off the wire: a number typed into the copy goes stale the day
    // the tier moves, and this page is asking somebody to buy against it.
    await on(shut(), (p) => { says(p, "123,456", SCOUT.together); never(p, "100,000"); assert.equal(p.find(SCOUT.token)?.getAttribute("href"), `/t/${TOKEN}`, "and the coin itself is one touch away, by its address"); });
    const page = readFileSync(new URL("./Scouted.tsx", import.meta.url), "utf8");
    for (const said of [page, ...Object.values(SCOUT)]) assert.doesNotMatch(said, /100[,._ ]?000/, "the threshold must not be written into the copy");
  });
  it("AND SAYS NO NUMBER RATHER THAN ADVERTISING AN EMPTY DESK", () => on(shut({ picks: 0, passed: 0 }), (p) => {
    // 0 read is a true fact that sounds like a broken product, and the scout is off by default on a fresh deploy: so the
    // honest thing to say about a desk nobody has worked at is what the scout does, not a nought.
    says(p, SCOUT.idle, "123,456"); never(p, /\b0\b/, SCOUT.likesNone, /has read/);
  }));
});

describe("three reasons, each with its own way on", () => {
  it("not connected: connecting comes first, and nothing is said about what they hold", () => on(shut({ why: "sign-in" }), (p) => { says(p, SCOUT.signIn); never(p, SCOUT.less, SCOUT.unread); assert.equal(p.find(SCOUT.connect)?.getAttribute("href"), "/create"); }));
  it("holding less: it says so, and looks again when they ask", () => on(shut(), async (p, asked) => { says(p, SCOUT.less); never(p, SCOUT.unread, SCOUT.signIn); const before = asked(); await p.tap(SCOUT.look); assert.equal(asked(), before + 1); says(p, SCOUT.lessStill); }));
  it("OUR OWN FAILURE IS NEVER SAID AS 'YOURS HOLD LESS THAN THAT'", async () => {
    // The one that costs a reader money: told they hold too little, they go and buy more to fix a problem that is ours.
    await on(shut({ why: "unreachable" }), async (p, asked) => { says(p, SCOUT.unread); never(p, SCOUT.less, SCOUT.lessStill); const before = asked(); await p.tap(SCOUT.again); assert.equal(asked(), before + 1); });
    await on({ error: "down" }, (p) => { says(p, SCOUT.failed); never(p, SCOUT.less, SCOUT.idle, SCOUT.nonePicked, /\d/); }, 503);
  });
});

describe("behind the lock", () => {
  const tape = { buys: null, sells: null, buyers: null, sellers: null, volumeUsd: null, changePct: null };
  const coin = (n: number, over: Partial<DiscoveryRow> = {}) => ({ token: `0x${String(n).repeat(40)}`, name: `Coin${n}`, venue: "uniswap", priceUsd: 0.002, reserveUsd: 90_000, fdvUsd: 2_000_000, volume24hUsd: 50_000, change24hPct: 12, buyers24h: 80, ageDays: 4, graduated: true, onCurve: false, verdict: null, buckets: { m5: tape, h1: tape, h6: tape, h24: tape }, poolId: `0x${String(n + 1).repeat(40)}`, dex: "uniswap-v3", research: null, ...over });
  it("'looked and liked nothing' and 'could not look' are two answers", async () => {
    await on(desk({ passed: [coin(1)] }), (p) => { says(p, "The scout has read one coin.", SCOUT.likesNot, SCOUT.nonePicked, SCOUT.passedOne); never(p, SCOUT.modelFailed, SCOUT.noModel); });
    await on(desk({ verdictsWhy: "model-failed" }), (p) => { says(p, SCOUT.idle, SCOUT.modelFailed); never(p, SCOUT.nonePicked, SCOUT.likesNone); });
    await on(desk({ verdictsWhy: "no-model" }), (p) => { says(p, SCOUT.idle, SCOUT.noModel); never(p, SCOUT.nonePicked, SCOUT.likesNone); });
  });
  it("what failed for all of them is said once for the page, and never as one coin's fault", () => on(desk({ picks: [coin(1, { verdict: { conviction: 4, reason: "Real sellers and a pool that holds." } }), coin(2, { verdict: { conviction: 2, reason: "Young, but it trades." } })], indexUnreachable: true, researched: false }), (p) => {
    says(p, "Real sellers and a pool that holds.", "Young, but it trades."); for (const once of [SCOUT.noIndex, SCOUT.noSites]) assert.equal(p.hill().split(once).length, 2, once);
  }));
  it("a coin still on its curve says so, and no pool is claimed for it", () => on(desk({ picks: [coin(3, { onCurve: true, graduated: false, reserveUsd: 4_100, verdict: { conviction: 3, reason: "Early, and it shows." } })] }), (p) => { assert.match(p.hill(), new RegExp(MARKET.curve.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i")); never(p, "$4.1K", "$4,100", "4.1"); }));
});
