/** Who keeps the proving ground (keeper.ts): off by default, told nothing, and no fault of it goes any further. */
import assert from "node:assert/strict";
import type { ChildProcess } from "node:child_process";
import { EventEmitter } from "node:events";
import { DatabaseSync } from "node:sqlite";
import { mock, test } from "node:test";
import { wrapSqlite } from "../db";
import { answer, bareEnv, provingOn, startProving } from "./keeper";
import { wayId, RULES } from "./rules";

const FULL = { MERRYMEN_PROVING: "1", PATH: "/bin", HOME: "/h", DATABASE_URL: "postgres://x", GROQ_API_KEY: "k", MERRYMEN_RPC_MAINNET: "https://agents", MERRYMEN_PROVING_RPC: "https://own", SESSION_SECRET: "s" };
class Fake extends EventEmitter {
  stdout = null; stderr = null; connected = true; killed = false; told: { id: number; rows?: unknown[]; error?: string }[] = [];
  send(m: { id: number }) { this.told.push(m); return true; }
  kill() { this.killed = true; return true; }
}
function keep(env: Record<string, string> = FULL, spawn?: () => ChildProcess) {
  const made: { fake: Fake; command: string; args: string[]; o: { env: Record<string, string>; stdio: string[] } }[] = [], log: string[] = [], db = wrapSqlite(new DatabaseSync(":memory:"));
  const stop = startProving({
    env, db: async () => db, log: (l) => log.push(l), cwd: "/", relay: () => {},
    spawn: spawn ?? ((command, args, o) => { const fake = new Fake(); made.push({ fake, command, args, o: o as never }); return fake as unknown as ChildProcess; }),
  });
  return { stop, made, log };
}

test("it is off unless the setting is 1, and then nothing is started", () => {
  assert.deepEqual([undefined, "", "0", "true", "yes", "1", " 1 "].map((v) => provingOn({ MERRYMEN_PROVING: v })), [false, false, false, false, false, true, true]);
  const { stop, made } = keep({ ...FULL, MERRYMEN_PROVING: "0" });
  assert.equal(stop, null);
  assert.equal(made.length, 0);
});
test("the process is told where to read the chain, and nothing else of the house", () => {
  assert.deepEqual(bareEnv(FULL), { PATH: "/bin", HOME: "/h", MERRYMEN_PROVING_RPC: "https://own" });
  const { made, stop } = keep();
  assert.deepEqual(made.map((m) => [m.o.env, m.o.stdio]), [[bareEnv(FULL), ["ignore", "pipe", "pipe", "ipc"]]]);
  assert.ok(made[0]!.args.some((a) => a.startsWith("--max-old-space-size=")));
  stop!();
  assert.equal(made[0]!.fake.killed, true);
});
test("when it ends it is started again after five minutes, then ten, at the longest an hour; stopped, it stays stopped", () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"] });
  try {
    const { made, stop, log } = keep(), minutes = (m: number) => mock.timers.tick(m * 60_000);
    for (const wait of [5, 10, 20, 40, 60, 60]) {
      const n = made.length;
      made.at(-1)!.fake.emit("exit", 1);
      made.at(-1)!.fake.emit("exit", 1);
      minutes(wait - 0.1);
      assert.equal(made.length, n, `not before ${wait} minutes`);
      minutes(0.1);
      assert.equal(made.length, n + 1);
    }
    // After more than an hour of work it counts as new.
    minutes(61);
    made.at(-1)!.fake.emit("exit", 1);
    minutes(5);
    assert.equal(made.length, 8);
    made.at(-1)!.fake.emit("exit", 0);
    stop!();
    minutes(500);
    assert.equal(made.length, 8);
    assert.ok(log.every((l) => l.startsWith("proving ground: ")));
  } finally { mock.timers.reset(); }
});
test("a process that cannot be started is said in the log and tried again later", () => {
  const { log, stop } = keep(FULL, () => { throw Object.assign(new Error("no"), { code: "EAGAIN" }); });
  assert.deepEqual(log, ["proving ground: it could not be started (EAGAIN); started again in 5 min"]);
  stop!();
});
test("it is answered with its own rows, one message after the other; whatever goes wrong is its answer", async () => {
  const { made, stop } = keep(), child = made[0]!.fake, way = wayId(RULES[0]!), day = { way, day: 1, trades: 0, open: 0, stake: 2.5, dollars: 100, middle: null, ahead: 0, low: 100, mid: 100, high: 100, gate: null };
  child.emit("message", { id: 1, save: { days: [day] } });
  child.emit("message", { id: 2, asked: "ways", after: [""] });
  child.emit("message", { id: 3, asked: "users", after: [""] });
  child.emit("message", { id: 4, save: { days: [{ ...day, dollars: "all" }] } });
  child.emit("message", "nonsense");
  child.emit("message", { id: 5, save: { look: { n: 1 } } });
  for (let i = 0; i < 100 && child.told.length < 5; i++) await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(child.told.slice(0, 3), [{ id: 1 }, { id: 2, rows: [{ way, first: 1, last: 1 }] }, { id: 3, error: "not a question of the proving ground" }]);
  assert.match(child.told[3]!.error!, /not a batch/);
  assert.match(child.told[4]!.error!, /not a batch/);
  stop!();
});
test("a database that does not answer, and a process that is gone, are no fault of the orchestrator's", async () => {
  const child = new Fake() as unknown as ChildProcess & Fake;
  await answer(async () => { throw new Error("no database"); }, child, { id: 7, asked: "ways", after: [""] });
  assert.deepEqual(child.told, [{ id: 7, error: "no database" }]);
  child.connected = false;
  await answer(async () => { throw new Error("no database"); }, child, { id: 8, asked: "ways", after: [""] });
  child.connected = true;
  child.send = () => { throw new Error("gone"); };
  await answer(async () => { throw new Error("no database"); }, child, { id: 9, asked: "ways", after: [""] });
  assert.equal(child.told.length, 1);
});
