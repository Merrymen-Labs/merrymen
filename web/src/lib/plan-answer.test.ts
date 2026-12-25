/** With the flat price off, the pages are told nothing and nobody is asked. On, an unread ledger is said as unread. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { offerPart, ownPart, planInForce } from "./plan-answer";

const ON = { MERRYMEN_HOSTED: "1", DATABASE_URL: "x", MERRYMEN_PLAN: "on", MERRYMEN_PLAN_SINCE: "2027-02-01", MERRYMEN_PLAN_ADDRESS: "0x1111111111111111111111111111111111111111" };
const OWNER = "0x" + "aa".repeat(20);
const straight = <T>(w: Promise<T>) => w;
let asked = 0;
const nobody = (async () => { asked += 1; throw new Error("the ledger does not answer"); }) as never;

describe("what the pages are told about the flat price", () => {
  for (const [name, env] of [["nothing set", {}], ["off", { ...ON, MERRYMEN_PLAN: "off" }], ["watching", { ...ON, MERRYMEN_PLAN: "watch" }], ["no start day", { ...ON, MERRYMEN_PLAN_SINCE: "" }], ["no address", { ...ON, MERRYMEN_PLAN_ADDRESS: "" }], ["an install of one's own", { ...ON, MERRYMEN_HOSTED: undefined }]] as const) {
    it(`${name}: no field, and nobody is asked`, async () => {
      asked = 0;
      assert.equal(planInForce(env), null);
      assert.deepEqual(offerPart(env), {});
      assert.deepEqual(await ownPart(OWNER, straight, env, nobody), {});
      assert.equal(asked, 0);
    });
  }
  it("on: the price as it is set, and a ledger nobody could read is unread", async () => {
    asked = 0;
    assert.deepEqual(offerPart({ ...ON, MERRYMEN_PLAN_USD: "12.5" }), { plan: { price: 12.5, days: 30, freeDays: 7 } });
    const { plan } = await ownPart(OWNER, straight, ON, nobody);
    assert.deepEqual([asked, plan?.state, plan?.until, plan?.payTo], [1, "unread", null, ON.MERRYMEN_PLAN_ADDRESS]);
    const late = await ownPart(OWNER, (_w, l) => l(), ON, (() => new Promise(() => {})) as never);
    assert.equal(late.plan?.state, "unread");
  });
});
