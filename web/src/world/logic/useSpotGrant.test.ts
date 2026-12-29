/**
 * WHEN A BOW OF THE PERMISSION IS DEAD.
 *
 * The hook asks again inside every one of them. A drawing gets every condition
 * by name; the conditions stand here in full, so none loses a part unnoticed,
 * and each drawn bow is held to its whole name. A page may add a reason of its
 * own to one, and never leave one out.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8").replace(/\s+/g, " ");
const HOOK = read("./useSpotGrant.ts");
const page = (name: string) => read(`../places/money/${name}`);

const WHEN = {
  stopBlocked: "securityBusy || renewing",
  revokeBlocked: "securityBusy || renewing || !revokeAck",
  reArmBlocked: "working",
  discardBlocked: "working",
  createBlocked: "isMainnet && !mainnetAck",
  restoreBlocked: "status !== null || createBlocked || !preview || !restoreRevocationAck",
  renewBlocked: "renewing || securityBusy || !renewalAck || capsInputInvalid || (chainId === MAINNET && grant?.chainId !== MAINNET && !mainnetAck)",
} as const;

describe("the conditions a drawing gets by name", () => {
  for (const [name, condition] of Object.entries(WHEN)) it(name, () => {
    assert.ok(HOOK.includes(` const ${name} = ${condition};`), `${name} is ${condition}`);
    assert.match(HOOK, new RegExp(` return \\{[^}]*\\b${name},`), "and it is handed to the drawing");
  });

  it("and the hook asks for the same again when it is pressed", () => {
    for (const again of [
      "if (!grant || securityBusy || renewing || (revoke && (!resignBy || !revokeAck))) return;",
      "if (!grant || !resignBy || renewing || securityBusy || !renewalAck || capsInputInvalid || (chainId === MAINNET && grant.chainId !== MAINNET && !mainnetAck)) return;",
      "if (status !== null || !preview || !restoreRevocationAck || createBlocked) return;",
      "async function reArm() { if (working) return;",
      "if (working || phase !== \"ready\") return;",
    ]) assert.ok(HOOK.includes(again), again);
  });
});

/** Every bow and board that calls `press`, with all that is written on it. */
const bows = (source: string, press: string) => [...source.matchAll(/<((?:Known)?Bow|Plate)\b.*?>(?=\{say)/g)].map((m) => m[0]).filter((b) => b.includes(press));

describe("each bow goes by the whole of its condition", () => {
  for (const [file, press, held] of [
    ["renewal.tsx", "g.renewKey()", "disabled={g.renewBlocked}"],
    ["end.tsx", "g.stopOrRevoke(true)", "disabled={g.revokeBlocked}"],
    ["end.tsx", "g.discard()", "busy={g.discardBlocked}"],
    // This one also waits for numbers that can be sealed, and for the reading of what the wallet holds.
    ["old-wallet.tsx", "brought.start", "disabled={g.restoreBlocked || g.capsInputInvalid || g.previewing}"],
  ] as const) it(`${file}: ${press}`, () => {
    const all = bows(page(file), press);
    assert.equal(all.length, 1, "one bow does it, and one only");
    const bow = all[0]!.match(/.*(<(?:Known)?Bow\b.*)$/s)?.[1] ?? "";
    assert.ok(bow, "what signs or throws away is a bow");
    assert.ok(bow.includes(held), `${held} is not on ${bow}`);
  });

  it("bringing a wallet back is asked for in one place, behind the same condition once more", () => {
    assert.match(page("brought.ts"), /if \(on \|\| g\.restoreBlocked \|\| g\.capsInputInvalid\) return;.*void g\.onRestore\(\)/);
    for (const other of ["old-wallet.tsx", "permission.tsx", "renewal.tsx", "end.tsx", "keys.tsx", "account.tsx"]) assert.doesNotMatch(page(other), /onRestore\(/, other);
  });
});

describe("what a page may draw", () => {
  it("nothing but a check until the server has answered, and a failed check is not an answer", () => {
    assert.match(HOOK, /serverArmed === null \? \(accountReadFailed \? "failed" : "checking"\) : "ready"/);
  });
});
