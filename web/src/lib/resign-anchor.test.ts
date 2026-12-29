import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { SIGNED_IN_RELOAD_GAP_MS, shouldJumpToResign, shouldReloadAfterSignIn } from "./resign-anchor";

describe("landing on /grant#resign", () => {
  it("jumps once the section exists, and only for #resign", () => {
    assert.equal(shouldJumpToResign("#resign", false, true), true);
    assert.equal(shouldJumpToResign("#resign", false, false), false, "not yet rendered: wait for it");
    assert.equal(shouldJumpToResign("", false, true), false, "no anchor, no jump");
    assert.equal(shouldJumpToResign("#fund", false, true), false);
  });

  it("never twice — a later re-render must not drag the owner back up", () => {
    assert.equal(shouldJumpToResign("#resign", true, true), false);
  });
});

describe("reloading after a sign-in, without a loop", () => {
  const NOW = 1_790_000_000_000;

  it("reloads a page that has no agent to show yet", () => {
    assert.equal(shouldReloadAfterSignIn(false, 0, NOW), true);
  });

  it("leaves a page alone that already shows the agent", () => {
    assert.equal(shouldReloadAfterSignIn(true, 0, NOW), false);
  });

  it("never reloads twice in a minute — the guard against Privy's automatic sign-in loop", () => {
    assert.equal(shouldReloadAfterSignIn(false, NOW - 5_000, NOW), false);
    assert.equal(shouldReloadAfterSignIn(false, NOW - SIGNED_IN_RELOAD_GAP_MS, NOW), true);
  });

  it("with unreadable storage it cannot remember, so it does not reload at all", () => {
    assert.equal(shouldReloadAfterSignIn(false, null, NOW), false);
  });
});

describe("INVARIANT: the grant page wires both", () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
  /** The jump and the reload are the page's hook; the section is its drawing. */
  const logic = read("../world/logic/useSpotGrant.ts");

  it("the section keeps its anchor, and the page jumps to it through the rule above", () => {
    assert.match(read("../world/places/money/renewal.tsx"), /<div id="resign"/);
    assert.match(logic, /shouldJumpToResign\(window\.location\.hash, resignJumped\.current, present\)/);
    // wallet-renewal.test.ts executes delayed loading and subsequent renders:
    // the scroll must happen when the section appears, exactly once.
  });

  it("and the address opens the section itself: the link of Telegram and of every reminder never lands on a page about something else", () => {
    // What is drawn at it, signed in or out, is held by places/money/permission.test.ts.
    assert.match(read("../world/places/money/permission.tsx"), /const OPEN = \["resign", "renew", "limits"\];/);
  });

  it("the reload goes through the loop guard", () => {
    assert.match(logic, /shouldReloadAfterSignIn\(hasGrantRef\.current, lastAt, Date\.now\(\)\)/);
  });

  it("every sign-in announces itself: whatever page asks somebody to sign in, the others learn of it", () => {
    const root = new URL("../", import.meta.url), drawings = readdirSync(root, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".tsx") && !f.endsWith(".test.tsx"));
    const asks = drawings.filter((f) => /\buse(?:Privy|Wallet)SignIn\(\{/.test(read(`../${f}`))).sort();
    assert.ok(asks.includes("world/places/first/connect.tsx") && asks.includes("world/places/money/sign-in.tsx") && asks.includes("world/places/outside/SignIn.tsx") && asks.includes("world/places/money/huts/sign-in.tsx"), asks.join());
    for (const f of asks) {
      const source = read(`../${f}`);
      assert.match(source, /\bdone = \(\) => \{ announceSignedIn\(\); onDone\(\); \};/, f);
      // And nothing in it goes past that: the plain `onDone` is only what the announcement hands on.
      assert.equal((source.replace(/\/\*[\s\S]*?\*\//g, "").match(/onDone=\{onDone\}|onDone\(\)/g) ?? []).join(), "onDone()", f);
    }
  });
});
