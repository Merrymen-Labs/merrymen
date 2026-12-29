/** How often an agent bought on its own in 24 hours, read off a real ledger (store.ts getOwnBuysToday). */
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, test } from "node:test";

const scratch = mkdtempSync(path.join(os.tmpdir(), "merrymen-thrift-count-"));
const HOME = path.join(scratch, "child"), cwd = path.join(scratch, "cwd"), was = process.cwd();
mkdirSync(cwd);
process.env.MERRYMEN_HOME = HOME;
delete process.env.DATABASE_URL;
const store = await import("./store");
process.chdir(cwd);
await store.initStore();
process.chdir(was);
const db = new DatabaseSync(path.join(HOME, "merrymen.db"));
after(() => { db.close(); rmSync(scratch, { recursive: true, force: true }); });

const USDG = "0x00000000000000000000000000000000000000AA", COIN = "0x00000000000000000000000000000000000000c1";
const now = Math.floor(Date.now() / 1000);
let n = 0;
function row(agent: string, over: Partial<{ kind: string; sell: string; buy: string; status: string; ago: number; source: string }> = {}) {
  const { kind = "swap", sell = USDG.toLowerCase(), buy = COIN, status = "landed", ago = 60, source = "brain" } = over;
  const id = `d${++n}`, cols = (db.prepare("PRAGMA table_info(decisions)").all() as { name: string; notnull: number; dflt_value: unknown; pk: number }[]);
  // Whatever else the table insists on is filled with nothing.
  const must = cols.filter((c) => c.notnull && c.dflt_value === null && !["id", "agent_id", "source"].includes(c.name)).map((c) => c.name);
  db.prepare(`INSERT INTO decisions (id, agent_id, source${must.map((m) => `, ${m}`).join("")}) VALUES (?, ?, ?${must.map(() => ", ''").join("")})`).run(id, agent, source);
  db.prepare("INSERT INTO trades (agent_id, kind, target, sell_token, buy_token, amount_usdg, user_op_hash, status, created_at, decision_id) VALUES (?, ?, ?, ?, ?, 2.5, ?, ?, ?, ?)")
    .run(agent, kind, COIN, sell, buy, `0x${n}`, status, now - ago, id);
}
const count = (agent: string, rail: "live" | "paper" = "live") => store.getOwnBuysToday(agent, rail, USDG);

test("purchases of the last 24 hours count, on their own rail, and nothing else does", async () => {
  row("a");
  row("a", { status: "submitted", ago: 3 * 86_400 }); // still open: it counts whatever its age
  row("a", { source: "strategy:trencher" });
  assert.equal(await count("a"), 3);
  for (const not of [{ sell: COIN, buy: USDG }, { kind: "curve-trade" }, { kind: "transfer" }, { status: "reverted" }, { status: "rejected" }, { status: "dropped" }, { status: "paper" }, { ago: 86_400 + 60 }]) row("a", not);
  assert.equal(await count("a"), 3);
  assert.equal(await count("a", "paper"), 1);
  assert.equal(await count("nobody"), 0);
});

test("what the owner ordered by word uses up nothing", async () => {
  row("b", { source: "chat" });
  row("b", { source: "chat", status: "submitted" });
  assert.equal(await count("b"), 0);
  row("b");
  assert.equal(await count("b"), 1);
});

test("a purchase with no decision behind it counts", async () => {
  db.prepare("INSERT INTO trades (agent_id, kind, target, sell_token, buy_token, amount_usdg, status, created_at) VALUES ('c', 'swap', ?, ?, ?, 2.5, 'landed', ?)").run(COIN, USDG.toLowerCase(), COIN, now);
  assert.equal(await count("c"), 1);
});

test("after a rebuild the day comes back by the seed: purchases count once, sales and transfers do not", async () => {
  db.exec((await import("./budget-seed")).BUDGET_SEED_SCHEMA);
  const seed = (op: string, spend: number, transfer = 0, ago = 60) =>
    db.prepare("INSERT INTO budget_seed (agent_id, op_hash, spend_usdg, gross_usdg, transfer_usdg, cash_token, pending, settled_at, seeded_at) VALUES ('d', ?, ?, 2.5, ?, ?, 0, ?, ?)").run(op, spend, transfer, USDG.toLowerCase(), now - ago, now);
  seed("0xs1", 2.5);
  seed("0xs2", 0); // a sale into cash
  seed("0xs3", 2.5, 2.5); // a transfer
  seed("0xs4", 2.5, 0, 86_400 + 60);
  assert.equal(await count("d"), 1);
  row("d");
  db.prepare("UPDATE trades SET user_op_hash = '0xs1' WHERE agent_id = 'd'").run();
  assert.equal(await count("d"), 1, "the ledger's own row and the seed's are one purchase");
});
