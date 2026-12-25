import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

/**
 * WHAT A SAVE OF /settings SENDS, AND WHAT IT LEAVES BEHIND.
 *
 * A sibling investigation proved by mutation that seventeen separate
 * regressions to the grant and settings flows passed this repo's entire suite.
 * These are the ones that live in the form's logic, read from its source
 * because they are properties of every one of its fields. What the page shows
 * and what a press does — every control, the warnings, the keys, the providers,
 * Telegram groups, Fomo — is drawn and pressed beside it:
 * world/places/settings/{honesty,coins,telegram,fomo,save,reach}.test.ts.
 */

/** The form's logic with comments removed: it explains its refusals right where it makes them. */
const code = readFileSync(new URL("../../world/logic/useSettingsForm.ts", import.meta.url), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");

describe("a save sends only what somebody touched", () => {
  it("sends exactly the 32 fields save() guards", () => {
    // Every guard is "the user did not touch this, so do not overwrite it".
    // One dropped guard silently resets a setting to whatever the form had.
    //
    // 19 since officialCoinsEnabled, and the guard matters more for it than for
    // any of the eighteen: it is the one field that defaults ON, so an unguarded
    // send would write `false` for every owner who opened this screen and saved
    // anything at all — silently opting the fleet out of the coin list by
    // visiting a page.
    // 20 since classSnipeEnabled. Same reasoning as officialCoinsEnabled above,
    // pointing the other way: unguarded, an owner who opened this screen and
    // saved anything would send `false` and silently switch a running class
    // canary off mid-position.
    // 21 since liveTradingEnabled, and this guard is load-bearing in a way none
    // of the others are: unguarded, an owner who opened this screen and saved
    // anything at all would send whatever the form happened to hold for the
    // consent flag — either switching a live agent to paper mid-position, or
    // granting permission to spend real money. No other field here can do the
    // second thing.
    // 22 since assetMode. Unguarded, an owner who opened this screen and saved
    // anything at all would send whatever the form happened to hold and could
    // silently narrow what their agent trades — the same class of failure as the
    // consent flag above, one step less dangerous.
    // 23 includes the opt-in fast Trencher profile.
    // 26 since the three Telegram groups settings. Two of them default ON, so
    // unguarded they would write whatever the form held for every owner who
    // saved anything — silently taking a bot out of its groups, or switching
    // coin-looking off, by visiting a page.
    // 29 since the three Fomo research permissions (docs/fomo.md). One of them
    // (fomoDataAccess) defaults ON, so unguarded it would silently switch an
    // owner's lookups off by visiting the page.
    assert.equal((code.match(/if \(\w+ !== null\) body\.\w+ = \w+;/g) ?? []).length, 32);
  });
});

describe("nothing is left behind after a save", () => {
  it("EVERY FIELD save() SENDS IS CLEARED AFTER IT, so the screen shows the server's value", () => {
    // "THE SEVEN THAT WERE LEFT BEHIND": a toggle sent but not reset after the
    // save keeps showing the LOCAL value while `view` holds the server's, and
    // the two differ exactly when a write did not land. Derived from the
    // guards themselves, so a toggle added tomorrow is held to it too.
    // `save(` and not `save()`: it takes the "Move it here" answer to a 409
    // bot claim (lib/telegram-claims.ts), and the guards are the same either way.
    const save = code.slice(code.indexOf("async function save("));
    const saved = save.indexOf('setStatus("Changes saved")');
    const refetch = save.indexOf('const fresh = await fetch("/api/settings")');
    const resetEnd = save.indexOf("void loadTelegram();", saved);
    assert.ok(refetch > 0 && saved > refetch && resetEnd > saved, "saved values must be read back before clearing the draft");
    const reset = save.slice(saved, resetEnd);
    const guarded = [...save.slice(0, saved).matchAll(/if \((\w+) !== null\) body\.\w+ = \1;/g)].map((m) => m[1]!);
    assert.equal(guarded.length, 32, "every guard has the `if (x !== null) body.key = x;` shape");
    const left = guarded.filter((name) => !reset.includes(`set${name[0]!.toUpperCase()}${name.slice(1)}(null)`));
    assert.deepEqual(left, [], "sent by save() but not reset after it");
  });
});

describe("Telegram groups (docs/tg-groups.md)", () => {
  it("the three settings are guarded, sent under their exact keys, and on when nobody touched them", () => {
    // `telegramGroupsChattiness`, with "Groups": the other spelling trips the
    // web room's boundary test in the worker and is not a setting.
    assert.match(code, /if \(tgGroups !== null\) body\.telegramGroupsEnabled = tgGroups;/);
    assert.match(code, /if \(tgGroupCoins !== null\) body\.telegramGroupCoinsEnabled = tgGroupCoins;/);
    assert.match(code, /if \(tgChattiness !== null\) body\.telegramGroupsChattiness = tgChattiness;/);
    // Both switches default ON: without the default an unsaved owner would see
    // them off while the bot talked.
    assert.match(code, /view\.values\.telegramGroupsEnabled \?\? d\.telegramGroupsEnabled/);
    assert.match(code, /view\.values\.telegramGroupCoinsEnabled \?\? d\.telegramGroupCoinsEnabled/);
    assert.match(code, /view\.values\.telegramGroupsChattiness \?\? d\.telegramGroupsChattiness/);
  });
});

describe("Fomo monitoring and following say they are hosted only where they cannot run", () => {
  it("the flag is a RESOLVED self-hosted answer, never the unresolved one", () => {
    assert.match(code, /const fomoFleetOnly = hosted === false;/);
  });
});
