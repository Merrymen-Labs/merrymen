import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { newCoinsFor, recoveryWallets, settled } from "./recovery-wallets.mjs";
const address = n => `0x${n.repeat(40)}`;
test("recovery discovers active and archived Perps and legacy Spot independently, with paper off", async t => {
  const home = mkdtempSync(path.join(tmpdir(), "perps-recovery-discovery-")); t.after(() => rmSync(home, { recursive: true, force: true }));
  const save = (file, g) => { mkdirSync(path.dirname(path.join(home, file)), { recursive: true }); writeFileSync(path.join(home, file), JSON.stringify(g)); };
  save("grant.json", { smartAccount: address("1"), chainId: 4663 });
  save("grants/old.json", { smartAccount: address("2"), chainId: 4663 });
  save("accounts/perps/grant.json", { purpose: "perps", smartAccount: address("3"), chainId: 4663 });
  save("accounts/perps/grants/old.json", { purpose: "perps", smartAccount: address("4"), chainId: 4663 });
  save("accounts/perps/grants/duplicate.json", { purpose: "perps", smartAccount: address("3"), chainId: 4663 });
  const result = await recoveryWallets(home);
  assert.equal(result.unread.length, 0); assert.equal(result.wallets.length, 4);
  assert.deepEqual(result.wallets.map(w => [w.purpose, w.active]), [["spot", true], ["spot", false], ["perps", true], ["perps", false]]);
  assert.ok(result.wallets.filter(w => w.purpose === "perps").every(w => w.home === path.join(home, "accounts/perps")));
});
test("a permission that was made anew keeps what the one before it said about the vault for new coins, of the same account only", async t => {
  const home = mkdtempSync(path.join(tmpdir(), "recovery-vault-")); t.after(() => rmSync(home, { recursive: true, force: true })); mkdirSync(path.join(home, "grants"));
  const save = (file, g) => writeFileSync(path.join(home, file), JSON.stringify({ chainId: 4663, ...g })), named = { trencherVaultAddress: address("5"), trencherFactoryAddress: address("6") };
  save("grant.json", { smartAccount: address("1") }); save("grants/a.json", { smartAccount: address("1"), ...named }); save("grants/b.json", { smartAccount: address("1"), trencherVaultAddress: address("7") }); save("grants/c.json", { smartAccount: address("2") });
  assert.deepEqual((await recoveryWallets(home)).wallets.map(w => [w.g.smartAccount, w.g.trencherVaultAddress, w.g.trencherFactoryAddress]), [[address("1"), address("5"), address("6")], [address("2"), undefined, undefined]]);
});
test("corrupt and wrong-purpose files are disclosed, never treated as missing or another wallet", async t => {
  const home = mkdtempSync(path.join(tmpdir(), "perps-recovery-unread-")); t.after(() => rmSync(home, { recursive: true, force: true }));
  assert.deepEqual(await recoveryWallets(home), { wallets: [], unread: [] });
  mkdirSync(path.join(home, "accounts/perps"), { recursive: true });
  writeFileSync(path.join(home, "grant.json"), "{bad");
  writeFileSync(path.join(home, "accounts/perps/grant.json"), JSON.stringify({ smartAccount: address("1"), chainId: 4663 }));
  const result = await recoveryWallets(home); assert.equal(result.wallets.length, 0); assert.equal(result.unread.length, 2);
});
test("a key that was typed is told the factory that any permission on this machine names, of the same network and wallet only", t => {
  const was = process.env.NEXT_PUBLIC_TRENCHER_FACTORY; delete process.env.NEXT_PUBLIC_TRENCHER_FACTORY; t.after(() => { if (was !== undefined) process.env.NEXT_PUBLIC_TRENCHER_FACTORY = was; });
  const w = (purpose, chainId, trencherFactoryAddress) => ({ purpose, g: { chainId, trencherFactoryAddress } });
  assert.deepEqual(newCoinsFor([w("spot", 46630, address("1")), w("perps", 4663, address("2")), w("spot", 4663), w("spot", 4663, "0x12"), w("spot", 4663, address("3"))], 4663), { vault: "", factory: address("3") });
  assert.deepEqual(newCoinsFor([], 4663), { vault: "", factory: "" }, "and then it says that it did not look");
});
test("the command line asks for it, and says so when it did not look", () => {
  const bin = readFileSync(new URL("./bin.mjs", import.meta.url), "utf8");
  assert.match(bin, /newCoinVault = newCoinsFor\(kept, chainId\)/); assert.equal(bin.match(/if \(unlooked\) sayUnlooked\(\)/g)?.length, 2);
  assert.match(bin, /MERRYMEN_RECOVER_SHOWN: JSON\.stringify\(shown \?\? \[\]\)/); assert.match(bin, /shown: balances\.map\(\(b\) => b\.symbol\) \}\);/);
});
test("what is called recovered is what the chain carried out, and what stayed is named after it", () => {
  assert.deepEqual(settled({ balances: [{ symbol: "USDG", amount: "20" }], nativeSweptWei: "0", skipped: [{ symbol: "0x0c0c…0c0c", reason: "no" }], unreadable: ["PEPE"] }), { went: "20 USDG", stayed: "0x0c0c…0c0c, PEPE" });
  assert.deepEqual(settled({ balances: [], nativeSweptWei: "10000000000000000" }), { went: "0.010000 ETH", stayed: "" });
  assert.equal(settled({ balances: [], unreadable: ["what the vault for new coins gave back"] }).stayed, "", "a past that nobody could read is nothing that stayed");
  assert.match(readFileSync(new URL("../worker/src/recover.ts", import.meta.url), "utf8"), /const GAVE_BACK = "what the vault for new coins gave back";/);
  assert.match(readFileSync(new URL("./bin.mjs", import.meta.url), "utf8"), /recovered\."\)\} \$\{went\}/);
  assert.match(readFileSync(new URL("../worker/src/recover-cli.ts", import.meta.url), "utf8"), /nativeReservedWei: res\.nativeReservedWei\.toString\(\),\s*skipped: res\.skipped,\s*unreadable: res\.unreadable/);
});
