/**
 * NOTHING THAT COULD BE SET BEFORE IS LOST. Every setting the server keeps has a line in his tent, an address and a word
 * that finds it, or stands in the list below with the reason why nobody sets it here.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { HOSTED_FORBIDDEN_SETTING_FIELDS, PERPS_SETTING_KEYS, SETTINGS_CATALOG } from "@merrymen/core";
import { SETTINGS } from "./words";
import { APART, SECRETS } from "./keep";
import { ELSEWHERE, find, indexOf, lineForKey } from "./find";
import { hasLine, type House } from "./has";
import { LINE_IDS, LINES, lineHref, lineOf, OLD, openOf, ropeOf, THING_IDS, THINGS, thingHref, type LineId } from "./table";

const say = ((key: string, holes: Record<string, string | number> = {}) => (SETTINGS as Record<string, string>)[key]!.replace(/\{(\w+)\}/g, (_, k: string) => String(holes[k] ?? ""))) as never as Parameters<typeof indexOf>[0];
const everything: House = { hosted: false, fomo: true, fleetOnly: false, perps: true, solana: true, phase: "ready" }, theirs: House = { ...everything, hosted: true };
/** On the hosted service or on a machine of one's own: some lines are only in one of the two. */
const somewhere = (id: LineId) => hasLine(id, everything) || hasLine(id, theirs);

/** The names of all settings, read from the type itself, so that a new one cannot be forgotten. */
const KEYS = (() => {
  const s = readFileSync(new URL("../../../../../packages/core/src/settings.ts", import.meta.url), "utf8"), from = s.indexOf("export interface MerrymenSettings {"); let depth = 0, to = from;
  for (; to < s.length; to++) { if (s[to] === "{") depth++; else if (s[to] === "}" && --depth === 0) break; }
  return [...s.slice(from, to).replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*/g, "").matchAll(/^ {2}(\w+)\??:/gm)].map((m) => m[1]!);
})();
/** What a person never sets on this page, and why. */
const NOT_HERE: Record<string, string> = {
  browserUrl: "the machine's own surroundings", browserToken: "the machine's own surroundings", brainUrl: "the machine's own surroundings", brainToken: "the machine's own surroundings", telegramSettingsAt: "the time of a save, written by the server",
  xHandle: "written by the proof of a name on X", xProof: "written by the proof of a name on X", holderAddress: "written when a wallet is linked", holderProof: "written when a wallet is linked",
  tradeFeeBps: "what Merrymen takes, never a tenant's to write", tradeFeeAddress: "what Merrymen takes, never a tenant's to write", sponsorGasEnabled: "whose money pays for gas, never a tenant's to write", sponsorshipPolicyId: "whose money pays for gas, never a tenant's to write",
  depositScanEnabled: "no page ever had it", perpsControlNonce: "counted by the server", perpsLiveEnabled: "asked for in the Perps hut, with its own consent", perpsLiveConsentVersion: "asked for in the Perps hut", perpsLiveConsentAt: "asked for in the Perps hut", perpsRegionAttested: "asked for in the Perps hut",
};

it("every setting the server keeps has a line here, or a reason", () => {
  assert.ok(KEYS.length > 100, `${KEYS.length} settings read`); const perps = new Set<string>(PERPS_SETTING_KEYS);
  const lost = KEYS.filter((k) => !lineForKey(k) && !(k in NOT_HERE) && !perps.has(k)); assert.deepEqual(lost, []);
  for (const k of Object.keys(NOT_HERE)) { assert.ok(KEYS.includes(k), `${k} is no setting any more`); assert.equal(lineForKey(k), null, `${k} has a line now`); }
});
it("every setting the catalogue knows opens its own line, and the line lies on a thing in the tent", () => {
  for (const e of SETTINGS_CATALOG) { const line = lineForKey(e.key); assert.ok(line, e.key); assert.deepEqual(openOf(lineHref(line).split("#")[1]), { thing: lineOf(line).thing, line, ask: false }, e.key); assert.ok(THING_IDS.includes(lineOf(line).thing)); }
});
it("typing the name a setting had finds it among the first five", () => {
  const index = indexOf(say, somewhere);
  for (const e of SETTINGS_CATALOG) { const line = lineForKey(e.key)!, hits = find(index, e.label).map((h) => h.id); assert.ok(hits.includes(line), `"${e.label}" finds ${hits.join(", ") || "nothing"}, not ${line}`); }
});
it("every line can be found by its own name", () => { const index = indexOf(say, somewhere); assert.deepEqual(LINE_IDS.filter((id) => !somewhere(id)), []); for (const id of LINE_IDS) { const hits = find(index, say(`${id}_n` as never)).map((h) => h.id); assert.ok(hits.includes(id), `"${say(`${id}_n` as never)}" finds ${hits.join(", ") || "nothing"}, not ${id}`); } });
it("what people type finds what they mean", () => {
  const index = indexOf(say, (id) => hasLine(id, theirs));
  for (const [text, id] of [["stop loss 8%", "loss"], ["take profit", "profit"], ["set my stop loss to 8% please", "loss"], ["slippage", "slip"], ["sound", "sound"], ["language", "language"], ["español", "language"], ["claude", "connect"], ["withdraw", "takeout"], ["deposit", "putin"], ["renew", "renew"], ["name", "name"], ["hat", "look"], ["telegram", "telegram"], ["paper", "practice"], ["real money", "real"], ["basket", "basket"], ["perps", "perps"], ["sign out", "leave"]] as const) {
    const hits = find(index, text).map((h) => h.id); assert.ok(hits.slice(0, 2).includes(id), `"${text}" finds ${hits.join(", ")}`);
  }
  // Whoever wants out finds that first, and "stop loss" is still a setting.
  for (const text of ["stop", "kill switch", "pause", "stop trading now please"]) assert.equal(find(index, text)[0]?.id, "stop", text); assert.equal(find(index, "stop loss")[0]?.id, "loss");
  assert.deepEqual(find(index, "qqqq zzzz"), []); assert.ok(find(index, "e").length <= 5);
});

it("the addresses other pages and old messages use still open the right thing", () => {
  const at = (h: string) => { const o = openOf(h); return o.ask ? "ask" : o.line ?? o.thing; };
  assert.equal(at("real-money"), "real"); assert.equal(at("live-trading"), "real"); assert.equal(at("trading-basket"), "basket"); assert.equal(at("telegram"), "telegram"); assert.equal(at("agent-settings"), "way"); assert.equal(at("telegram-privacy-mode"), "groups"); assert.equal(at("x-posting"), "xposting"); assert.equal(at("trencher-mode"), "hunt"); assert.equal(at("launchpad-buying"), "launches"); assert.equal(at("proposal"), "ask");
  assert.deepEqual(openOf("no-such-place"), { thing: "me", line: null, ask: false }); assert.deepEqual(openOf(undefined), { thing: "me", line: null, ask: false }); assert.deepEqual(openOf("constructor"), { thing: "me", line: null, ask: false });
  for (const to of Object.values(OLD)) assert.ok(to === "ask" || to in LINES); for (const t of THING_IDS) assert.deepEqual(openOf(thingHref(t).split("#")[1]), { thing: t, line: null, ask: false });
});
it("every thing on the rope has its lines, and its first sentence is one of them", () => { for (const t of THING_IDS) { const own = LINE_IDS.filter((id) => LINES[id].thing === t); assert.ok(own.length, t); for (const h of THINGS[t].head) assert.ok(own.includes(h as LineId), `${t}: ${h}`); } });

it("what the hosted server drops from a save is not drawn there, and is drawn on a machine of one's own", () => {
  const forbidden = new Set<string>(HOSTED_FORBIDDEN_SETTING_FIELDS); for (const id of LINE_IDS) { const l = lineOf(id), only = l.keys.length > 0 && l.keys.every((k) => forbidden.has(k)); if (only) { assert.ok(!hasLine(id, theirs), `${id} would be drawn although a save drops it`); assert.ok(hasLine(id, everything), id); } }
});
it("practice sits under Fine tuning, behind For experts, and nowhere else", () => { assert.equal(LINES.practice.thing, "box"); assert.equal(LINES.practicemoney.thing, "box"); assert.equal(ropeOf("box"), "experts"); for (const id of LINE_IDS) if ((lineOf(id).keys as readonly string[]).some((k) => k.startsWith("paper"))) assert.equal(lineOf(id).thing, "box"); });
it("a visitor reaches only what works without a sign-in, and the way to sign in", () => { const seen = LINE_IDS.filter((id) => hasLine(id, { ...theirs, phase: "out" })); assert.deepEqual(seen.sort(), ["calm", "language", "look", "signin", "sound", "tour"].sort()); });
it("nothing is left out because it is off or was not read: only where a place does not offer it", () => { const gone = LINE_IDS.filter((id) => !hasLine(id, { ...theirs, fomo: false, perps: false, solana: false })).sort(), with_ = LINE_IDS.filter((id) => !hasLine(id, theirs)).sort(); assert.deepEqual(gone.filter((id) => !with_.includes(id)), ["fomo", "fomoact", "fomowatch", "perps", "solana"].sort()); });

it("every switch the form keeps in a drawer of its own is a real setting with a line, and every secret is one", () => { for (const k of Object.keys(APART)) assert.ok(k.startsWith("x") || lineForKey(k), k); for (const k of SECRETS) assert.ok(lineForKey(k), k); });
it("what is kept elsewhere has an address of ours", () => { for (const e of Object.values(ELSEWHERE)) assert.match(e.href, /^\/[a-z]/); });
