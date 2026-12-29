/** Which holdings the hunt's own rules may sell: the worker's own lines, run on a book of made-up holdings. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const CODE = readFileSync(new URL("./index.ts", import.meta.url), "utf8");
const from = CODE.indexOf("  async function trenchOpen(): Promise<OpenPosition[]> {"), to = CODE.indexOf("\n  }\n", from) + 5;
const STOCK = { symbol: "TSLA", address: "0x00000000000000000000000000000000000000a1", kind: "stock", decimals: 18 };
const FUND = { symbol: "SPY", address: "0x00000000000000000000000000000000000000a2", kind: "etf", decimals: 18 };
const COIN = { symbol: "PONS", address: "0x00000000000000000000000000000000000000b1", kind: "memecoin", decimals: 18 };
const CAME = { symbol: "CASHCAT", address: "0x00000000000000000000000000000000000000b2", kind: "memecoin", decimals: 18 };

async function open(paper: boolean): Promise<{ symbol: string; entrySec: number }[]> {
  assert.ok(from > 0 && to > from, "the worker still lists its open coins here");
  const js = ts.transpileModule(CODE.slice(from, to), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
  // Every purchase leaves an entry row, whoever asked for it; what was sent in from outside has none.
  const run = new Function("watchTokens", "paper", `
    const active = { agentId: "a", grant: {}, limits: {} }, autoTrench = null, autoTrenchBalances = new Map(), lastLiquidityUsd = new Map(), vaultMemory = {};
    const paperActive = () => paper, grantTrencher = () => null, baseTokenAddress = () => false, upgradeTrenchEntry = async () => false;
    const getBasis = async () => ({ qtyRaw: 10n ** 18n, costUsdg: 2500000n });
    const getTrenchEntry = async (_, __, symbol) => symbol === "CASHCAT" ? null : { entrySec: 1000, liquidityUsd: 50000 };
    ${js}
    return trenchOpen();`) as (watch: unknown[], paper: boolean) => Promise<{ symbol: string; entrySec: number }[]>;
  return run([STOCK, FUND, COIN, CAME], paper);
}

for (const [book, paper] of [["real money", false], ["practice", true]] as const) {
  test(`${book}: a coin that was bought is the hunt's to sell; a stock the owner ordered and a coin sent in are not`, async () => {
    assert.deepEqual((await open(paper)).map((p) => [p.symbol, p.entrySec]), [["PONS", 1000]]);
  });
}
