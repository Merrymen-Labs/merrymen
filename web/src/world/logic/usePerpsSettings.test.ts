/**
 * THE PERPS SETTINGS: what a drawing may stand on.
 *
 * What a drawing asks first: whose settings these are, and whether the way off
 * is still there when nothing else is. And what each save sends: a risk limit
 * never switches trading on again, on needs what was read, off needs nothing.
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import React, { act } from "react";
import { deferred, json, testDom } from "@/terminal/test-dom";
import { usePerpsSettings, type PerpsSettingsState } from "./usePerpsSettings";

const OWNER = `0x${"a".repeat(40)}`, OTHER = `0x${"c".repeat(40)}`;
const originalFetch = globalThis.fetch;
let ui: ReturnType<typeof testDom>;
let now: PerpsSettingsState;
let tenant: string | null, settings: () => Response | Promise<Response>, reads: number, puts: Record<string, unknown>[];
/** What the server lists as left out, beside its ok, and what it says instead of ok. */
let ignored: string[] | undefined, refusal: string | null;
/** Every sentence that stood on the page, also for one frame only. */
let shown: string[];
function Bare({ offered }: { offered: boolean }) { now = usePerpsSettings({ offered }); if (now.message) shown.push(now.message); return null; }
const settle = () => act(async () => { for (let i = 0; i < 12; i++) await new Promise(resolve => setImmediate(resolve)); });
async function open(offered = true) { await ui.remount(React.createElement(Bare, { offered })); await settle(); }
const values = { perpsEnabled: false, perpsMarkets: ["BTC-PERP"], perpsDriver: "perp-trend" };

beforeEach(() => {
  ui = testDom(); tenant = OWNER; reads = 0; puts = []; ignored = undefined; refusal = null; shown = [];
  settings = () => json({ owner: tenant, version: "version-1", values });
  globalThis.fetch = async (input, init) => {
    const path = new URL(String(input), "https://app.example.test").pathname;
    if (path === "/api/auth/session") return json({ hosted: true, address: tenant });
    if (path === "/api/grants") return json({ exists: false, tenant });
    if (init?.method === "PUT") { puts.push(JSON.parse(String(init.body)) as Record<string, unknown>); return refusal ? json({ error: refusal }, 503) : json({ ok: true, ignored }); }
    reads++; return settings();
  };
});
afterEach(async () => { await ui.close(); globalThis.fetch = originalFetch; });

describe("the Perps settings a drawing may stand on", () => {
  it("are nobody's while signed out, and nothing is read for nobody", async () => {
    tenant = null;
    await open();
    assert.equal(now.signedOut, true);
    assert.equal(now.ours, null);
    assert.equal(reads, 0);
  });

  it("are this login's, or not shown", async () => {
    await open();
    assert.equal(now.signedOut, false);
    assert.equal(now.ours?.values.perpsDriver, "perp-trend");
    settings = () => json({ owner: OTHER, version: "version-1", values });
    await open();
    assert.equal(now.ours, null, "another login's settings are no form of ours");
    assert.match(now.message, /could not be verified/);
  });

  it("the way off stays when Perps is not offered and the settings do not read", async () => {
    settings = () => json({ error: "No." }, 500);
    await open(false);
    assert.equal(now.offOnly, true);
    await act(async () => { await now.save(false); }); await settle();
    assert.deepEqual(puts, [{ owner: OWNER, perpsEnabled: false }]);
    await open(true);
    assert.equal(now.offOnly, false, "offered: the page asks for a reload instead, as it always has");
  });

  it("why a save was refused stays to be read, also when the settings were still being read as it came", async () => {
    const answer = settings, first = deferred<Response>();
    settings = () => first.promise; refusal = "Somebody else is saving.";
    await open(false);
    await act(async () => { await now.save(false); }); await settle();
    const why = now.message;
    assert.notEqual(why, "");
    first.resolve(await answer()); await settle();
    assert.ok(now.ours);
    assert.equal(now.message, why);
  });

  it("typing and choosing change this field and this market only, and Reload reads again", async () => {
    await open();
    await act(async () => { now.typeField("perpsMaxLeverage", "3"); now.toggleMarket("ETH-PERP", true); });
    assert.deepEqual(now.text, { perpsMaxLeverage: "3" });
    assert.deepEqual(now.markets, ["BTC-PERP", "ETH-PERP"]);
    await act(async () => now.toggleMarket("BTC-PERP", false));
    assert.deepEqual(now.markets, ["ETH-PERP"]);
    const before = reads;
    await act(async () => now.reload()); await settle();
    assert.equal(reads, before + 1);
    assert.deepEqual(now.markets, ["BTC-PERP"], "what is saved is what stands again");
    assert.deepEqual(puts, []);
  });
});

describe("what a save of the Perps settings sends", () => {
  it("a limit or a market says nothing about new trades; on names what was read, off does not wait for it", async () => {
    await open();
    await act(async () => { now.typeField("perpsMaxLeverage", "3"); });
    await act(async () => { await now.save(); }); await settle();
    await act(async () => { await now.save(true); }); await settle();
    await act(async () => { await now.save(false); }); await settle();
    assert.deepEqual(puts, [
      { owner: OWNER, perpsMarkets: ["BTC-PERP"], perpsMaxLeverage: 3 },
      { owner: OWNER, perpsEnabled: true, expectedVersion: "version-1", perpsDriver: "perp-trend" },
      { owner: OWNER, perpsEnabled: false },
    ]);
  });

  it("where Perps is not offered, off is still sent", async () => {
    await open(false);
    await act(async () => { await now.save(false); }); await settle();
    assert.deepEqual(puts, [{ owner: OWNER, perpsEnabled: false }]);
  });

  it("a page that was closed while it asked who is signed in switches nothing on", async () => {
    await open();
    const who = deferred<void>(), ask = globalThis.fetch;
    globalThis.fetch = async (input, init) => { if (String(input).startsWith("/api/auth/session")) await who.promise; return ask(input, init); };
    await act(async () => { void now.save(true); }); await settle();
    await ui.render(null);
    await act(async () => who.resolve()); await settle();
    assert.deepEqual(puts, []);
  });

  it("another login meanwhile: nothing is sent", async () => {
    await open();
    tenant = OTHER;
    await act(async () => { await now.save(true); }); await settle();
    assert.deepEqual(puts, []);
    assert.match(now.message, /account changed/);
  });
});

describe("what the server left out of a save of the Perps settings", () => {
  const save = async (enabled?: boolean) => { await act(async () => { await now.save(enabled); }); await settle(); };

  it("is named and stays to be read after the settings were read again; the rest is what stands there", async () => {
    ignored = ["perpsMaxLeverage", "perpsMarkets"];
    await open();
    await act(async () => { now.typeField("perpsMaxLeverage", "3"); now.typeField("perpsMaxOpensPerDay", "2"); });
    const before = reads;
    await save();
    assert.deepEqual(puts, [{ owner: OWNER, perpsMarkets: ["BTC-PERP"], perpsMaxLeverage: 3, perpsMaxOpensPerDay: 2 }]);
    assert.equal(reads, before + 1, "the settings were read again");
    assert.equal(now.message, 'Only part of that was saved: the server left out "Markets the worker may open" and "Maximum leverage".');
    assert.deepEqual(now.text, {}, "nothing typed is left standing as if it had been kept");
    // The next save says what became of that one, and Reload starts afresh.
    ignored = undefined;
    await save();
    assert.doesNotMatch(now.message, /left out/);
    ignored = ["perpsMarkets"];
    await save();
    assert.match(now.message, /Not saved: the server left out "Markets the worker may open"\./);
    await act(async () => now.reload()); await settle();
    assert.equal(now.message, "");
  });

  it("is never called saved, switched on or switched off, not for one frame", async () => {
    for (const [on, sentence] of [
      [true, 'Only part of that was saved: the server left out "New entries".'],
      [false, 'Not saved: the server left out "New entries".'],
      [undefined, 'Not saved: the server left out "Markets the worker may open".'],
    ] as const) {
      ignored = ["perpsEnabled", "perpsMarkets"];
      await open();
      shown = [];
      await save(on);
      assert.equal(now.message, sentence);
      assert.deepEqual([...new Set(shown)], [sentence]);
    }
  });

  it("waits until the settings are read again: a message without settings says that they could not be read", async () => {
    ignored = ["perpsEnabled"];
    await open();
    const answer = settings, again = deferred<Response>();
    settings = () => again.promise;
    await save(false);
    assert.equal(now.ours, null);
    assert.equal(now.message, "");
    again.resolve(await answer()); await settle();
    assert.ok(now.ours);
    assert.equal(now.message, 'Not saved: the server left out "New entries".');
  });

  it("is said beside a reading that failed after it, and to nobody but the login that saved", async () => {
    ignored = ["perpsEnabled"];
    await open();
    settings = () => json({ error: "No." }, 500);
    await save(false);
    assert.match(now.message, /^Not saved: the server left out "New entries"\. ./);
    settings = () => json({ owner: tenant, version: "version-1", values });
    tenant = OTHER;
    await act(async () => now.refresh()); await settle();
    assert.equal(now.owner, OTHER);
    assert.equal(now.message, "");
  });
});
