/**
 * WHAT IS SENT, WHAT IS NEVER SENT, AND WHAT IS SAID AFTERWARDS. The tent is run against the real settings route with
 * two real owners, and what each of them has stored is read back from the store, not from the page.
 */
import assert from "node:assert/strict";
import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import { act, createElement as h } from "react";
import { getSettingsStore } from "@merrymen/settings-store";
import { openTestInstall, OWNER_A, OWNER_B, type TestInstall } from "@/lib/route-testing";
import { json, testDom } from "@/terminal/test-dom";
import { Framed, OwnerIs } from "../../frame/frame";
import { ShowIs, type Show } from "../../frame/show";
import { Speak } from "../../words";
import { UNHEARD } from "../../logic/settings-save";
import { forgetLeft, Tented, useMaybeTent, type Phase, type Tent } from "./form";

type Stored = Record<string, unknown>;
const originalFetch = globalThis.fetch;
let install: TestInstall, route: { GET: (r: Request) => Promise<Response>; PUT: (r: Request) => Promise<Response> }, ui: ReturnType<typeof testDom>;
/** Who this browser is signed in as; another tab may change it. */
let signedIn: `0x${string}` | null, sent: Stored[], nods: string[], /** Settings a server from before them does not know: it takes the rest and lists these. */ unknown: string[], /** The next answers to a read, and to a save, instead of the real ones. */ read: (() => Response) | null, write: (() => Response) | null, /** The line goes before a save arrives, or after the server took it. */ line: "before" | "after" | null;
let tent: Tent | null, phase: Phase, /** What Merrymen itself holds back for this agent. */ blocker: string | null, /** Requests the server is still at. */ works = 0;

before(async () => { install = await openTestInstall(); route = await import("@/app/api/settings/route"); });
after(() => install.close());
beforeEach(async () => {
  ui = testDom(); signedIn = OWNER_A; sent = []; nods = []; unknown = []; read = write = null; line = null; blocker = null; tent = null; forgetLeft(); install.hosted(true);
  for (const owner of [OWNER_A, OWNER_B]) await getSettingsStore("spot").put(owner, { strategy: "even-keel", buyPerTickUsdg: 25 });
  const served: typeof fetch = async (input, init) => {
    const url = String(input), method = init?.method ?? "GET"; if (url !== "/api/settings") return json({}, 404); const as = signedIn;
    if (method === "GET") return read?.() ?? route.GET(install.request(url, as)); assert.equal(method, "PUT"); const body = JSON.parse(String(init!.body)) as Stored; sent.push(body); if (write) return write(); if (line === "before") throw new TypeError("Failed to fetch");
    const left = Object.keys(body).filter((k) => unknown.includes(k)), answer = await route.PUT(install.request(url, as, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(Object.fromEntries(Object.entries(body).filter(([k]) => !unknown.includes(k)))) }));
    if (line === "after") throw new TypeError("Failed to fetch"); return answer.ok && left.length ? json({ ...((await answer.json()) as Stored), ignored: left }) : answer;
  };
  globalThis.fetch = async (input, init) => { works++; try { return await served(input, init); } finally { works--; } };
});
afterEach(async () => { await ui.close(); globalThis.fetch = originalFetch; });

const show: Show = { again() {}, glance() {}, kept: (line) => { nods.push(line); }, came() {}, ordered() {}, quiet: () => () => {} };
const shell = () => ({ account: { session: { hosted: true, address: signedIn }, status: { exists: true, grant: null, liveBlocker: blocker } }, mineSlug: "7y2kq0m4c1x9h001", stoppedAgent: null, chat: { refreshSettings() {} }, agentDown: null }) as never;
function Peek({ now }: { now: Phase }) { tent = useMaybeTent(); phase = now; return null; }
const page = () => h(Speak, { tongue: null, children: h(ShowIs, { value: show }, h(Framed, { solana: false, perps: false, children: h(OwnerIs, { shell: shell(), children: h(Tented, { children: (p: Phase) => h(Peek, { now: p }) }) }) })) });
/** The page goes on living for a moment, and on a busy machine for as long as the server is at it. */
const settle = async (ms = 60) => { for (let gone = 0, quiet = 0; (gone < ms || quiet < 3) && gone < 12_000; gone += 6) { await act(async () => { await new Promise((ok) => setTimeout(ok, 6)); }); quiet = works ? 0 : quiet + 1; } };
/** A bow is drawn, and the page goes on living until it has its answer. */
const drawn = async (bow: () => Promise<boolean>): Promise<boolean | null> => { let got: boolean | null = null; await act(async () => { void bow().then((v) => { got = v; }); }); for (let i = 0; i < 200 && got === null; i++) await settle(6); return got; };
const open = async () => { await ui.render(page()); await settle(); assert.ok(tent, "the settings were read"); return tent; };
const put = async (key: string, value: unknown) => { await act(async () => { tent!.put(key, value); }); };
const stored = async (owner: `0x${string}`) => (await getSettingsStore("spot").get(owner)) as Stored;

describe("nobody answered a save", () => {
  it("what is there now is read, and a change that is in it was kept", async () => {
    await open(); await put("buyPerTickUsdg", 10); await put("telegramNotifyEnabled", false); line = "after"; await act(async () => { tent!.keep(); }); await settle();
    assert.equal(tent!.state, "kept"); assert.equal(tent!.changes.length, 0); assert.equal(nods.length, 1); assert.equal(sent.length, 1); assert.equal((await stored(OWNER_A)).buyPerTickUsdg, 10); assert.equal(Object.keys(tent!.form.draft).length, 0);
  });
  it("where it is not, nobody can tell: it is never said that nothing was saved, and the same may be kept again", async () => {
    await open(); await put("buyPerTickUsdg", 10); line = "before"; await act(async () => { tent!.keep(); }); await settle();
    assert.equal(tent!.state, "failed"); assert.deepEqual(tent!.notes, [UNHEARD]); assert.equal(tent!.changes.length, 1); assert.equal(nods.length, 0); assert.equal(tent!.lookAgain, null, "it has just been looked at");
    line = null; await act(async () => { tent!.keep(); }); await settle(); assert.equal(tent!.state, "kept"); assert.equal((await stored(OWNER_A)).buyPerTickUsdg, 10);
  });
  it("and where it could not be read either, somebody may look again", async () => {
    await open(); await put("buyPerTickUsdg", 10); line = "after"; read = () => json({}, 503); await act(async () => { tent!.keep(); }); await settle();
    assert.equal(tent!.state, "failed"); assert.deepEqual(tent!.notes, [UNHEARD]); assert.ok(tent!.lookAgain); read = null; await act(async () => { tent!.lookAgain!(); }); await settle(); assert.equal(tent!.changes.length, 0); assert.equal(tent!.f.v.buyPerTickUsdg, 10);
  });
  it("real money: the lock shows how it stands, whichever it was", async () => {
    await open(); line = "after"; await drawn(() => tent!.alone("liveTradingEnabled", true)); await settle(); assert.equal(tent!.f.saved.liveTradingEnabled, true); assert.deepEqual(tent!.bad, []); assert.equal(tent!.changes.length, 0);
    line = "before"; assert.equal(await drawn(() => tent!.alone("liveTradingEnabled", false)), false); await settle(); assert.equal(tent!.f.saved.liveTradingEnabled, true, "it is still open"); assert.deepEqual(tent!.bad, [UNHEARD]);
  });
  it("a key says nothing about itself, so of that nobody can tell", async () => {
    await open(); await put("groqApiKey", "gsk_0123456789abcdef0123456789abcdef"); line = "after"; await act(async () => { tent!.keep(); }); await settle(); assert.equal(tent!.state, "failed"); assert.deepEqual(tent!.notes, [UNHEARD]);
  });
});

describe("a change waits until it is kept", () => {
  it("nothing is sent before Keep, and then only what changed, for the owner it was read for", async () => {
    await open(); await put("buyPerTickUsdg", 10); await put("telegramNotifyEnabled", false); await settle(); assert.equal(sent.length, 0); assert.equal(tent!.state, "open"); assert.equal(tent!.changes.length, 2);
    await act(async () => { tent!.keep(); }); await settle();
    assert.equal(sent.length, 1); assert.deepEqual(Object.keys(sent[0]!).sort(), ["buyPerTickUsdg", "owner", "telegramNotifyEnabled"]); assert.equal(sent[0]!.owner, OWNER_A); assert.equal(Number(sent[0]!.buyPerTickUsdg), 10); assert.equal(sent[0]!.telegramNotifyEnabled, false);
    assert.equal((await stored(OWNER_A)).buyPerTickUsdg, 10); assert.equal((await stored(OWNER_B)).buyPerTickUsdg, 25); assert.equal(tent!.state, "kept"); assert.equal(tent!.changes.length, 0); assert.equal(nods.length, 1);
  });
  it("what was put back to what it was is no change, and undoing leaves nothing behind", async () => {
    await open(); await put("buyPerTickUsdg", 10); await put("buyPerTickUsdg", 25); assert.equal(tent!.changes.length, 0); assert.equal(tent!.state, "none");
    await put("strategy", "dip-hunter"); await put("scoutEnabled", true); await put("agentBrief", "Only big names."); assert.equal(tent!.changes.length, 3); await act(async () => { tent!.undo(); }); assert.equal(tent!.changes.length, 0); assert.equal(tent!.f.v.strategy, "even-keel"); assert.equal(sent.length, 0);
  });
  it("another login in this browser: nothing is written to either of them, and nobody nods", async () => {
    await open(); await put("buyPerTickUsdg", 10); signedIn = OWNER_B; await act(async () => { tent!.keep(); }); await settle();
    assert.equal(sent[0]!.owner, OWNER_A); assert.equal((await stored(OWNER_A)).buyPerTickUsdg, 25); assert.equal((await stored(OWNER_B)).buyPerTickUsdg, 25); assert.equal(tent!.state, "failed"); assert.ok(tent!.notes.length); assert.deepEqual(nods, []);
  });
  it("what the server refuses stays in the ribbon with its reason", async () => {
    await open(); await put("takeProfitBps", 1200); write = () => json({ errors: ["takeProfitBps: too high"] }, 400); await act(async () => { tent!.keep(); }); await settle();
    assert.equal(tent!.state, "failed"); assert.equal(tent!.changes.length, 1); assert.match(tent!.notes[0]!, /too high/); assert.ok(!/takeProfitBps/.test(tent!.notes[0]!), "no name of ours in his mouth"); assert.deepEqual(nods, []);
  });
  it("a save that could not be read back is not called kept", async () => {
    await open(); await put("buyPerTickUsdg", 10); write = () => { read = () => json({}, 503); return json({ ok: true }); }; await act(async () => { tent!.keep(); }); await settle();
    assert.equal(tent!.state, "failed"); assert.deepEqual(nods, []);
  });
  it("a part that the server did not take is named, and the rest is kept", async () => {
    unknown = ["scoutEnabled"]; await open(); await put("buyPerTickUsdg", 10); await put("scoutEnabled", true); await act(async () => { tent!.keep(); }); await settle();
    assert.equal(tent!.state, "kept"); assert.equal(tent!.notes.length, 1); assert.match(tent!.notes[0]!, /not/i); assert.equal((await stored(OWNER_A)).buyPerTickUsdg, 10); assert.equal(tent!.putBack, null);
  });
  it("for ten seconds the old value can be put back, as a new save", async () => {
    await open(); await put("buyPerTickUsdg", 10); await act(async () => { tent!.keep(); }); await settle(); assert.ok(tent!.putBack); await act(async () => { tent!.putBack!(); }); await settle();
    assert.equal(sent.length, 2); assert.equal(Number(sent[1]!.buyPerTickUsdg), 25); assert.equal(sent[1]!.owner, OWNER_A); assert.equal((await stored(OWNER_A)).buyPerTickUsdg, 25);
  });
});

describe("real money and the hunt have a bow of their own", () => {
  it("the lock is sent alone, at once, for its owner, and there is no quick way back", async () => {
    await open(); const kept = await drawn(() => tent!.alone("liveTradingEnabled", true));
    assert.equal(kept, true); assert.deepEqual(sent, [{ liveTradingEnabled: true, owner: OWNER_A }]); assert.equal((await stored(OWNER_A)).liveTradingEnabled, true); assert.equal(tent!.putBack, null, "what a bow opened, only that bow shuts");
  });
  it("he nods to what holds then: never that he keeps his hands off when the lock was just opened, and never that he trades while Merrymen's is shut", async () => {
    await open(); await drawn(() => tent!.alone("liveTradingEnabled", true)); assert.match(nods[0]!, /I trade with real money/); await settle(); await drawn(() => tent!.alone("liveTradingEnabled", false)); assert.match(nods[1]!, /don.t touch real money/);
    blocker = "real-trading-not-open"; await ui.render(page()); await settle(); await drawn(() => tent!.alone("liveTradingEnabled", true)); assert.match(nods[2]!, /Merrymen.s is still shut/); assert.ok(!/I trade with/.test(nods[2]!)); await drawn(() => tent!.hunt()); assert.match(nods[3]!, /once Merrymen.s lock is open/); assert.ok(!/with real money/.test(nods[3]!));
  });
  it("neither is drawn while something else waits: no other change ever travels with real money", async () => {
    await open(); await put("buyPerTickUsdg", 10); assert.ok(tent!.waits); assert.equal(await drawn(() => tent!.alone("liveTradingEnabled", true)), false); assert.equal(await drawn(() => tent!.hunt()), false); assert.equal(sent.length, 0); assert.equal(tent!.changes.length, 1);
  });
  it("a bow that was not kept leaves nothing in the ribbon, where an ordinary Keep would do it", async () => {
    await open(); write = () => json({ errors: ["no"] }, 500); assert.equal(await drawn(() => tent!.alone("liveTradingEnabled", true)), false); assert.equal(tent!.changes.length, 0); assert.ok(tent!.bad.length); write = null; await put("buyPerTickUsdg", 10); await act(async () => { tent!.keep(); }); await settle(); assert.ok(!("liveTradingEnabled" in sent[1]!)); assert.notEqual((await stored(OWNER_A)).liveTradingEnabled, true);
  });
  it("the ribbon stays out of a bow of its own: it never asks to keep or undo real money, and never says that something waits", async () => {
    await open(); const states = new Set<string>(), waits = new Set<string | null>(); 
    let got: boolean | null = null; await act(async () => { void tent!.alone("liveTradingEnabled", true).then((v) => { got = v; }); }); for (let i = 0; i < 200 && got === null; i++) { states.add(tent!.state); waits.add(tent!.waits); await settle(6); } states.add(tent!.state); await settle(); states.add(tent!.state);
    assert.equal(got, true); assert.deepEqual([...states], ["none"]); assert.deepEqual([...waits], [null]); assert.equal(nods.length, 1); assert.deepEqual(tent!.bad, []); await put("buyPerTickUsdg", 10); assert.equal(tent!.state, "open", "the next change waits in the ribbon as ever");
  });
  it("a part of the hunt that the server did not take is named under its bow", async () => {
    unknown = ["trencherFastEnabled"]; await open(); assert.equal(await drawn(() => tent!.hunt()), false); assert.equal(tent!.state, "none"); assert.equal(tent!.bad.length, 2); assert.match(tent!.bad[0]!, /left out/); assert.deepEqual(nods, []);
    // The rest of it was taken, and with it the lock: that is said, and he can be made to look.
    assert.equal((await stored(OWNER_A)).liveTradingEnabled, true); assert.match(tent!.bad[1]!, /may already trade with real money/); assert.equal(tent!.f.saved.liveTradingEnabled === true, false); await act(async () => { tent!.lookAgain!(); }); await settle(); assert.equal(tent!.f.saved.liveTradingEnabled, true); assert.deepEqual(tent!.bad, []); assert.equal(tent!.lookAgain, null);
  });
  it("a lock that was turned while nobody could read it back is looked at again before anything is said about it", async () => {
    await open(); write = () => { read = () => json({}, 503); return json({ ok: true }); }; assert.equal(await drawn(() => tent!.alone("liveTradingEnabled", true)), false); assert.match(tent!.bad[0]!, /couldn.t read it back/); assert.deepEqual(nods, []); assert.equal(tent!.changes.length, 0);
    await getSettingsStore("spot").put(OWNER_A, { strategy: "even-keel", buyPerTickUsdg: 25, liveTradingEnabled: true }); read = null; await act(async () => { tent!.lookAgain!(); }); await settle(); assert.equal(tent!.f.saved.liveTradingEnabled, true); assert.deepEqual(tent!.bad, []);
  });
  it("the hunt sends the whole of what belongs to it, and is kept only when all of it came back", async () => {
    await open(); assert.equal(await drawn(() => tent!.hunt()), true); assert.equal(sent.length, 1); const { owner, tickSeconds, ...rest } = sent[0]!; assert.equal(owner, OWNER_A); assert.equal(Number(tickSeconds), 15); assert.deepEqual(rest, { strategy: "trencher", assetMode: "crypto", officialCoinsEnabled: true, discoveryEnabled: true, trencherFastEnabled: true, liveTradingEnabled: true, trencherLiveEnabled: true });
  });
});

describe("what was not read", () => {
  it("is nothing at all: no controls, no value, and a way to ask again", async () => {
    read = () => json({ error: "down" }, 503); await ui.render(page()); await settle(); assert.equal(tent, null); assert.equal(phase.kind, "unread");
    read = null; await act(async () => { if (phase.kind === "unread") phase.retry(); }); await settle(); assert.ok(tent); assert.equal(phase.kind, "ready");
  });
  it("somebody who is not signed in gets no controls and sends nothing", async () => { signedIn = null; await ui.render(page()); await settle(); assert.equal(tent, null); assert.equal(phase.kind, "out"); assert.equal(sent.length, 0); });
});

describe("somebody walks out with something not kept", () => {
  it("and finds it again, but only the same owner, and never a key", async () => {
    await open(); await put("buyPerTickUsdg", 10); await put("groqApiKey", "gsk_something"); assert.equal(tent!.changes.length, 2); assert.equal(tent!.changes.find((c) => c.key === "groqApiKey")!.from, null);
    await ui.render(null); tent = null; await open(); await settle(); assert.deepEqual(tent!.changes.map((c) => c.key), ["buyPerTickUsdg"]); assert.equal(tent!.found, 1, "and is told so"); await put("scoutEnabled", true); assert.equal(tent!.found, 0); await ui.render(null);
    signedIn = OWNER_B; tent = null; await open(); await settle(); assert.deepEqual(tent!.changes, [], "nothing of the one before"); assert.equal(tent!.found, 0);
  });
});
