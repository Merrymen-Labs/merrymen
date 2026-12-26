/** HOW BRINGING BACK AN OLD WALLET ENDED, read from what is true afterwards. A signature that went through is never told as a failure, and the other way round. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { endOf } from "./brought";
import type { SpotGrant } from "./spot";

const g = (over: object) => ({ error: null, preview: null, serverArmed: true, ...over }) as Pick<SpotGrant, "error" | "preview" | "serverArmed">, key = { smartAccount: "0x1", owner: "0x2" };
describe("how it ended", () => {
  it("signed and handed over", () => assert.deepEqual(endOf(g({}), { at: 4, armed: true }), { how: "back" }));
  it("signed, and our service said no: its own words, and no word that nothing changed", () => assert.deepEqual(endOf(g({ error: "busy" }), { at: 4, armed: true }), { how: "refused", error: "busy" }));
  it("before anything: nobody was stopped, and no step is accused", () => assert.deepEqual(endOf(g({ error: "no fee", preview: key }), { at: 0, armed: true }), { how: "broke", error: "no fee", at: null, stopped: false }));
  it("the agent let stop, and then the chain said no", () => assert.deepEqual(endOf(g({ error: "no", preview: key, serverArmed: false }), { at: 1, armed: true }), { how: "broke", error: "no", at: 2, stopped: true }));
  it("the old one ended, the new one not signed", () => assert.deepEqual(endOf(g({ error: "no", preview: key, serverArmed: false }), { at: 3, armed: true }), { how: "broke", error: "no", at: 3, stopped: true }));
  it("somebody who was stopped before isn't told that this stopped them", () => assert.deepEqual(endOf(g({ error: "no", preview: key, serverArmed: false }), { at: 0, armed: false }), { how: "broke", error: "no", at: null, stopped: false }));
});
