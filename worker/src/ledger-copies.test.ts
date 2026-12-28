/** An agent's word, the queue of copies, and whether a book has changed (ledger-news.ts, ledger-copies.ts). */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { closeSync, mkdtempSync, openSync, rmSync, writeSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, it, mock } from "node:test";
import { wrapSqlite } from "./db";
import { BookMarks, newsOf, OWNER_NEWS_DDL, OwnerLanes, tellOwner } from "./ledger-copies";
import { LEDGER_NEWS, newsTeller, tellSupervisorOfNews, written } from "./ledger-news";

const later = () => { let open!: () => void; const gate = new Promise<void>((r) => (open = r)); return { gate, open }; };
const settle = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };

describe("the agent's word", () => {
  it("the first at once, and never more than four in a second, with one at the end for what came between", () => {
    mock.timers.enable({ apis: ["setTimeout"] });
    try {
      let said = 0;
      const say = newsTeller(() => said++);
      say();
      assert.equal(said, 1);
      for (let ms = 0; ms < 1_000; ms += 10) { say(); mock.timers.tick(10); }
      assert.ok(said >= 4 && said <= 5, String(said));
      const then = said;
      mock.timers.tick(1_000);
      assert.ok(said - then <= 1);
      const quiet = said;
      mock.timers.tick(10_000);
      assert.equal(said, quiet, "and nothing without news");
    } finally { mock.timers.reset(); }
  });

  it("is one word with nothing in it, only from an agent of a fleet, and a channel that is gone or breaks ends nothing", () => {
    const sent: unknown[] = [];
    const proc = { connected: true, send: (m: unknown) => { sent.push(m); return true; } } as unknown as NodeJS.Process;
    try {
      tellSupervisorOfNews(false, proc);
      assert.equal(written.listener, null, "nobody listens on somebody's own machine");
      tellSupervisorOfNews(true, { connected: true } as NodeJS.Process);
      assert.equal(written.listener, null, "nor without a channel");
      written.say();
      tellSupervisorOfNews(true, proc);
      written.say();
      assert.deepEqual(sent, [LEDGER_NEWS]);
      written.listener = null;
      tellSupervisorOfNews(true, { connected: false, send: () => assert.fail("not on a closed channel") } as unknown as NodeJS.Process);
      written.say();
      written.listener = null;
      tellSupervisorOfNews(true, { connected: true, send: () => { throw new Error("closing"); } } as unknown as NodeJS.Process);
      written.say();
    } finally { written.listener = null; }
  });
});

describe("the queue", () => {
  it("ONE THING AT A TIME FOR ONE OWNER, eight owners side by side, and a slow one holds one lane and nobody else", async () => {
    const lanes = new OwnerLanes(), slow = later();
    let now = 0, most = 0, mine = 0, mostMine = 0;
    const done: string[] = [];
    const stuck = lanes.run("slow", () => slow.gate);
    const again = lanes.run("slow", async () => { done.push("slow"); });
    const all = Array.from({ length: 60 }, (_, i) => {
      const owner = `o${i % 20}`;
      return lanes.run(owner, async () => {
        now++; most = Math.max(most, now); if (owner === "o0") { mine++; mostMine = Math.max(mostMine, mine); }
        await new Promise((r) => setTimeout(r, 2));
        now--; if (owner === "o0") mine--;
        if (i % 7 === 0) throw new Error("this one failed");
        done.push(owner);
      });
    });
    const ends = await Promise.allSettled(all);
    assert.equal(ends.filter((e) => e.status === "rejected").length, 9, "whoever asked hears of its own failure, and the next still runs");
    assert.equal(most, 7, "the slow owner has one of the eight");
    assert.equal(mostMine, 1);
    assert.ok(!done.includes("slow"));
    assert.ok(lanes.inHand("slow"));
    slow.open();
    await Promise.all([stuck, again]);
    await settle();
    assert.equal(lanes.inHand("slow"), undefined, "and nothing is kept of whoever has nothing going on");
  });

  it("news goes before the round, one waiting copy stands for any number of words, and none comes sooner than it may", async () => {
    const lanes = new OwnerLanes(1), first = later(), order: string[] = [];
    const running = lanes.run("a", async () => { await first.gate; order.push("a"); });
    const round = lanes.run("b", async () => { order.push("b, on the round"); });
    let copies = 0;
    for (let i = 0; i < 50; i++) lanes.hurry("c", async () => { copies++; order.push("c, news"); }, 40);
    await settle();
    first.open();
    await Promise.all([running, round]);
    assert.deepEqual(order, ["a", "c, news", "b, on the round"]);
    assert.equal(copies, 1);
    const before = Date.now();
    await new Promise<void>((r) => { for (let i = 0; i < 9; i++) lanes.hurry("c", async () => { copies++; r(); }, 40); });
    assert.equal(copies, 2);
    assert.ok(Date.now() - before < 5_000);
    // The round's own turn of an owner with news waits in front of the news: it goes before the others too.
    const busy = later(), turns: string[] = [];
    const all = [lanes.run("x", () => busy.gate), ...["p", "q", "r"].map((o) => lanes.run(o, async () => { turns.push(o); }))];
    await settle();
    lanes.hurry("r", async () => { turns.push("r, news"); }, 0);
    busy.open();
    await Promise.all(all);
    await lanes.inHand("r");
    assert.equal(turns[0], "r");
    // A word that comes while the copy runs is a copy of its own behind it: that one may have read too early.
    const gate = later();
    let begun = 0;
    lanes.hurry("d", async () => { begun++; await gate.gate; }, 0);
    await settle();
    assert.equal(begun, 1);
    lanes.hurry("d", async () => { begun++; }, 0);
    gate.open();
    await lanes.inHand("d");
    await settle();
    await lanes.inHand("d");
    assert.equal(begun, 2);
  });

  it("A CROWD WITH NEWS ALL THE TIME DOES NOT KEEP A QUIET OWNER OUT", async () => {
    const lanes = new OwnerLanes(1), first = later();
    let copies = 0, quiet = 0;
    const busy = lanes.run("busy", () => first.gate);
    // Each has another word ready the moment its copy is done, so somebody with news always waits.
    const chatter = (owner: string) => lanes.hurry(owner, async () => { if (++copies < 500) setImmediate(() => chatter(owner)); await new Promise((r) => setImmediate(r)); }, 0);
    const turn = lanes.run("quiet", async () => { quiet = copies; });
    for (let i = 0; i < 10; i++) chatter(`o${i}`);
    await settle();
    first.open();
    await Promise.all([busy, turn]);
    assert.ok(quiet >= 1 && quiet < 10, `its turn came after ${quiet} copies of others`);
    copies = 500;
  });
});

describe("whether a book has changed", () => {
  it("EVERY COMMIT CHANGES THE MARK AND NOTHING ELSE DOES, whoever writes, across every way of emptying the log", () => {
    const home = mkdtempSync(path.join(os.tmpdir(), "merrymen-mark-")), file = path.join(home, "merrymen.db");
    const marks = new BookMarks();
    const agent = new DatabaseSync(file);
    try {
      assert.equal(new BookMarks().of(path.join(home, "nobody")), null, "no book, no mark");
      agent.exec("PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; CREATE TABLE t (n INTEGER PRIMARY KEY, a TEXT)");
      let last = marks.of(home);
      assert.ok(last);
      const seen = new Set([last]);
      const changes = (what: string) => { const now = marks.of(home); assert.ok(now, what); assert.ok(!seen.has(now), `${what}: the mark is another one, and none from before`); seen.add(now); last = now; };
      for (let i = 0; i < 1_500; i++) {
        agent.prepare("INSERT INTO t (a) VALUES (?)").run("x");
        changes(`insert ${i}`);
        // The same length, so that neither the size of the log nor of the book says it.
        if (i % 5 === 0) { agent.prepare("UPDATE t SET a = ? WHERE n = 1").run(i % 2 ? "y" : "z"); changes(`update ${i}`); }
        if (i % 250 === 200) { agent.exec(`PRAGMA wal_checkpoint(${["PASSIVE", "FULL", "RESTART", "TRUNCATE"][(i / 250 | 0) % 4]})`); last = marks.of(home); seen.add(last!); }
        // A copy opens the book, reads and closes it.
        if (i % 100 === 0) { const copy = new DatabaseSync(file, { readOnly: true }); copy.prepare("SELECT count(*) FROM t").get(); copy.close(); assert.equal(marks.of(home), last, "reading leaves it as it is"); }
      }
      // Another process, as the agent is.
      execFileSync(process.execPath, ["-e", "const d=new (require('node:sqlite').DatabaseSync)(process.argv[1]);d.exec(\"INSERT INTO t (a) VALUES ('other')\");d.close()", file], { stdio: "pipe" });
      changes("another process wrote");
      agent.prepare("UPDATE t SET a = a WHERE n = -1").run();
      assert.equal(marks.of(home), last, "what changes nothing is no commit");
    } finally { agent.close(); marks.tidy(); rmSync(home, { recursive: true, force: true }); }
  });

  it("a header caught in the middle of a write says nothing, and a new book under the same name is another one", () => {
    const home = mkdtempSync(path.join(os.tmpdir(), "merrymen-mark-")), file = path.join(home, "merrymen.db"), marks = new BookMarks();
    const make = () => { const db = new DatabaseSync(file); db.exec("PRAGMA journal_mode = WAL; CREATE TABLE t (a TEXT); INSERT INTO t VALUES ('1')"); return db; };
    try {
      const one = make(), first = marks.of(home);
      assert.ok(first);
      one.close();
      assert.equal(marks.of(home), null, "nobody has it open: it is copied");
      marks.tidy();
      rmSync(file);
      const kept = make(), second = marks.of(home);
      assert.ok(second && second !== first);
      const fd = openSync(`${file}-shm`, "r+");
      writeSync(fd, Buffer.from([255]), 0, 1, 20);
      closeSync(fd);
      assert.equal(marks.of(home), null);
      kept.close();
    } finally { marks.tidy(); rmSync(home, { recursive: true, force: true }); }
  });
});

it("one number for each owner, which only grows", async () => {
  const db = wrapSqlite(new DatabaseSync(":memory:"));
  await db.exec(OWNER_NEWS_DDL);
  assert.equal(await newsOf(db, "0xAb"), null);
  await tellOwner(db, "0xAb");
  await tellOwner(db, "0xaB");
  await tellOwner(db, "0xcd");
  assert.equal(await newsOf(db, "0xab"), 2);
  assert.equal(await newsOf(db, "0xcd"), 1);
});
