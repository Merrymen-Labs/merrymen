import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { MONEY } from "../world/places/money/words";
import { FIRST } from "../world/places/first/words";
import { STOP } from "../world/logic/stop-words";

/**
 * KILLING AN AGENT MUST NOT DESTROY THE ONLY COPY OF THE OWNER KEY.
 *
 * `mintGrant` deliberately omits `demoOwnerPrivateKey` from the payload it sends
 * the server when hosted, so that the server is never custodian of an owner key.
 * The consequence is that the browser's localStorage holds the ONLY copy in
 * existence — and `clearGrant()` was a bare `removeItem`.
 *
 * Three call sites reached it, including the kill switch, whose own comment read
 * "server unreachable — still destroy the local key below". So pressing KILL on
 * the hosted service permanently removed the ability to withdraw, for anyone,
 * while the UI said "grant destroyed · worker halts on its next tick". The funds
 * remain on-chain and become unreachable by construction.
 *
 * These are source assertions rather than behavioural ones on purpose: the
 * module is browser-only (it touches `localStorage` at import-scope paths) and
 * the property worth pinning is structural — that the archive happens BEFORE the
 * removal, in this function, forever.
 */

const SESSION = readFileSync(new URL("./session.ts", import.meta.url), "utf8");

/** The body of a top-level `export function <name>(...)` block. */
function bodyOf(src: string, name: string): string {
  const start = src.indexOf(`export function ${name}(`);
  assert.notEqual(start, -1, `${name} not found`);
  const open = src.indexOf("{", start);
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === "{") depth++;
    else if (src[i] === "}" && --depth === 0) return src.slice(open + 1, i);
  }
  throw new Error(`unbalanced braces in ${name}`);
}

test("clearGrant ARCHIVES before it removes — the key survives a kill", () => {
  const body = bodyOf(SESSION, "clearGrant");
  const archiveAt = body.indexOf("archivePreviousGrant");
  const removeAt = body.indexOf("removeItem");
  assert.notEqual(archiveAt, -1, "clearGrant must archive the grant before discarding it");
  assert.notEqual(removeAt, -1, "clearGrant must still remove the live grant");
  assert.ok(
    archiveAt < removeAt,
    "the archive must happen BEFORE the removal — after it, there is nothing left to copy",
  );
});

test("the server copy still omits the owner key — the reason this matters", () => {
  // If this ever stops being true the severity changes completely, so the two
  // facts are pinned together rather than in separate files that could drift.
  //
  // The condition gained a SECOND arm when Privy became a possible owner: a
  // Privy-owned grant has no key to omit, because merrymen never holds one.
  // Both arms are asserted, because either going missing is a different
  // disaster — dropping `hostedAs` posts a key to the server, and dropping the
  // binding check makes a Privy grant read `privateKey` off a signer that has
  // no such field.
  assert.match(
    SESSION,
    /hostedAs \|\| ownerSigner\.binding !== "legacy-wallet-owner-v1"/,
    "hosted grants must not send the owner key, and a privy owner has none to send",
  );
  assert.match(
    SESSION,
    /demoOwnerPrivateKey: ownerSigner\.privateKey/,
    "the browser copy of a browser-generated owner still carries its key",
  );
});

test("A PRIVY-OWNED GRANT HAS NO OWNER KEY ANYWHERE — and the trade-off is stated", () => {
  // The custody this file exists to protect changes shape rather than
  // disappearing. There is no localStorage key to destroy on a kill, which
  // removes that whole class of irreversible loss — and equally means merrymen
  // cannot sweep such an account from a backed-up key, because none exists.
  // Recovery for a Privy-owned Merryman is signer-based, so
  // the code must say so where somebody will read it.
  const at = SESSION.indexOf("export async function createPrivyOwnedWallet");
  assert.notEqual(at, -1, "the privy-owned mint path must exist");
  // Whitespace-normalised: a doc comment wraps, so a phrase that reads as one
  // sentence is several lines with ` * ` between them. Matching the raw text
  // would make this assertion fail on a reflow rather than on a real change.
  const doc = SESSION.slice(Math.max(0, at - 1400), at).replace(/\s*\*\s*/g, " ").replace(/\s+/g, " ");
  assert.match(doc, /no key for merrymen to hold/i);
  assert.match(doc, /same wallet signer in RecoverPanel/i, "the supported signer-based recovery path is stated");
});

test("the archive helper is keyed by account, so a kill cannot clobber another wallet", () => {
  // Private, so read it straight out of the source rather than via bodyOf.
  const at = SESSION.indexOf("function archivePreviousGrant(");
  assert.notEqual(at, -1, "the archive helper must exist");
  const body = SESSION.slice(at, at + 800);
  assert.match(body, /ARCHIVE_PREFIX/, "archives must be namespaced");
  assert.match(
    body,
    /prev\.smartAccount/,
    "and keyed by smart account, so archiving one wallet cannot clobber another",
  );
});

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

test("no stop tells the owner that their wallet is gone", () => {
  const all = read("../world/logic/useStopAll.ts");
  for (const [name, said] of Object.entries({ all, one: JSON.stringify(STOP), pages: JSON.stringify(MONEY) })) {
    assert.doesNotMatch(said, /destroy/i, `${name}: a stop must not describe itself as destroying anything`);
  }
  // Stopping all of a login says where the money is, before it is sent and after.
  for (const means of [STOP.allMeans, STOP.allMeansHere]) assert.match(means, /Nothing is sold or closed, no money moves, and their old keys are not cancelled on the chain\./);
  assert.match(all, /Existing assets remain in their accounts\./);
  // And so does each of the other ways to end it (world/places/money/end.test.ts draws them).
  assert.match(MONEY.enStays, /Your money stays, and so does your way to take it out/);
  assert.match(MONEY.enOther, /This account is opened by its recovery key alone, so keep that/);
  // The browser's copy goes through the archive above, and only after the service said yes: see world/logic/useStopAll.test.ts.
  assert.match(all, /clearGrant\(/);
  assert.doesNotMatch(all, /localStorage\.removeItem/);
});

test("AN ABSENT KEY IS NOT AN UNREADABLE KEY — the pages tell each truth", () => {
  // A tester with a working Privy account was shown "recovery key is only a
  // bunch of dots", then "couldn't read your owner key — don't fund this
  // account, and tell us". Nothing had gone wrong. A Privy-owned account HAS
  // no key here by design, and reading its absence as a failure warned
  // somebody off funding an account that was fine — on the screen where being
  // wrong costs the most.
  //
  // The binding version is the durable signal, sealed into the grant at
  // signing time, so it cannot drift from what the account actually is.
  for (const page of ["first/key.tsx", "money/keyring.ts", "money/hand.tsx", "money/permission.tsx"]) {
    assert.match(read(`../world/places/${page}`), /isPrivyOwned\(/, `${page} must distinguish the two owner models`);
  }

  // The unreadable-key warning may still exist — it is correct for a legacy
  // grant — but it must be unreachable for a privy-owned one: which key opens
  // an account is decided by the binding first (keyring.test.ts), and the page
  // that asks for a key to be written down is behind the same question.
  const ring = read("../world/places/money/keyring.ts").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.ok(ring.indexOf("isPrivyOwned(grant)") > 0 && ring.indexOf("isPrivyOwned(grant)") < ring.indexOf("demoOwnerPrivateKey"), "the privy branch must be taken BEFORE any look for a key");
  assert.match(read("../world/places/money/permission.tsx"), /!isPrivyOwned\(grant\) && grant\.demoOwnerPrivateKey\) return <KeepIt/);

  // And whoever signed in with email or X must not be asked to confirm they
  // saved something that does not exist. Both pages are drawn and pressed in
  // world/places/first/pages.test.ts.
  const signIn = [FIRST.kHead, FIRST.kWhy, FIRST.kTick].join(" ");
  assert.doesNotMatch(signIn, /recovery key|saved/i, "nothing was shown, so nothing can be saved");
  assert.match(signIn, /nobody can get the money back\. Not even us\./, "the real trade-off must be stated instead");
  assert.match(read("../world/places/first/key.tsx"), /say\(login \? "kTick" : "kSaved"\)/);
});
