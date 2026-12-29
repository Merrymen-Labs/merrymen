/** The orchestrator's side of the records: off by default, told nothing, and it writes only what is a line of a record. */
import assert from "node:assert/strict";
import type { ChildProcess } from "node:child_process";
import { EventEmitter } from "node:events";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { wrapSqlite } from "../../db";
import { summary } from "./answer";
import { answer, startRecord } from "./keeper";
import { Ledger, type Row } from "./lines";

test("it is off unless the setting is 1, and then a process of its own is told where it is and nothing else of the house", () => {
  const made: { args: string[]; o: { env: object } }[] = [], start = (on?: string) => startRecord({
    env: { MERRYMEN_RECORD: on, PATH: "/bin", HOME: "/h", DATABASE_URL: "postgres://x", SESSION_SECRET: "s", MERRYMEN_RPC_MAINNET: "https://a", MERRYMEN_PROVING_RPC: "https://b" }, db: async () => { throw new Error("not opened"); }, log: () => {}, cwd: "/", relay: () => {},
    spawn: (_, args, o) => { made.push({ args, o: o as never }); return Object.assign(new EventEmitter(), { stdout: null, stderr: null, kill: () => true }) as unknown as ChildProcess; },
  });
  assert.deepEqual([undefined, "", "0", "true"].map((v) => start(v)), [null, null, null, null]);
  start("1")!();
  assert.equal(made.length, 1);
  assert.deepEqual(made[0]!.o.env, { PATH: "/bin", HOME: "/h" });
  assert.match(made[0]!.args.at(-1)!, /record\/child\.ts$/);
});
test("what the child says is written or refused, and it hears which", async () => {
  const db = wrapSqlite(new DatabaseSync(":memory:")), told: { id: number; x?: unknown; error?: string }[] = [], child = { connected: true, send: (m: never) => { told.push(m); return true; } } as unknown as ChildProcess;
  const ask = async (m: object) => { await answer(async () => db, child, m); return told.at(-1)!; }, rows: Row[] = [], l = new Ledger("patient", () => Date.UTC(2027, 0, 5), (r) => rows.push(r));
  l.open();
  assert.deepEqual(await ask({ id: 1, line: { row: rows[0], now: summary(l.s) } }), { id: 1 });
  assert.deepEqual(await ask({ id: 2, lines: { key: "patient", after: 0 } }), { id: 2, x: rows });
  assert.deepEqual(await ask({ id: 3, save: { key: "shut", body: "{}" } }), { id: 3 });
  assert.deepEqual([await ask({ id: 4, load: "shut" }), await ask({ id: 5, load: "none" })], [{ id: 4, x: "{}" }, { id: 5, x: null }]);
  assert.match((await ask({ id: 6, line: { row: { ...rows[0], n: 7 }, now: summary(l.s) } })).error!, /does not fit/);
  assert.equal((await ask({ id: 7, lines: { key: "wallets", after: 0 } })).error, "not a question of the records");
  await answer(async () => { throw new Error("down"); }, child, { id: 8, load: "shut" });
  assert.deepEqual(told.at(-1), { id: 8, error: "down" });
  const n = told.length;
  await answer(async () => db, child, "nonsense");
  assert.equal(told.length, n);
});
