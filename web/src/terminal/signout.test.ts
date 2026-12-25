/**
 * SIGNING OUT HAS TO END BOTH SESSIONS, OR IT ENDS NEITHER.
 *
 * The button POSTed `/api/auth/logout` and stopped there. That clears the
 * SERVER cookie and leaves Privy authenticated in the browser — and
 * `PrivySignIn`'s prove-on-authenticated effect fires immediately, re-proves,
 * and mints a fresh session. Reported verbatim: "I signed out and it forcefully
 * signed me back in."
 *
 * There is no way out of that loop from the UI, which also means no way to sign
 * in as a DIFFERENT wallet — so it blocked standing up a second account, which
 * is exactly what it was blocking when it was found.
 *
 * Source-read, in the idiom of app/settings/honesty.test.ts: these are
 * properties of how the flow is WRITTEN. A render test would mount a Privy
 * provider that has no session to end and prove nothing about the race.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

/** The sign-out: which session ends first, then its button. */
const SIGNOUT = readFileSync(new URL("../world/logic/useSignOut.ts", import.meta.url), "utf8")
  + readFileSync(new URL("./SignOut.tsx", import.meta.url), "utf8");
const place = (path: string) => readFileSync(new URL(`../world/places/${path}`, import.meta.url), "utf8");
/** The sign-in: what it knows and proves, then what it draws. */
const PRIVY = readFileSync(new URL("../world/logic/usePrivySignIn.ts", import.meta.url), "utf8")
  + readFileSync(new URL("./PrivySignIn.tsx", import.meta.url), "utf8");

/** Comments stripped — this repo explains its refusals where it makes them. */
const code = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");

describe("sign out ends the browser session too", () => {
  it("the re-sign-in effect it has to beat still exists", () => {
    // If this guard ever stops depending on `authenticated`, the ordering below
    // is no longer load-bearing and this whole file should be re-read.
    assert.match(code(PRIVY), /if \([^\n]*!authenticated[^\n]*\) return;/);
  });

  it("calls Privy logout BEFORE clearing the server cookie", () => {
    // The order is the fix. Clear the cookie first and the effect can win the
    // race and re-prove; log out of Privy first and `authenticated` is already
    // false, so the guard holds.
    const fn = code(SIGNOUT).slice(code(SIGNOUT).indexOf("function useSignOutWithPrivy"));
    const body = fn.slice(0, fn.indexOf("function useSignOutServerOnly"));
    const privyAt = body.indexOf("await logout()");
    const serverAt = body.indexOf("clearServerSession()");
    assert.ok(privyAt >= 0, "the Privy session must be ended");
    assert.ok(serverAt >= 0, "and so must the server session");
    assert.ok(privyAt < serverAt, "Privy must be logged out FIRST, or the effect re-signs you in");
  });

  it("still clears the server session when Privy logout throws", () => {
    // A half-sign-out that forgets the server is recoverable. One that leaves
    // Privy live is not — it just re-proves.
    const fn = SIGNOUT.slice(SIGNOUT.indexOf("function useSignOutWithPrivy"));
    assert.match(fn.slice(0, fn.indexOf("function useSignOutServerOnly")), /catch \{[\s\S]*?\}\s*try \{/);
  });

  it("does not call usePrivy where there is no provider", () => {
    // `Providers` renders NO PrivyProvider when Privy is disabled, so a
    // conditional hook would throw for those deployments. Two components,
    // branched on a build-time flag, each calling its hooks unconditionally.
    assert.match(SIGNOUT, /privyEnabled\(\) \? \(/);
    // Comment-stripped: the doc above names `usePrivy()` while explaining why
    // it is confined, so counting the raw text counts the explanation.
    assert.equal(
      (code(SIGNOUT).match(/usePrivy\(\)/g) ?? []).length,
      1,
      "exactly one component may call the hook",
    );
  });
});

describe("sign out is findable, and says who you are", () => {
  it("is on the page about me, in Settings, and wherever another sign-in is what is needed", () => {
    // Whoever wants another account comes by the page about money, and once
    // found no sign-out there at all: that is how this was reported, "no
    // logout button". It is asked before it is done, and sends nothing but
    // the end of the session: world/places/money/account.test.ts.
    for (const path of ["money/account.tsx", "money/out-door.tsx", "settings/things/account.tsx", "first/decide.tsx"]) assert.match(place(path), /useSignOut\(\{/, path);
    // From the permission and from the money one touch leads there.
    assert.match(place("money/permission.tsx"), /href="\/you#keys"/);
    assert.match(place("money/keys.tsx"), /href="\/you"/);
    assert.match(place("money/front.tsx"), /href="\/you"/);
  });

  it("shows the signed-in address, which no screen used to", () => {
    // The tenant address is the one fact that says which account you are
    // operating, and the owner had to be told it out of an API response.
    // That it stands there whole, and that no key does, is held where the page
    // is drawn: "the address of the sign-in is behind a word" and "whoever
    // keeps a key here is told that it stays" in world/places/money/account.test.ts.
    assert.match(place("money/account.tsx"), /<Address value=\{session\.address\}/);
  });
});
