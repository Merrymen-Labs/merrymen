/**
 * WHAT THE WALLET MAY BE ASKED TO SIGN, held at the check itself.
 *
 * SolanaScreen.test.ts walks the page through it and SolanaServerContract.test.ts
 * runs the server's own bytes through it. This holds the refusals neither of
 * them reaches: an answer for another key or vault, and bytes that need a second
 * signature or load accounts the page cannot see.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { address, appendTransactionMessageInstructions, compileTransaction, compressTransactionMessageUsingAddressLookupTables, createTransactionMessage,
  getBase64EncodedWireTransaction, setTransactionMessageFeePayer, setTransactionMessageLifetimeUsingBlockhash, type Blockhash, type Instruction } from "@solana/kit";
import { base58Encode } from "../../../../packages/core/src/ids";
import { buildCreateSolanaSessionInstruction, deriveSolanaVaultAddress, SOLANA_VAULT_LOCAL_TEST_PROGRAM } from "../../../../packages/core/src/solana-live";
import { checkPreparedPermission, readOwnerPaidTransaction, type PreparedPermission } from "./solana-permission";

const key = (byte: number) => base58Encode(new Uint8Array(32).fill(byte));
const OWNER = key(3), SESSION = key(7), OTHER = key(9), PROGRAM = SOLANA_VAULT_LOCAL_TEST_PROGRAM;
const limits = { perTradeUsdg: "10000000", dailyUsdg: "50000000", perTradeWsol: "250000000", dailyWsol: "1000000000", maxOpsPerDay: 20, maxDrawdownBps: 2000, expiresAtMs: 1_800_000_000_000 };

function message(instructions: Instruction[]) {
  return setTransactionMessageLifetimeUsingBlockhash({ blockhash: address("11111111111111111111111111111111") as unknown as Blockhash, lastValidBlockHeight: 1n },
    setTransactionMessageFeePayer(address(OWNER), appendTransactionMessageInstructions(instructions, createTransactionMessage({ version: 0 }))));
}
const wire = (instructions: Instruction[]) => getBase64EncodedWireTransaction(compileTransaction(message(instructions)));
async function permission(change: Partial<PreparedPermission> = {}) {
  const vault = await deriveSolanaVaultAddress(PROGRAM, OWNER);
  const session = buildCreateSolanaSessionInstruction({ programAddress: PROGRAM, vault, owner: OWNER, session: SESSION, perTrade: BigInt(limits.perTradeUsdg), daily: BigInt(limits.dailyUsdg),
    perTradeWsol: BigInt(limits.perTradeWsol), dailyWsol: BigInt(limits.dailyWsol), maxOps: limits.maxOpsPerDay, expiresAt: BigInt(limits.expiresAtMs / 1000) });
  const setup: PreparedPermission = { transactionBase64: wire([session]), programId: PROGRAM, vault, session: SESSION, expiresAtMs: Date.now() + 60_000, ...change };
  return () => checkPreparedPermission(setup, { owner: OWNER, programId: PROGRAM, vault, session: SESSION }, limits);
}

test("the permission this page asked for is read back as its own limits", async () => {
  assert.deepEqual((await permission())(), { perTradeUsdg: "10000000", dailyUsdg: "50000000", perTradeWsol: "250000000", dailyWsol: "1000000000",
    maxOpsPerDay: 20, expiresAtSeconds: "1800000000", priorityFeeLamports: "0" });
});

test("an answer for another key, another vault or another program is refused, whatever its bytes say", async () => {
  assert.throws(await permission({ session: OTHER }), /names a different session\. Nothing was signed\./);
  assert.throws(await permission({ vault: OTHER }), /names a different vault\. Nothing was signed\./);
  assert.throws(await permission({ programId: OTHER }), /names a different vault\. Nothing was signed\./);
});

test("only bytes the owner alone signs and pays for, with every account in plain sight, are read at all", () => {
  const pay = (accounts: Instruction["accounts"]): Instruction => ({ programAddress: address(PROGRAM), data: Uint8Array.of(1), accounts });
  const mine = { address: address(OWNER), role: 3 }, theirs = address(OTHER);
  assert.equal(readOwnerPaidTransaction(wire([pay([mine, { address: theirs, role: 1 }])]), OWNER)?.instructions.length, 1);
  assert.equal(readOwnerPaidTransaction(wire([pay([mine, { address: theirs, role: 1 }])]), OTHER), null, "someone else pays");
  assert.equal(readOwnerPaidTransaction(wire([pay([mine, { address: theirs, role: 2 }])]), OWNER), null, "a second signature");
  const table = { [address(key(11))]: [theirs] } as Parameters<typeof compressTransactionMessageUsingAddressLookupTables>[1];
  const hidden = compressTransactionMessageUsingAddressLookupTables(message([pay([mine, { address: theirs, role: 1 }])]), table);
  assert.equal(readOwnerPaidTransaction(getBase64EncodedWireTransaction(compileTransaction(hidden)), OWNER), null, "an account loaded from a lookup table");
});
