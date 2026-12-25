/**
 * WHAT A KILL ANSWERS, AND WHERE IT SENDS WHOEVER HAS TO FINISH IT BY HAND.
 *
 * Every answer that isn't a finished kill gives the whole address of the page
 * where it can be ended, and a word that stands on that page. The words are
 * read from the page itself, so a button that gets another name fails here.
 */
import { afterEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { killDoneText, type KillResult } from "./kill-confirm";
import { MONEY } from "../../../web/src/world/places/money/words";
import { WORLD } from "../../../web/src/world/words-world";

const was = { hosted: process.env.MERRYMEN_HOSTED, url: process.env.MERRYMEN_DASHBOARD_URL };
const set = (hosted: string | undefined, url?: string) => {
  for (const [k, v] of [["MERRYMEN_HOSTED", hosted], ["MERRYMEN_DASHBOARD_URL", url]] as const) if (v === undefined) delete process.env[k]; else process.env[k] = v;
};
afterEach(() => set(was.hosted, was.url));

const PAGE = "/grant#permission-security";
const UNFINISHED: Readonly<Record<string, KillResult>> = {
  "the server deletes it, and a tick may be missing": { ok: true, revocation: "queued", archived: null },
  "no tick can follow": { ok: true, revocation: "queued", archived: null, confirmed: false },
  "the server was not told": { ok: true, revocation: "failed", archived: null },
  "it could not be done at all": { ok: false, reason: "the linked Perps owner could not be verified" },
};

describe("a kill that isn't finished", () => {
  for (const [name, r] of Object.entries(UNFINISHED)) {
    it(`${name}: the whole address, and a button that stands there`, () => {
      set("1");
      const text = killDoneText(r);
      assert.ok(text.includes(`https://app.merrymen.dev${PAGE}`), text);
      const said = text.replace(/&amp;/g, "&");
      assert.ok([MONEY.enThrow, MONEY.enAll].some((word) => said.includes(`“${word}”`)), text);
      assert.doesNotMatch(text, /&(?!amp;|lt;|gt;)/, "Telegram refuses a bare &");
    });
  }

  it("the red Stop is called what it is called on every page", () => {
    set("1");
    assert.ok(killDoneText(UNFINISHED["the server was not told"]!).includes(`“${WORLD.stop}”`));
  });

  it("a self-hosted owner is sent to their own machine", () => {
    set(undefined);
    assert.ok(killDoneText({ ok: false, reason: "the disk is full" }).includes(`http://localhost:3100${PAGE}`));
    set(undefined, "https://band.example/");
    assert.ok(killDoneText({ ok: false, reason: "the disk is full" }).includes(`https://band.example${PAGE}`));
  });
});

it("ONLY A MISSING PERMISSION IS “NOTHING TO KILL”: any other reason is a kill that did not happen", () => {
  assert.equal(killDoneText({ ok: false, reason: "no grant" }), "nothing to kill: no grant");
  assert.equal(killDoneText({ ok: false }), "nothing to kill: no grant");
  const text = killDoneText({ ok: false, reason: "EACCES: permission denied, open <grant.json>." });
  assert.doesNotMatch(text, /nothing to kill/);
  assert.match(text, /^⚠️ KILL SWITCH — not confirmed: EACCES: permission denied, open &lt;grant\.json&gt;\.\n/);
});
