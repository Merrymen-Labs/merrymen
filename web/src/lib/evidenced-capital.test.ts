/**
 * A CHART IS A PUBLISHED FIGURE TOO.
 *
 * The agent page refused to publish a return, "capital on record is not evidenced", and three lines below it drew a growth
 * chart labelled -4.1% from the same data at the same moment. The growth index takes each deposit and withdrawal out of what
 * the book is worth, so that what remains is the agent's doing. It inherits those flows wholesale: three opening balances of
 * 10 USDG each, inferred from a change of the balance and deposited by nobody, were divided out of a book that never got them.
 *
 * So one flag goes with a profile, `contributionsEvidenced`, and it is the worker's own verdict. `funded` is not it: that only
 * says that rows exist, and three phantom rows satisfy it. That the page draws no line and says why without the flag is proven
 * on the whole app in world/places/agents/returns.test.ts. Here the profile is read from a small ledger, as the server does.
 */
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import type { PublicIdentity } from "@merrymen/identity-store";
import { wrapSqlite } from "../../../worker/src/db";
import { applyLedgerSchema } from "../../../worker/src/store";
import { profileOf } from "./read-agent";

const ACCOUNT = "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", TENANT = "0xcccccccccccccccccccccccccccccccccccccccc", T0 = 1_756_000_000, DAY = 86_400;
const identity: PublicIdentity = { tenant: TENANT, slug: "canary", accounts: [ACCOUNT], createdAt: 100, updatedAt: 100 };

/** The canary: three times 10 USDG that nobody put in, and a book worth 10, a day later 9.59. `known` is what the worker wrote about it. */
async function profile(known: number | null, flows = 3) {
  const raw = new DatabaseSync(":memory:"), db = wrapSqlite(raw);
  try {
    await applyLedgerSchema(db);
    await db.prepare(`INSERT INTO agents (smart_account, name, owner_address, session_key_address, chain_id, caps, granted_at, expires_at, status, mode, epoch, beat_at, contributions_known, created_at)
      VALUES (?, 'Canary', ?, '0x01', 4663, '{}', 0, ?, 'armed', 'live', 1, ?, ?, 100)`).run(ACCOUNT, TENANT, T0 + 30 * DAY, T0 + DAY, known);
    for (let i = 0; i < flows; i++) await db.prepare(`INSERT INTO flows (agent_id, epoch, direction, amount_usdg, tx_hash, source, at) VALUES (?, 1, 'in', 10, NULL, 'inferred', ?)`).run(ACCOUNT, T0 - 60 + i);
    for (const [at, equity] of [[T0, 10], [T0 + DAY, 9.59]] as const) await db.prepare(`INSERT INTO equity (agent_id, eth_wei, cash_usdg, vault_usdg, equity_usdg, at, epoch, mode) VALUES (?, '0', ?, 0, ?, ?, 1, 'live')`).run(ACCOUNT, equity, equity, at);
    return (await profileOf(db, identity, true))!;
  } finally { raw.close(); }
}

test("three deposits that nobody made count as a book with money in it, and not as evidence", async () => {
  const p = await profile(0);
  assert.equal(p.funded, true, "so whoever asks only for this lets the figure through");
  assert.equal(p.contributionsEvidenced, false); assert.equal(p.pnlBps, null, "and no return is published either");
});
test("the flag is the worker's verdict and nothing worked out here: not judged yet is not a yes", async () => {
  assert.equal((await profile(null)).contributionsEvidenced, false);
  assert.equal((await profile(1)).contributionsEvidenced, true, "once the deposit is proven from the chain, the page draws again");
});
test("nothing put in at all is its own case", async () => { const p = await profile(1, 0); assert.equal(p.funded, false); assert.equal(p.pnlBps, null); });
