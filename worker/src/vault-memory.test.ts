import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createVaultMemory } from "./vault-memory";

const V = "0x00000000000000000000000000000000000000aA", A = "0x00000000000000000000000000000000000000a1", B = "0x00000000000000000000000000000000000000b2";
const vault = () => {
  const asked: string[] = [], cost = { [A]: 2_500_000n, [B]: 5_000_000n } as Record<string, bigint>;
  const v = { asked, cost, silent: false, gate: null as Promise<void> | null };
  return { v, memory: createVaultMemory(async (_, token) => { asked.push(token); const c = cost[token]!; await v.gate; if (v.silent) throw new Error("timed out"); return { cost: c, entryAt: 7n }; }) };
};

test("asked once for as long as the same number is held, and answered while the chain is silent", async () => {
  const { v, memory } = vault();
  assert.deepEqual(await memory.of(V, A, 10n), { cost: 2_500_000n, entryAt: 7n });
  v.silent = true;
  assert.equal((await memory.of(V, A, 10n)).cost, 2_500_000n);
  assert.equal(v.asked.length, 1);
});

test("another number is another cost, and one nobody could read is an error and not a coin that is not held", async () => {
  const { v, memory } = vault();
  await memory.of(V, A, 10n); v.cost[A] = 1_250_000n;
  assert.equal((await memory.of(V, A, 5n)).cost, 1_250_000n);
  v.silent = true;
  await assert.rejects(memory.of(V, A, 4n), /timed out/); await assert.rejects(memory.of(V, B, 1n), /timed out/);
});

test("after a trade is booked everything is asked again, also an answer that was still on its way", async () => {
  const { v, memory } = vault(); let open!: () => void; v.gate = new Promise((r) => { open = r; });
  const early = memory.of(V, A, 10n); memory.forget(); v.cost[A] = 9n; open(); await early; v.gate = null;
  assert.equal((await memory.of(V, A, 10n)).cost, 9n);
});

test("the worker lists its open coins from it, and forgets with every fill it books", () => {
  const src = readFileSync(new URL("./index.ts", import.meta.url), "utf8");
  assert.match(src, /const \{ cost, entryAt \} = await vaultMemory\.of\(autoTrench\.custody\.vault, t\.address, custodyQty\);/);
  const book = src.slice(src.indexOf("async function bookFill("), src.indexOf("async function bookFill(") + 900);
  assert.match(book, /vaultMemory\.forget\(\);/);
});
