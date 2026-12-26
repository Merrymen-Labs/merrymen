/**
 * AN ORDER PLACED ON A PRACTISING AGENT SAYS SO, from the route to the file the
 * worker claims.
 *
 * An order waits for its worker, up to eight minutes hosted, and the agent can
 * be moved from practice to real trading inside that wait. The worker cannot
 * know what the owner was shown, so the route writes it down as it queues the
 * order (order-state.ts reportedPractice), and the worker refuses a marked
 * order on the live rail (worker/src/order-command.test.ts pins where).
 *
 * Driven through the real POST, self-hosted, with a ledger file of its own per
 * case: hosted-wallets.postgres.test.ts runs the same rule on the shared table.
 */
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, beforeEach, describe, it } from "node:test";

import { resetSettingsStoreForTest } from "@merrymen/settings-store";
import { claimCommandFile } from "../../../../../worker/src/command-files";
import { placedInPractice } from "../../../../../worker/src/order-gate";
import { POST } from "./route";

const KEYS = ["MERRYMEN_HOME", "MERRYMEN_HOSTED", "MERRYMEN_SETTINGS_FILE", "MERRYMEN_TELEGRAM_MAX_ACTION_USDG", "DATABASE_URL"] as const;
const original = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
const dirs: string[] = [];
/** As the grant spells it; the ledger row below is written in another case. */
const ACCOUNT = "0x00000000000000000000000000000000000000Ab";
let home = "";

beforeEach(() => {
  home = mkdtempSync(path.join(tmpdir(), "merrymen-practice-order-"));
  dirs.push(home);
  process.env.MERRYMEN_HOME = home;
  process.env.MERRYMEN_SETTINGS_FILE = path.join(home, "no-such-settings.json");
  process.env.MERRYMEN_TELEGRAM_MAX_ACTION_USDG = "100";
  delete process.env.MERRYMEN_HOSTED;
  delete process.env.DATABASE_URL;
  resetSettingsStoreForTest();
  writeFileSync(path.join(home, "grant.json"), JSON.stringify({ smartAccount: ACCOUNT }));
});
after(() => {
  for (const k of KEYS) {
    if (original[k] === undefined) delete process.env[k];
    else process.env[k] = original[k];
  }
  resetSettingsStoreForTest();
  for (const d of dirs) rmSync(d, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});

/** The ledger this agent's worker keeps, with the mode its last heartbeat reported. */
function ledger(rows: Array<{ account: string; mode: string | null }>) {
  const db = new DatabaseSync(path.join(home, "merrymen.db"));
  db.exec("CREATE TABLE IF NOT EXISTS agents (smart_account TEXT PRIMARY KEY, mode TEXT)");
  for (const r of rows) db.prepare("INSERT OR REPLACE INTO agents (smart_account, mode) VALUES (?, ?)").run(r.account, r.mode);
  db.close();
}

async function place(body: Record<string, unknown>) {
  const res = await POST(new Request("https://app.example.test/api/orders", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }));
  return { status: res.status, body: (await res.json()) as { id?: string; error?: string } };
}
const BUY = { side: "buy", symbol: "TSLA", usdgAmount: 5 };

describe("the mark on an order placed in practice", () => {
  it("is written when the agent last reported practising, for a buy, a sell and an energy buy alike", async () => {
    ledger([{ account: ACCOUNT.toLowerCase(), mode: "paper" }]);
    for (const order of [BUY, { ...BUY, side: "sell" }, { side: "buy", symbol: "MERRYMEN", usdgAmount: 20, purpose: "energy" }]) {
      assert.equal((await place(order)).status, 200);
      const claimed = claimCommandFile(home);
      assert.ok(claimed);
      assert.deepEqual(claimed.args, { ...order, practice: true });
      assert.equal(placedInPractice(claimed.args), true, "and the worker reads it as it was written");
    }
  });

  it("is not written for a live agent, one that has reported no mode, one with no row, or a machine with no ledger", async () => {
    const claims = async (why: string) => {
      assert.equal((await place(BUY)).status, 200, why);
      const claimed = claimCommandFile(home);
      assert.deepEqual(claimed?.args, BUY, why);
      assert.equal(placedInPractice(claimed?.args), false, why);
    };
    await claims("no ledger file");
    ledger([{ account: "0x00000000000000000000000000000000000000cd", mode: "paper" }]);
    await claims("another agent's practice is not this one's");
    ledger([{ account: ACCOUNT, mode: null }]);
    await claims("no mode reported yet");
    ledger([{ account: ACCOUNT, mode: "live" }]);
    await claims("live");
  });

  it("IS THE SERVER'S TO WRITE: a request that names it changes nothing, either way", async () => {
    ledger([{ account: ACCOUNT, mode: "live" }]);
    assert.equal((await place({ ...BUY, practice: true })).status, 200);
    assert.deepEqual(claimCommandFile(home)?.args, BUY);
    ledger([{ account: ACCOUNT, mode: "paper" }]);
    assert.equal((await place({ ...BUY, usdgAmount: 6, practice: false })).status, 200);
    assert.deepEqual(claimCommandFile(home)?.args, { ...BUY, usdgAmount: 6, practice: true });
  });

  it("an agent whose report cannot be read has nothing queued, and the owner is told it did not go", async () => {
    const db = new DatabaseSync(path.join(home, "merrymen.db"));
    db.exec("CREATE TABLE agents (smart_account TEXT PRIMARY KEY)");
    db.close();
    const refused = await place(BUY);
    assert.equal(refused.status, 503);
    assert.ok(refused.body.error);
    assert.equal(claimCommandFile(home), null, "nothing reached the queue");
  });

  it("the same order placed again for real money is another order, not the practice one's echo", async () => {
    ledger([{ account: ACCOUNT, mode: "paper" }]);
    const first = await place(BUY);
    assert.ok(claimCommandFile(home));
    ledger([{ account: ACCOUNT, mode: "live" }]);
    const again = await place(BUY);
    // A minute can turn between the two; the mark alone must already tell them apart.
    assert.notEqual(first.body.id, again.body.id);
    assert.deepEqual(claimCommandFile(home)?.args, BUY);
  });
});
