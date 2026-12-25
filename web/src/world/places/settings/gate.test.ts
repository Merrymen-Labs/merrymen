/**
 * REAL MONEY IN THE TENT, from the answers of the two routes to what stands under the locks. The switch is the owner's,
 * and whether it opens anything may be Merrymen's: both come from where the rest of the app reads them, and the words are
 * the ones held in `lib/live-trading-words.ts`.
 */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { getSettingsStore } from "@merrymen/settings-store";
import { liveTradingWords, type LiveHold } from "@/lib/live-trading-words";
import { openTestInstall, OWNER_A, type TestInstall } from "@/lib/route-testing";
import { open, type Server } from "../../stand-in";
import { sayOf } from "../../words";
import { SETTINGS } from "./words";

const say = sayOf(SETTINGS); let install: TestInstall, route: { GET: (r: Request) => Promise<Response> };
before(async () => { install = await openTestInstall(); route = await import("@/app/api/settings/route"); }); after(() => install.close());

/** The page, for an owner who kept these settings and whose worker says this. */
async function gate(kept: Record<string, unknown>, status: Record<string, unknown> | null, look: (text: string, bow: HTMLElement | null) => void) {
  await getSettingsStore("spot").put(OWNER_A, kept);
  const server: Server = { session: { hosted: true, address: OWNER_A }, status, answer: (url, init) => (url === "/api/settings" && (init?.method ?? "GET") === "GET" ? route.GET(install.request(url, OWNER_A)) : null) };
  const p = await open("/settings#real-money", server); try { look(p.text(), p.find(say("real_on"))); } finally { await p.done(); }
}
const HELD = { "real-trading-not-open": "not-open", "rollout-hold": "orders-held", "sells-only": "sells-only" } as const satisfies Record<string, LiveHold>;
/** The two locks, as they are read out. */
const locks = (his: "real_open" | "real_shut", theirs: "real_open" | "real_shut" | "real_unread") => `${say("real_yours")} ${say(his)}${say("real_theirs")} ${say(theirs)}`;

describe("the lock on real money", () => {
  for (const [rule, hold] of Object.entries(HELD)) it(`${rule}: on, and what that does and does not do yet is said with the worker's own reason`, () => gate({ liveTradingEnabled: true }, { mode: rule === "sells-only" ? "live" : "idle", liveBlocker: rule }, (text) => {
    const w = liveTradingWords(true, hold); assert.ok(text.includes(w.state), text); assert.ok(text.includes(w.hint), text); assert.ok(text.includes(locks("real_open", "real_shut")), text); if (hold !== "sells-only") assert.doesNotMatch(text, /real orders, real money/);
  }));
  it("open on both sides: real orders and real money, in as many words", () => gate({ liveTradingEnabled: true }, { mode: "live", liveBlocker: null }, (text) => { const w = liveTradingWords(true, null); assert.ok(text.includes(w.state), text); assert.ok(text.includes(w.hint), text); assert.ok(text.includes(locks("real_open", "real_open")), text); }));
  it("shut: everything that turning it means stands there before the bow", () => gate({}, { mode: "paper", liveBlocker: "live-not-enabled" }, (text, bow) => {
    const w = liveTradingWords(false, null); assert.ok(bow, "it can be opened here"); for (const part of [w.state, w.hint, `${w.beforeSave.lead} ${w.beforeSave.rest}`]) assert.ok(text.includes(part), part); assert.ok(text.indexOf(w.beforeSave.lead) < text.indexOf(say("real_on"))); assert.ok(text.includes(locks("real_shut", "real_open")), text);
  }));
  it("with practice off as well it is not called practising", () => gate({ paperTradingEnabled: false }, { mode: "idle", liveBlocker: "live-not-enabled" }, (text) => { assert.ok(text.includes(liveTradingWords(false, null, false).state), text); assert.doesNotMatch(text, /practising|simulated/i); }));
});
