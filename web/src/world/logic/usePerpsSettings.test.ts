/**
 * THE PERPS SETTINGS: what a drawing may stand on.
 *
 * terminal/perps-desk.test.ts holds the saves, through the old page. This holds
 * what the drawing asks first: whose settings these are, and whether the way
 * off is still there when nothing else is.
 */
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import React, { act } from "react";
import { json, testDom } from "@/terminal/test-dom";
import { usePerpsSettings, type PerpsSettingsState } from "./usePerpsSettings";

const OWNER = `0x${"a".repeat(40)}`, OTHER = `0x${"c".repeat(40)}`;
const originalFetch = globalThis.fetch;
let ui: ReturnType<typeof testDom>;
let now: PerpsSettingsState;
let tenant: string | null, settings: () => Response, reads: number, puts: Record<string, unknown>[];
function Bare({ offered }: { offered: boolean }) { now = usePerpsSettings({ offered }); return null; }
const settle = () => act(async () => { for (let i = 0; i < 12; i++) await new Promise(resolve => setImmediate(resolve)); });
async function open(offered = true) { await ui.remount(React.createElement(Bare, { offered })); await settle(); }
const values = { perpsEnabled: false, perpsMarkets: ["BTC-PERP"], perpsDriver: "perp-trend" };

beforeEach(() => {
  ui = testDom(); tenant = OWNER; reads = 0; puts = [];
  settings = () => json({ owner: tenant, version: "version-1", values });
  globalThis.fetch = async (input, init) => {
    const path = new URL(String(input), "https://app.example.test").pathname;
    if (path === "/api/auth/session") return json({ hosted: true, address: tenant });
    if (path === "/api/grants") return json({ exists: false, tenant });
    if (init?.method === "PUT") { puts.push(JSON.parse(String(init.body)) as Record<string, unknown>); return json({ ok: true }); }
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
