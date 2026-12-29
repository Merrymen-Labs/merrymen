/** The vault for new coins cannot be proved (its factory's hash is missing or another one's): nothing is traded, and an owner's order is answered. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { drainOnUnreadTick } from "./command-wake";
import { createTickBook } from "./order-gate";
import { trencherHashLine } from "./orchestrator";

const CODE = readFileSync(new URL("./index.ts", import.meta.url), "utf8");
const from = CODE.indexOf("      if (!autoTrench) {\n        trenchNotice("), to = CODE.indexOf("\n      }\n", from) + 9;

async function tick(refused: boolean): Promise<{ went: boolean; answered: unknown[] }> {
  assert.ok(from > 0 && to > from, "the tick still stops here while the vault is unread");
  const js = ts.transpileModule(CODE.slice(from, to), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
  const answered: unknown[] = [];
  const run = new Function("autoTrenchRefused", "drainOnUnreadTick", "tickBook", "answered", `return (async () => {
    const autoTrench = null, active = { agentId: "a" }, plan = { kind: "regular" }, trenchNotice = () => {}, buyNotes = { blocked() {} };
    const runQueuedCommand = async (agent, reads) => { answered.push([agent, reads.marketUnreadable]); };
    ${js}
    return true;
  })()`) as (...a: unknown[]) => Promise<boolean | undefined>;
  return { went: !!(await run(refused, drainOnUnreadTick, createTickBook(), answered)), answered };
}

test("before the first look an order waits; once a look was refused it is answered as on an unread market, and nothing trades either way", async () => {
  assert.deepEqual(await tick(false), { went: false, answered: [] });
  assert.deepEqual(await tick(true), { went: false, answered: [["a", true]] });
});

test("the service says at its start that the hash is missing, and says nothing when it is there", () => {
  assert.match(trencherHashLine({})!, /^\[alert\] TRENCHER_FACTORY_CODE_HASH is missing/);
  assert.match(trencherHashLine({ TRENCHER_FACTORY_CODE_HASH: "0x12" })!, /is no hash/);
  assert.equal(trencherHashLine({ TRENCHER_FACTORY_CODE_HASH: `0x${"a1".repeat(32)}` }), null);
});
