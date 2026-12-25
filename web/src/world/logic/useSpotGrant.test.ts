/**
 * WHEN A BUTTON OF THE PERMISSION SCREEN IS DEAD.
 *
 * stopOrRevoke, renewKey and onRestore repeat their own conditions inside; the
 * other two, discard and re-arm, trust the button that calls them. A new
 * drawing gets every condition by name, and this holds each name to the words
 * the old drawing writes on the same button, so neither can lose one alone.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const HOOK = readFileSync(new URL("./useSpotGrant.ts", import.meta.url), "utf8");
const SCREEN = readFileSync(new URL("../../terminal/screens/Wallet.tsx", import.meta.url), "utf8");
/** On the screen `grant` is known to be there; in the hook it may not be yet. */
const same = (s: string) => s.replace(/grant\?\./g, "grant.").replace(/\s+/g, " ").trim();
const named = (name: string) => {
  const found = new RegExp(`\\n  const ${name} = ([^;]*);\\n`).exec(HOOK);
  assert.ok(found, `${name} is there`);
  return same(found[1]!);
};
/** The `disabled` written on the button that calls `press`, wherever it is drawn. */
const written = (press: string) => {
  const all = [...SCREEN.matchAll(/<button\b[\s\S]*?<\/button>/g)].map((m) => m[0]).filter((b) => b.includes(press));
  assert.ok(all.length > 0, `a button calls ${press}`);
  return all.map((b) => same(/disabled=\{([\s\S]*?)\}(?=[\s>])/.exec(b)?.[1] ?? "nothing disables it"));
};

describe("the conditions a new drawing gets by name are the old buttons' own", () => {
  for (const [name, press, times] of [
    ["stopBlocked", "void stopOrRevoke(false)", 1],
    ["revokeBlocked", "void stopOrRevoke(true)", 1],
    ["reArmBlocked", "onClick={reArmOrReview}", 1],
    ["discardBlocked", "void discard()", 2],
    ["restoreBlocked", "void onRestore()", 1],
    ["renewBlocked", "void renewKey()", 1],
  ] as const) {
    it(`${name}: ${press}`, () => {
      const buttons = written(press);
      assert.equal(buttons.length, times);
      for (const disabled of buttons) assert.equal(disabled, named(name));
      assert.match(HOOK, new RegExp(`\\n  return \\{[\\s\\S]*\\b${name},`), "and it is handed to the drawing");
    });
  }
});

describe("what a screen may draw", () => {
  it("nothing but a check until the server has answered, and a failed check is not an answer", () => {
    assert.match(HOOK, /serverArmed === null \? \(accountReadFailed \? "failed" : "checking"\) : "ready"/);
    assert.match(SCREEN, /if \(phase !== "ready"\) return /);
  });
});
