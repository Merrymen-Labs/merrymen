/**
 * THE LANTERN BURNS WHILE THE PERMISSION OPENS SOMETHING. One that ran out is dark, and so is one that the chain or our
 * service refuses with days left on it: a burning lantern over "I can't trade with this" would say two things at once.
 */
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { DAY, GRANT, NOW, open, type Server } from "../stand-in";
import { WORLD } from "../words-world";

let p: Awaited<ReturnType<typeof open>> | null = null; afterEach(async () => { await p?.done(); p = null; });
const sit = async (status: Server["status"]) => { p = await open("/home", { status }); const e = p.container.querySelector<HTMLElement>(".flamp")!; return { state: e.dataset.state, says: (e.querySelector(".flamp-w")?.textContent ?? "").trim() }; };
const ends = (at: number) => ({ grant: { ...GRANT, expiresAt: Math.floor(at / 1000) } });

describe("the lantern", () => {
  it("burns, and counts the owner's nights that are left", async () => { const l = await sit({}); assert.equal(l.state, "lit"); assert.match(l.says, /^10 days/); });
  it("is low in its last three", async () => { const l = await sit(ends(NOW + 2 * DAY)); assert.equal(l.state, "low"); assert.match(l.says, /^2 days/); });
  it("is dark when it ended", async () => { const l = await sit(ends(NOW - DAY)); assert.equal(l.state, "dark"); assert.match(l.says, new RegExp(`^${WORLD.over}`)); });
  for (const rule of ["dead-policy", "grant-too-wide", "wrong-chain"]) it(`${rule}: is dark with days left on it, and says why`, async () => { const l = await sit({ mode: "idle", liveBlocker: rule }); assert.equal(l.state, "dark"); assert.equal(l.says, `${WORLD.permission}${WORLD.useless}`); });
  it("burns when only the money for the fee is missing: the permission itself is good", async () => { const l = await sit({ mode: "idle", liveBlocker: "no-gas" }); assert.equal(l.state, "lit"); });
});
