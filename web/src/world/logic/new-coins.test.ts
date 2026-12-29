/** Where the vault for new coins is looked for, how it is called where it could not be read, and that nothing shown goes missing without a word. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { GRANT_TRENCHER } from "@merrymen/core";
import { TRENCHER_FACTORY } from "@/lib/trencher-permission";
import { NEW_COIN_PAST, NEW_COIN_VAULT, newCoinsAt, newCoinsFound, ofNewCoins, withShown, withUnlooked, type NewCoins } from "./new-coins";

const ACCOUNT = `0x${"a1".repeat(20)}`, ELSEWHERE = `0x${"b2".repeat(20)}`, VAULT = `0x${"f4".repeat(20)}`, OTHER = `0x${"f5".repeat(20)}`, FACTORY = `0x${"fa".repeat(20)}`;
const names = (vault: string, more = {}) => ({ smartAccount: ACCOUNT, chainId: 4663, grantFeatures: [GRANT_TRENCHER], trencherVaultAddress: vault, trencherFactoryAddress: FACTORY, ...more });

describe("where to look", () => {
  const at = (...permissions: Parameters<typeof newCoinsAt>[2]) => newCoinsAt(ACCOUNT, 4663, permissions)?.vault;

  it("in the vault that a permission of this account names, the server's before this browser's", () => {
    assert.equal(at(names(VAULT, { smartAccount: ACCOUNT.toUpperCase().replace("0X", "0x") })), VAULT);
    assert.equal(at(null, names(VAULT)), VAULT);
    assert.equal(at(names(VAULT), names(OTHER)), VAULT);
  });

  it("one that names none, is another account's, another network's, or never had that right, says nothing", () => {
    const { trencherVaultAddress: _, ...none } = names(VAULT);
    for (const p of [none, names(VAULT, { smartAccount: ELSEWHERE }), names(VAULT, { chainId: 46630 }), names(VAULT, { grantFeatures: [] }), names("0x12")]) {
      assert.equal(at(p), undefined);
      assert.equal(at(p, names(OTHER)), OTHER, "and stands in nobody's way");
    }
  });

  it("the factory is asked where nobody names one, and there are none on the test network", () => {
    assert.deepEqual(newCoinsAt(ACCOUNT, 4663, [null]), { vault: undefined, factory: TRENCHER_FACTORY });
    assert.equal(newCoinsAt(ACCOUNT, 46630, [names(VAULT, { chainId: 46630 })]), undefined);
  });
});

describe("what was found", () => {
  it("has the shape the command line prints", () => {
    const coin = { symbol: "0xabc0…0001", address: ELSEWHERE as `0x${string}`, raw: 700n, decimals: 9, amount: "0.0000007" };
    assert.deepEqual(newCoinsFound({ vault: VAULT as `0x${string}`, note: null, holdings: [coin, { ...coin, note: "raw" }] }), { vault: VAULT, note: null, holdings: [{ token: ELSEWHERE, symbol: "0xabc0…0001", amount: "0.0000007" }, { token: ELSEWHERE, symbol: "0xabc0…0001", amount: "0.0000007", note: "raw" }] });
    const cli = readFileSync(new URL("../../../../worker/src/recover-cli.ts", import.meta.url), "utf8");
    assert.match(cli, /newCoinVault: plan\.newCoinVault && \{\s*vault: [^\n]+\s*note: [^\n]+\s*holdings: [^\n]+\{ token: h\.address, symbol: h\.symbol, amount: h\.amount \}/);
  });

  it("none, and nobody looked, stay two things", () => { assert.equal(newCoinsFound(null), null); assert.equal(newCoinsFound(undefined), undefined); });

  it("what could not be read is known by the engine's own words", () => {
    const engine = readFileSync(new URL("../../../../worker/src/recover.ts", import.meta.url), "utf8");
    assert.ok(engine.includes(`unreadable.push("${NEW_COIN_VAULT}")`) && engine.includes(`unreadable.push(\`\${symbol} in ${NEW_COIN_VAULT}\`)`));
    assert.ok(engine.includes(`const GAVE_BACK = "${NEW_COIN_PAST}"`) && engine.includes("unreadable.push(GAVE_BACK)"));
    assert.deepEqual([NEW_COIN_VAULT, NEW_COIN_PAST, `USDG in ${NEW_COIN_VAULT}`, "USDG", "class vault", "ETH"].map(ofNewCoins), [true, true, true, false, false, false], "the ETH of an account may leave although nobody could read that vault's past");
  });
});

describe("what was shown and could not be looked for when it was sent", () => {
  it("is told to the engine by its tokens, and only where somebody looks at all", () => {
    const wallet = { smartAccount: ACCOUNT as `0x${string}`, chainId: 4663 }, at = { vault: VAULT, factory: FACTORY };
    assert.deepEqual(withShown({ ...wallet, newCoinVault: at }, [{ token: ELSEWHERE, symbol: "A", amount: "1" }]).newCoinVault, { ...at, shown: [ELSEWHERE] });
    assert.deepEqual(withShown({ ...wallet, newCoinVault: at }, []).newCoinVault, { ...at, shown: [] });
    assert.deepEqual(withShown(wallet, []), wallet);
  });

  const shown: NewCoins = { vault: VAULT, note: null, holdings: [{ token: ELSEWHERE, symbol: "0xb2b2…b2b2", amount: "5" }, { token: OTHER, symbol: "USDG", amount: "2" }] };
  const left = (unreadable?: string[], skipped?: { symbol: string; reason: string }[], was: NewCoins | null | undefined = shown) => withUnlooked({ txHash: "0x1", unreadable, skipped }, was).skipped;

  it("is named, all of it or the one coin, after what the engine names itself", () => {
    const moss = { symbol: "MOSS", reason: "it would not move" };
    assert.deepEqual(left([NEW_COIN_VAULT], [moss])!.map((s) => s.symbol), ["MOSS", "0xb2b2…b2b2", "USDG"]);
    assert.deepEqual(left(["PEPE", `USDG in ${NEW_COIN_VAULT}`])!.map((s) => s.symbol), ["USDG"]);
    assert.match(left([NEW_COIN_VAULT])![0]!.reason, /left where it is\. Take money out once more for it\.$/);
  });

  it("nothing is added where all of it was read, or nothing was shown", () => {
    assert.equal(left([], undefined), undefined);
    assert.equal(left(["USDG"], undefined), undefined, "the account's own dollars are another matter");
    assert.equal(left([NEW_COIN_VAULT], undefined, null), undefined);
    assert.equal(left(undefined, undefined, undefined), undefined);
  });
});
