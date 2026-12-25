/**
 * TAKING THE MONEY OUT, HELD TO THE OLD PANEL.
 *
 * A new drawing gets by name what the old panel writes on its buttons: when
 * each is dead, what each press does, and which picture belongs to which state.
 * This holds the names to the old panel's own words, so neither can lose a
 * condition alone. What the panel does with money is components/
 * recover-privy-flow.test.ts and worker/src/recovery-*.test.ts.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const HOOK = readFileSync(new URL("./useRecover.ts", import.meta.url), "utf8");
const PANEL = readFileSync(new URL("../../components/RecoverPanel.tsx", import.meta.url), "utf8");
const flat = (s: string) => s.replace(/\s+/g, " ").trim();
const named = (name: string) => {
  const found = new RegExp(`\\n  const ${name} = ([^;]*);\\n`).exec(HOOK);
  assert.ok(found, `${name} is there`);
  assert.match(HOOK, new RegExp(`\\n  return \\{[\\s\\S]*\\b${name},`), `${name} is handed to the drawing`);
  return flat(found[1]!);
};

describe("what a new drawing gets by name is what the old panel wrote", () => {
  it("both presses, word for word", () => {
    for (const name of ["check", "recover"]) assert.ok(flat(PANEL).includes(`onClick={${named(name)}}`), name);
  });

  it("when each button is dead", () => {
    const buttons = [...PANEL.matchAll(/<button\b[\s\S]*?<\/button>/g)].map((m) => flat(m[0]));
    for (const [press, name] of [["checkInBrowser()", "checkBlocked"], ["sweepInBrowser()", "recoverBlocked"]] as const) {
      const [button, ...more] = buttons.filter((b) => b.includes(press));
      assert.ok(button && more.length === 0, `one button calls ${press}`);
      assert.equal(/disabled=\{([^}]*)\}/.exec(button)?.[1], named(name), name);
    }
  });

  it("when an address is not one yet", () => {
    assert.ok(flat(PANEL).includes(`{${named("addressUnfinished")} && (`));
  });

  it("the four pictures, in the old order: closed, reading, the result, the form", () => {
    assert.match(flat(HOOK), /!open \? "closed" : loadingCtx \|\| !savedKnown \? "reading" : result \? "result" : "form";/);
    assert.match(flat(PANEL), /\{!open \? \( .* \) : loadingCtx \? \( .* \) : result \? \( .* \) : \( /);
  });
});
