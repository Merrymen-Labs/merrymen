/** WHO IS COUNTED, AND AS WHOM: what a visitor writes changes nothing, and nobody uses up what belongs to somebody else. */
import assert from "node:assert/strict";
import { after, before, beforeEach, mock, test } from "node:test";
import { openTestInstall, OWNER_A, OWNER_B, type TestInstall } from "./route-testing";
import { steadyPace, visitorAddress } from "./pace";
import { SLOW_ORDER, SLOW_PAGE } from "./pace-words";
import { perRouteLimiter } from "./route-guard";

let it: TestInstall, warned: string[] = [];
before(async () => { it = await openTestInstall(); mock.method(console, "warn", (...a: unknown[]) => { warned.push(a.map(String).join(" ")); }); });
beforeEach(() => { it.hosted(true); warned = []; });
after(() => { mock.restoreAll(); it.close(); });

const from = (headers: Record<string, string>) => visitorAddress({ headers: new Headers(headers) });
const by = (address: string | null, as: `0x${string}` | null = null) => it.request("/api/x", as, address ? { headers: { "x-real-ip": address } } : {});
/** How many of `n` go through. */
const through = (pace: ReturnType<typeof steadyPace>, req: () => Request, n: number) => Array.from({ length: n }, () => pace(req())).filter((r) => r === null).length;

test("the address is the one the proxy saw, whatever stands before it", () => {
  assert.equal(from({ "x-real-ip": "203.0.113.7", "x-forwarded-for": "10.0.0.1, 198.51.100.2" }), "203.0.113.7");
  assert.equal(from({ "x-forwarded-for": "1.2.3.4, 5.6.7.8, 198.51.100.2" }), "198.51.100.2", "only the last one was written by the proxy");
  for (const none of [{}, { "x-real-ip": "" }, { "x-real-ip": "me" }, { "x-forwarded-for": "1.2.3.4, me" }, { "x-real-ip": "203.0.113.7:4711" }]) assert.equal(from(none as Record<string, string>), null, JSON.stringify(none));
});

test("whoever has IPv6 is one visitor on all their addresses, and an IPv4 inside one is that IPv4", () => {
  const home = from({ "x-real-ip": "2001:db8:12:34::1" }); assert.equal(home, "2001:db8:12:34::/64");
  for (const same of ["2001:db8:12:34:ffff:1:2:3", "2001:0DB8:0012:0034::9", "2001:db8:12:34:0:0:1.2.3.4"]) assert.equal(from({ "x-real-ip": same }), home, same);
  for (const [other, is] of [["2001:db8:12:35::1", "2001:db8:12:35::/64"], ["2001:db8::1", "2001:db8:0:0::/64"], ["::1", "0:0:0:0::/64"], ["fe80::1%en0", "fe80:0:0:0::/64"], ["2001:db8:1:2:3:4:5:6", "2001:db8:1:2::/64"]] as const) assert.equal(from({ "x-real-ip": other }), is, other);
  assert.equal(from({ "x-real-ip": "::ffff:203.0.113.7" }), "203.0.113.7");
});

test("an owner is counted as themselves wherever they come from, and a visitor by where they come from", () => {
  const pace = steadyPace({ owner: 3, address: 5 });
  assert.equal(through(pace, () => by("203.0.113.7"), 9), 5);
  assert.equal(through(pace, () => by("203.0.113.7", OWNER_A), 2), 2, "the visitors behind the same address do not use up an owner's");
  assert.equal(through(pace, () => by("198.51.100.2", OWNER_A), 9), 1, "and moving to another address gives an owner no more");
  assert.equal(through(pace, () => by("203.0.113.7", OWNER_B), 9), 3);
  assert.equal(through(pace, () => by("198.51.100.2"), 9), 5);
});

test("what a visitor writes into their request counts them no differently", () => {
  const pace = steadyPace({ owner: 3, address: 4 }); let n = 0;
  const req = () => it.request("/api/x", null, { headers: { "x-forwarded-for": `10.0.0.${++n}, 203.0.113.7`, "x-client-ip": `10.1.0.${n}`, forwarded: `for=10.2.0.${n}`, "cf-connecting-ip": `10.3.0.${n}`, cookie: `mm_session=made-up-${n}` } });
  assert.equal(through(pace, req, 12), 4);
});

test("the answer says what to do and when, and nobody keeps it", async () => {
  let t = 1_000_000; const pace = steadyPace({ owner: 1, words: SLOW_ORDER }, () => t); assert.equal(pace(by(null, OWNER_A)), null); t += 12_000;
  const slow = pace(by(null, OWNER_A))!; assert.equal(slow.status, 429); assert.equal(slow.headers.get("retry-after"), "48"); assert.equal(slow.headers.get("cache-control"), "private, no-store"); assert.deepEqual(await slow.json(), { error: SLOW_ORDER, code: "slow-down" });
  t += 48_001; assert.equal(pace(by(null, OWNER_A)), null, "a minute later it is as it was");
  const other = steadyPace({ owner: 1 }); other(by(null, OWNER_A)); assert.equal(((await other(by(null, OWNER_A))!.json()) as { error: string }).error, SLOW_PAGE);
});

test("where the proxy names no address, visitors are not made into one person: nobody is refused, and it is said once", () => {
  const pace = steadyPace({ owner: 2, address: 2 }); assert.equal(through(pace, () => by(null), 50), 50); assert.equal(warned.filter((w) => w.includes("[pace]")).length, 1);
  assert.equal(through(pace, () => by(null, OWNER_A), 9), 2, "an owner needs none");
});

test("on an owner's own machine there is one person, signed in or not", () => { it.hosted(false); const pace = steadyPace({ owner: 3, address: 50 }); assert.equal(through(pace, () => by(null), 2), 2); assert.equal(through(pace, () => by("203.0.113.7", OWNER_A), 9), 1); });

test("letting go of those who went away forgets nobody who is still here", () => {
  let t = 1_000_000; const take = perRouteLimiter(1, () => t); for (let i = 0; i <= 10_000; i++) take(`gone-${i}`);
  t += 50_000; assert.deepEqual(take("here"), { ok: true }); t += 15_000; assert.deepEqual(take("new"), { ok: true });
  assert.deepEqual(take("here"), { ok: false, retryAfterSec: 45 }); assert.deepEqual(take("gone-7"), { ok: true });
});
