/**
 * THERE IS NO START BUTTON, AND THERE MUST NOT BE ONE.
 *
 * Once an owner approves and re-signs a grant, the Merryman arms itself: the
 * signed grant is POSTed to /api/grants, the worker's `syncGrant` picks it up on
 * its next pass, and it runs. Nothing waits for a human to press anything.
 *
 * That is a product decision and it is load-bearing, because the alternative
 * fails silently in the worst way: an owner completes the hardest step in the
 * product — generating an owner key, backing it up, funding an account, signing
 * a permission wall — and then their agent sits still because of a control they
 * did not notice. The repo already carries that exact incident from the other
 * direction, in status-line.ts: a user with $318 in the account asking the group
 * chat "Will it now start trading". Adding a button would make that question
 * correct.
 *
 * `canStart` exists and is fine: it drives a READINESS INDICATOR (is this owner
 * finished setting up?), never a gate on execution. This file pins the
 * distinction, because the two are one refactor apart.
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { describe, it } from "node:test";
import { stonesOf } from "../world/places/first/ending";
import { FIRST } from "../world/places/first/words";

const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
/** Comments stripped — this codebase argues in prose right next to the code. */
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:])\/\/[^\n]*/g, "$1 ");

/** Everything that draws, thinks or speaks in the new world, tests and what they stand on left out. */
const WORLD = new URL("../world/", import.meta.url);
const SOURCES = readdirSync(WORLD, { recursive: true, encoding: "utf8" })
  .filter((path) => /\.tsx?$/.test(path) && !/\.test\.|(^|\/)(stand-in|test-)/.test(path))
  .map((path) => [path, strip(readFileSync(new URL(path, WORLD), "utf8"))] as const);

describe("arming is automatic, and nothing offers to start an agent", () => {
  it("what is still missing before a first trade is what the owner has to do, and no start", () => {
    // Everything the software could do itself is not a step of theirs. A stone
    // named "start" would be one. (The stones and the one board under them are
    // drawn in world/places/first/pages.test.ts.)
    const all = stonesOf({ status: { balances: { ethWei: "0", cashUsdg: "0", vaultUsdg: "0" } }, opening: "trade" });
    assert.deepEqual(all.map((s) => s.id), ["permission", "dollars", "ether", "open", "look"]);
    assert.match(FIRST.sNeedLook, /is being picked up\. This takes a few minutes\. Don't sign again\./, "and once all is there, nothing is left to press");
    for (const said of [FIRST.sPermission, FIRST.sDollars, FIRST.sEther, FIRST.sOpen, FIRST.sLook, FIRST.sAddMoney, FIRST.sAddEther, FIRST.sHome]) assert.doesNotMatch(said, /\bstart\b/i);
  });

  it("no page has a start action", () => {
    // "Start again" is another thing: whoever pulled the rope signs a new
    // permission with it (world/places/home/start.test.ts).
    for (const [path, src] of SOURCES) {
      // What owners ask is listed word for word where the answers are looked up; those are their words, not a button.
      const drawn = path.startsWith("places/first/ask/") ? src.replace(/ways: "[^"]*"/g, "") : src;
      for (const forbidden of [/["'>]\s*Start trading/i, /["'>]\s*Start (?:your |the )?agent/i, /["'>]\s*Start\s*["'<]/, /startAgent/, /\/api\/start/]) {
        assert.ok(!forbidden.test(drawn), `${path} must not offer a start action: ${forbidden}`);
      }
    }
  });

  it("there is no start endpoint anywhere for one to call", () => {
    // The cheapest way a button comes back is a route appearing first.
    assert.throws(
      () => read("../app/api/start/route.ts"),
      /ENOENT/,
      "an /api/start route would be the thing a Start button posts to",
    );
  });

  it("canStart is a readiness signal, not an execution gate", () => {
    // Its two callers both use it to decide what to SHOW. If a third ever uses
    // it to decide whether to ARM, an owner who is fully set up but momentarily
    // unreadable stops trading — and `canStart` reads an unreadable balance as
    // false BY DESIGN, which is right for a checklist and catastrophic for a gate.
    const src = read("./can-start.ts");
    assert.match(src, /does not treat an UNREADABLE balance as a funded one/);
    assert.ok(
      !/arm|execute|trade\(/i.test(strip(src).replace(/canStart|can this agent actually begin trading/gi, "")),
      "can-start must not grow an execution concern",
    );
  });
});
