/**
 * WITH NOTHING SET, NOTHING IS DIFFERENT: no pass, no line in the log, no word for any worker. And with the plan on, a
 * worker learns one word about its own agent and none of the house's settings.
 */
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, beforeEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const HOME = mkdtempSync(path.join(os.tmpdir(), "merrymen-plan-house-"));
process.env.MERRYMEN_HOME = HOME;
const { childEnv, startFlatPrice } = await import("../orchestrator");
const { PLAN_ENV } = await import("./settings");
const { PLAN_WORD_ENV } = await import("./gate");

const T = "0x" + "a".repeat(40);
const SET: Record<string, string> = { MERRYMEN_HOSTED: "1", DATABASE_URL: "postgres://nobody@127.0.0.1:1/none", MERRYMEN_PLAN: "on", MERRYMEN_PLAN_USD: "15", MERRYMEN_PLAN_DAYS: "30", MERRYMEN_PLAN_FREE_DAYS: "7", MERRYMEN_PLAN_NOTICE_DAYS: "30", MERRYMEN_PLAN_SINCE: "2027-02-01", MERRYMEN_PLAN_ADDRESS: "0x1111111111111111111111111111111111111111" };
const before = { ...process.env };
const names = [...Object.keys(SET), PLAN_WORD_ENV];
const clear = () => { for (const k of names) { if (before[k] === undefined) delete process.env[k]; else process.env[k] = before[k]; } };
after(() => { clear(); rmSync(HOME, { recursive: true, force: true }); });

describe("the flat price in the house", () => {
  beforeEach(clear);
  const planNames = (env: NodeJS.ProcessEnv) => Object.keys(env).filter((k) => k.startsWith("MERRYMEN_PLAN"));

  it("with nothing set there is no pass, and a worker is started exactly as before", () => {
    assert.equal(startFlatPrice(), null);
    assert.deepEqual(planNames(childEnv(T)), []);
  });
  it("on: a worker is told to look for its word, and gets none of the settings", () => {
    Object.assign(process.env, SET);
    assert.deepEqual(planNames(childEnv(T)), [PLAN_WORD_ENV]);
    assert.deepEqual(planNames(childEnv(`perps:${T}`)), [PLAN_WORD_ENV]);
    assert.notEqual(startFlatPrice(), null);
  });
  it("watching, off, or set so that nobody can read it: no word", () => {
    for (const o of [{ MERRYMEN_PLAN: "watch" }, { MERRYMEN_PLAN: "off" }, { MERRYMEN_PLAN_SINCE: "" }, { MERRYMEN_PLAN_ADDRESS: "somewhere" }]) {
      Object.assign(process.env, SET, o, { [PLAN_WORD_ENV]: "1" }); // nor is one inherited
      assert.deepEqual(planNames(childEnv(T)), [], JSON.stringify(o));
    }
  });
  it("every name of a setting is one no worker is given", () => {
    const src = readFileSync(fileURLToPath(new URL("./settings.ts", import.meta.url)), "utf8");
    assert.deepEqual([...new Set(src.match(/MERRYMEN_PLAN[A-Z_]*/g))].sort(), [...PLAN_ENV].sort());
  });
  it("the worker asks in one place, after the day's energy is decided and before anything is opened", () => {
    const code = readFileSync(fileURLToPath(new URL("../index.ts", import.meta.url)), "utf8");
    assert.equal(code.split("planGateNow(").length - 1, 1);
    assert.equal(code.split("atRest(").length - 1, 1);
    const at = code.indexOf("energyNow = atRest(energyNow, planGateNow(merrymenHome()));");
    assert.ok(at > code.indexOf("await refreshEnergy(agentId, grant") && at < code.indexOf("const entriesBraked = ") && at < code.indexOf("const energyClaim = entry ? await claimEntry() : null;"));
  });
});
