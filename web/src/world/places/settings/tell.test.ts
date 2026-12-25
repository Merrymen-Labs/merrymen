/** WHAT HE SAYS ABOUT EACH SETTING IN EACH STATE. Nothing unread is told as off, and nothing is claimed that his way of trading never reads. */
import assert from "node:assert/strict";
import { it } from "node:test";
import { SETTINGS_DEFAULTS } from "@merrymen/core";
import { lookFrom } from "../../look";
import { figureText, hereHour, hourText, utcHour } from "./figures";
import { isWay, WAYS } from "./reads";
import { LINE_IDS, lineOf, THING_IDS, type LineId } from "./table";
import { first, much, plainly, real, saidIn, tell, telegram, type Facts, type Tale } from "./tell";
import { SETTINGS } from "./words";

/** As the app says it, but a hole that nothing fills is a mistake here. */
const say = ((key: string, holes: Record<string, string | number> = {}) => { const words = (SETTINGS as Record<string, string>)[key]; assert.ok(words !== undefined, `no words for ${key}`); return words.replace(/\{(\w+)\}/g, (_, k: string) => { assert.ok(k in holes, `${key}: nothing for {${k}}`); return String(holes[k]); }); }) as never as Parameters<typeof tell>[2];
/** Everything switched the other way, every figure at nothing, every word empty. */
const turned = Object.fromEntries(Object.entries(SETTINGS_DEFAULTS).map(([k, v]) => [k, typeof v === "boolean" ? !v : typeof v === "number" ? 0 : typeof v === "string" ? "" : v]));
const facts = (over: Record<string, unknown> = {}, rest: Partial<Facts> = {}): Facts => { const v = { ...SETTINGS_DEFAULTS, agentName: "Wren", strategy: "steady-basket", basketSymbols: ["QQQ", "NVDA", "TSLA"], buyPerTickUsdg: 25, llmMaxActionUsdg: 25, gapEnterBudgetUsdg: 75, takeProfitBps: 1200, strategistStopLossBps: 800, ...over }; return { v, saved: v, hosted: true, hold: null, theirs: true, telegram: { kind: "no-token" } as Facts["telegram"], secrets: {}, listed: [], mind: { name: "Groq", model: null, own: "Groq", needsKey: false, keyField: "groqApiKey" }, look: lookFrom(7), offsetMin: 0, ...rest }; };
const words = (t: Tale | null) => (t ? plainly(t, say) : "");

it("every line has a sentence with its golden word, whatever the values are", () => {
  /** These say theirs where they are drawn, from what they read themselves. */
  const own: LineId[] = ["picture", "xposting", "apps", "sound", "calm", "language", "perps", "signin"];
  for (const v of [{}, turned]) for (const id of LINE_IDS) { const t = tell(id, facts(v), say); if (own.includes(id)) { assert.equal(t, null, id); continue; } assert.ok(t, id); assert.match((SETTINGS as Record<string, string>)[t.word]!, /\{v\}/, `${id}: ${t.word} has no golden word`); assert.ok(words(t).length > 4); assert.ok(!/undefined|NaN|null|\{|\}/.test(words(t)), words(t)); }
});
it("every thing has a first sentence in every way of trading, except those that say theirs themselves", () => {
  for (const way of [...Object.keys(WAYS), "a-file-of-mine"]) for (const id of THING_IDS) { const one = first(id, facts({ strategy: way }), say); if (["bell", "apps", "perps", "account"].includes(id)) { assert.equal(one, null, id); continue; } assert.ok(one, `${way}: ${id}`); assert.ok(!/undefined|NaN|\{/.test(plainly({ word: one.word, golds: one.golds, vars: one.vars }, say))); }
});

// Telegram's switch once wrote the bot's token: its line knows both, and a line's control writes its first setting.
it("whatever is drawn as a switch writes a setting that is yes or no", () => {
  const notAsked = ["xPublicWalletIntro", "xTokenAddresses", "xTradeResults"]; // They have no value of their own: whoever was not asked yet has not said yes.
  for (const id of LINE_IDS) { const key = lineOf(id).keys[0]; if (key && `${id}_l` in SETTINGS) assert.ok(typeof (SETTINGS_DEFAULTS as unknown as Record<string, unknown>)[key] === "boolean" || notAsked.includes(key), `${id} writes ${key}`); }
});

it("real money: his own lock, theirs, one that was not read, and the hold on buying are four different sentences", () => {
  const said = (saved: boolean, theirs: boolean | null, hold: Facts["hold"] = null) => words(real({ ...facts(), saved: { liveTradingEnabled: saved }, theirs, hold }, say)), shut = said(false, true), open = said(true, true), held = said(true, false), unread = said(true, null), sells = said(true, true, "sells-only");
  assert.equal(new Set([shut, open, held, unread, sells]).size, 5, [shut, open, held, unread, sells].join(" / ")); assert.ok(!/\boff\b|\bshut\b|\bclosed\b/i.test(unread), unread);
  // A key that was turned and not kept yet changes nothing about what holds now.
  assert.equal(words(real({ ...facts({ liveTradingEnabled: true }), saved: { liveTradingEnabled: false } }, say)), shut);
});
it("the hunt is said to use real money only when both his switches and Merrymen's lock let it", () => {
  const on = { strategy: "trencher", liveTradingEnabled: true, trencherLiveEnabled: true }, said = (over: Record<string, unknown>, rest: Partial<Facts> = {}) => words(tell("hunt", facts(over, rest), say)), real1 = said(on);
  assert.match(real1, /with real money/); for (const other of [said({ ...on, trencherLiveEnabled: false }), said({ ...on, liveTradingEnabled: false }), said(on, { theirs: false, hold: "not-open" }), said(on, { theirs: false, hold: "orders-held" }), said(on, { hold: "sells-only" }), said({ ...on, strategy: "dip-hunter" })]) assert.ok(!/with real money/.test(other), other);
  assert.match(said(on, { theirs: null }), /if Merrymen.s lock is open/);
});
it("Telegram that could not be read is never told as off or as missing", () => {
  const at = (kind: string) => words(telegram({ ...facts(), telegram: { kind } as Facts["telegram"] }, say)), unread = at("unread"); for (const other of ["no-token", "off", "elsewhere", "linked", "held"]) assert.notEqual(unread, at(other)); assert.ok(!/\boff\b|no bot|not connected/i.test(unread), unread);
});

it("a stop loss that nothing reads is never said to be set", () => {
  for (const way of Object.keys(WAYS)) { assert.ok(isWay(way)); const one = much(facts({ strategy: way, strategistStopLossBps: 777, takeProfitBps: 3333, buyPerTickUsdg: 41, llmMaxActionUsdg: 43, gapEnterBudgetUsdg: 47 }), say), text = plainly(one, say), reads = WAYS[way].reads as readonly string[];
    for (const [key, shown] of [["strategistStopLossBps", "7.77%"], ["takeProfitBps", "33.33%"], ["buyPerTickUsdg", "$41"], ["llmMaxActionUsdg", "$43"], ["gapEnterBudgetUsdg", "$47"]] as const) if (!reads.includes(key)) assert.ok(!text.includes(shown), `${way} says "${text}" but never reads ${key}`); else if (way !== "trencher") assert.ok(text.includes(shown), `${way} reads ${key} and says "${text}"`); }
  assert.match(plainly(much(facts({ strategy: "llm-strategist", strategistStopLossBps: 0, takeProfitBps: 0 }), say), say), /\S/);
});
it("zero is said in words where zero means something", () => { for (const id of LINE_IDS) { const f = lineOf(id).figure; if (!f || f.min > 0) continue; const text = figureText(f, 0, say); if (f.zero) assert.ok(!/0/.test(text), `${id}: ${text}`); } });

it("the hour of his report is the reader's own", () => {
  assert.equal(hourText(hereHour(20, -60)), "21:00"); assert.equal(hourText(hereHour(20, 300)), "15:00"); assert.equal(hourText(hereHour(20, -330)), "01:30"); for (const off of [-720, -330, -60, 0, 210, 300, 600]) for (let utc = 0; utc < 24; utc++) assert.equal(utcHour(hereHour(utc, off), off), utc, `${utc} at ${off}`);
  assert.equal(tell("digest", facts({ telegramDigestHour: 20 }, { offsetMin: -60 }), say)!.gold, "21:00"); assert.equal(tell("digest", facts({ telegramDigestHour: 20 }, { offsetMin: -60, hosted: false }), say)!.gold, "20:00", "an own computer keeps its own hours");
});
it("the lines his first sentence says are not said twice", () => { const f = facts(); assert.deepEqual(saidIn(first("me", f, say)), ["name", "look"]); assert.deepEqual(saidIn(first("much", f, say)), ["size", "profit"]); assert.deepEqual(saidIn(null), []); });
