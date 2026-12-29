/**
 * A CONFIRMATION THAT UNDERSTATES WHAT IT MOVES IS NOT A CONFIRMATION.
 *
 * The recovery ENGINE has swept the class vault since `recover.ts:591-638`, and
 * `class-owner-recovery.test.ts` pins that. But that file reads `recover.ts` and
 * `recover-cli.ts` — the engine and its JSON wire — and neither is a surface a
 * human ever looks at. The two that are, `cli/bin.mjs` and the web app's page for
 * taking money out, were never asserted on at all, and both were wrong in the
 * same way: they built their disclosure from `balances` alone.
 *
 * `balances` is what the ACCOUNT holds. A class position lives in a separate
 * PonsClassVault contract, so it is in no entry.
 *
 * MEASURED 2026-09-12 on Shogun (account 0x05a198A6…, vault 0x3fcdde6e…): the
 * owner would have been asked to type `sweep` against the words
 *
 *     about to sweep 20.000000 USDG
 *
 * while the operation also moved 1,063,408.141815 DOGGOS out of the vault. And
 * had the account held no USDG — the ordinary case for a book that is purely
 * class positions — `cli/bin.mjs` would have returned "nothing to recover"
 * BEFORE the prompt, making recovery unreachable for exactly the positions the
 * vault exists to hold. The page printed "This account is empty".
 *
 * These are source-read assertions, in the idiom of
 * `app/settings/honesty.test.ts`: what is being pinned is that these files ASK
 * for the vault at all; `cli/bin.mjs` is an interactive prompt around a child
 * process. The page itself is drawn with this very account, down to the last
 * digit, in web/src/world/places/money/out.test.ts.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BIN = readFileSync(path.join(__dirname, "..", "..", "cli", "bin.mjs"), "utf8");
const page = (file: string) => readFileSync(path.join(__dirname, "..", "..", "web", "src", "world", "places", "money", file), "utf8");
/** What is in the account and what lies apart from it, put together once; the list that shows it; the paper before the bow; and the words of both. */
const BAG = page("bag.ts"), LIST = page("out-bag.tsx"), PAPER = page("out-say.tsx"), WORDS = page("words.ts");
/** What the page knows and asks before a press; the page itself only draws it. */
const LOGIC = readFileSync(
  path.join(__dirname, "..", "..", "web", "src", "world", "logic", "useRecover.ts"),
  "utf8",
);

/**
 * Comments stripped. Both files now explain the defect by QUOTING it — the
 * strings "20.000000 USDG" and "1,063,408.141815 DOGGOS" appear in the prose —
 * so a bare search finds the explanation and reads it as the code.
 */
const code = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\/\/[^\n]*/g, " ");
const BIN_CODE = code(BIN);
const LOGIC_CODE = code(LOGIC);

describe("the CLI prompt discloses the class vault", () => {
  it("reads the holdings off the plan at all", () => {
    assert.match(BIN_CODE, /plan\.result\.classHoldings/, "the prompt must ask for the vault's contents");
    assert.match(BIN_CODE, /plan\.result\.classVault/, "and for the vault address");
  });

  it("STOPS SAYING 'nothing to recover' over a full vault", () => {
    // The engine's own early return already tests all three terms
    // (recover.ts:526). This is the line that did not, and it is the one that
    // returns before the owner is ever offered the prompt.
    assert.match(
      BIN_CODE,
      /balances\.length === 0 && heldWei === 0n && classHoldings\.length === 0/,
      "the emptiness test must count vault holdings as something to recover",
    );
  });

  it("prints the three headings, grouped by CUSTODY", () => {
    // Grouped rather than flattened because the two custodies behave
    // differently: the vault is emptied by a first operation and the account by
    // a second, and one comma-separated list cannot show that a whole contract
    // is being drained.
    assert.match(BIN_CODE, /CLASS VAULT/, "the vault must be named");
    assert.match(BIN_CODE, /SMART ACCOUNT/, "and the account");
    assert.match(BIN_CODE, /DESTINATION/, "and where it is all going");
  });

  it("the success receipt names everything that moved, vault included", () => {
    // The "recovered." line is what the chain carried out, which the engine
    // sends back: every row of the last operation, and a vault's coins became
    // such rows when they were brought into the account. The look from before
    // the sweep would also name what stayed behind.
    assert.match(BIN_CODE, /const \{ went, stayed \} = settled\(done\.result\)/);
    assert.match(BIN_CODE, /bold\("recovered\."\)\} \$\{went\}/);
    assert.doesNotMatch(BIN_CODE, /const list = \[\.\.\.classParts/, "the plan is no receipt");
    assert.match(readFileSync(new URL("./recover.ts", import.meta.url), "utf8"), /balances: movable,/, "and the engine sends back what moved");
  });

  it("the old flattened one-liner is gone", () => {
    // Anchored on the exact call that produced "about to sweep 20.000000 USDG".
    assert.doesNotMatch(
      BIN_CODE,
      /warn\(`about to sweep \$\{bold\(list\)\}`\)/,
      "the single-line disclosure must not come back",
    );
  });
});

describe("the web app's page discloses the class vault", () => {
  it("reads the holdings and the vault address", () => {
    assert.match(LOGIC_CODE, /classHoldings/, "the page must ask for the vault's contents");
    assert.match(LOGIC_CODE, /classVault/, "and for the vault address");
    assert.match(code(BAG), /\bvault = things\(r\.classHoldings\), fresh = things\(r\.newCoinVault\?\.holdings \?\? \[\]\)/, "and what is found in either vault is kept apart from what the account holds");
    assert.match(code(BAG), /\bgoes: things\(r\.balances\), vault, fresh,/);
  });

  it("cannot call an account with a funded vault 'empty' — nor 'blind'", () => {
    // Two claims, both of which were made from `balances` alone. `blind` matters
    // as much as `empty`: an unreadable label plus a readable vault is not
    // "nothing found".
    // Both ask one question, and it counts both vaults.
    assert.match(LOGIC_CODE, /const nothing = balances\.length === 0 && classHoldings\.length === 0 && newCoins\.length === 0;/, "what lies in either vault is something");
    assert.match(LOGIC_CODE, /const empty = known && nothing\b/, "empty must count the vault");
    assert.match(LOGIC_CODE, /const blind = known && nothing\b/, "and so must blind");
  });

  it("puts the three headings in the question, not a flat list", () => {
    assert.match(LOGIC_CODE, /"CLASS VAULT"/, "the vault must be named in the question");
    assert.match(LOGIC_CODE, /SMART ACCOUNT \$\{smartAccount/, "and the account");
    assert.match(LOGIC_CODE, /"DESTINATION"/, "and the destination");
  });

  it("shows the vault's holdings in the list and again on the paper before the bow, keyed by token not symbol", () => {
    // A class token's symbol is frequently unreadable and falls back to a short
    // address, which is not unique — two such holdings would collide on a
    // symbol key and React would drop one.
    assert.match(code(LIST), /\{bag\.vault\.map\(row\)\}/, "the holdings must be in the list");
    assert.match(code(PAPER), /<Things list=\{bag\.vault\} \/>/, "and on the paper");
    assert.match(code(BAG), /const address = b\.token \?\? b\.address/, "known by its token, which is unique");
    assert.match(code(BAG), /return \{ key: address \?\?/, "and that is the key");
    for (const source of [LIST, PAPER]) assert.match(code(source), /key=\{t\.key\}/, "in both");
  });

  it("says the vault is a separate one, because that is why it needs saying", () => {
    // An owner must be told why this money was not in the balance list, beside the list and on the paper.
    assert.match(WORDS, /\bvaultSay: "In a separate vault of yours"/);
    assert.match(WORDS, /\bvaultWhy: "It is emptied into the account first\. That makes two transactions\."/);
    assert.match(WORDS, /\bvaultsWhy: "What lies in a vault goes into the account first\. That makes \{n\} transactions\."/);
    assert.match(code(LIST), /say\("vaultSay"\)[\s\S]*bag\.vault\.map\(row\)[\s\S]*bag\.steps > 1 && <Why quiet>\{say\(bag\.steps === 2 \? "vaultWhy" : "vaultsWhy", \{ n: bag\.steps \}\)\}/);
    assert.match(code(PAPER), /say\("fromVault"\)[\s\S]*<Things list=\{bag\.vault\} \/>[\s\S]*bag\.steps > 1 && <p className="mny-stay">\{say\("vaultsWhy", \{ n: bag\.steps \}\)\}/);
    assert.match(code(BAG), /\bsteps: stepsOut\(vault\.length, fresh\.length\)/);
  });
});
