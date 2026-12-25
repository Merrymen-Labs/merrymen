import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { buysWaitAt, buysWaitForRoom, DiskReserve, diskRoom, diskState, DiskWatch, type Statfs } from "./disk-watch";
import { levelWhile } from "./worker-admission";

const MiB = 1024 * 1024, GiB = 1024 * MiB, HOUR = 3_600_000;
const scratch = mkdtempSync(path.join(tmpdir(), "disk-watch-"));
after(() => rmSync(scratch, { recursive: true, force: true }));

/** A volume of so many bytes, so many of them free. */
const volume = (total: number, free: () => number, files = { files: 1e6, ffree: 9e5 }): Statfs => () => {
  const left = Math.floor(free() / 4096);
  return { bsize: 4096, blocks: total / 4096, bfree: left, bavail: left, ...files };
};
const at = (total: number, free: number) => diskRoom("/any", volume(total, () => free));

describe("how much room is left", () => {
  it("is read as df says it, and what cannot be asked is nobody's guess", () => {
    assert.deepEqual(at(50 * GiB, 10 * GiB), { usedPct: 80, free: 10 * GiB, total: 50 * GiB });
    assert.equal(diskRoom("/any", () => { throw new Error("EIO"); }), null);
    assert.ok(diskRoom(scratch)!.free > 0, "and this machine can be asked");
    const noFiles = diskRoom("/any", volume(50 * GiB, () => 40 * GiB, { files: 1000, ffree: 3 }))!;
    assert.deepEqual([noFiles.usedPct, noFiles.free], [100, 0], "a volume with no file left to give is full");
  });

  it("the volume of today: filling from 80%, nearly full from 90%, buys wait below 768 MB, full below 256 MB", () => {
    const word = (free: number) => [diskState(at(50 * GiB, free)), buysWaitAt(at(50 * GiB, free), true)];
    assert.deepEqual(word(15 * GiB), ["ok", false]);
    assert.deepEqual(word(9 * GiB), ["filling", false]);
    assert.deepEqual(word(4 * GiB), ["nearly-full", false]);
    assert.deepEqual(word(700 * MiB), ["nearly-full", true]);
    assert.deepEqual(word(200 * MiB), ["full", true]);
    assert.equal(diskState(null), "unread");
  });

  it("a small volume has the same steps in its own size, and giving the reserve away never starts the buys again", () => {
    for (const total of [1, 2, 5, 10, 50, 500].map((g) => g * GiB)) {
      const reserve = Math.min(256 * MiB, total * 0.04);
      const justFull = at(total, reserve - 4096)!;
      assert.equal(diskState(justFull), "full");
      assert.ok(buysWaitAt({ ...justFull, free: justFull.free + reserve }, true), `${total / GiB} GB`);
      assert.equal(buysWaitAt(at(total, total * 0.3), true), false);
    }
  });

  it("somebody's own computer keeps only its last bytes", () => {
    assert.equal(buysWaitAt(at(500 * GiB, 500 * MiB), false), false);
    assert.equal(buysWaitAt(at(500 * GiB, 100 * MiB), false), true);
  });
});

describe("NEW BUYS WAIT WHILE THERE IS STILL ROOM TO SELL", () => {
  it("each worker looks for itself, four times a minute, and does not begin and end with every file", () => {
    let free = 2 * GiB, asked = 0;
    const statfs: Statfs = (d) => { asked++; return volume(50 * GiB, () => free)(d); };
    const wait = (ms: number) => buysWaitForRoom("/fleet", true, 1_000_000 + ms, statfs);
    assert.equal(wait(0), false);
    free = 700 * MiB;
    assert.deepEqual([wait(5_000), asked], [false, 1], "not asked again within the same seconds");
    assert.deepEqual([wait(15_000), asked], [true, 2]);
    free = 800 * MiB;
    assert.equal(wait(30_000), true, "a little more room is not enough");
    free = 1 * GiB;
    assert.equal(wait(45_000), false);
    assert.equal(buysWaitForRoom("/fleet", true, 1_100_000, () => { throw new Error("EIO"); }), false, "not known to be full");
  });

  it("an agent that trades then only sells; the others do as before", () => {
    assert.equal(levelWhile("trade", true), "exits-only");
    assert.equal(levelWhile("trade", false), "trade");
    for (const level of ["observe", "paper", "exits-only"] as const) assert.equal(levelWhile(level, true), level);
  });

  it("asked where every order enters, and said to the owner and in the status by the same answer", () => {
    const src = readFileSync(new URL("./index.ts", import.meta.url), "utf8");
    assert.match(src, /const buysWait = \(perp = false\)[^=]*=>\s*buysWaitForRoom\(merrymenHome\(\), !!process\.env\.MERRYMEN_FLEET_HOME\) \? "room"/);
    assert.match(src, /const levelNow = \(perp = false\)[^=]*=> levelWhile\(admission\.level, buysWait\(perp\) !== null\);/);
    assert.match(src, /admissionRefusal\(\{ level: levelNow\(perpIntent\), draining \}/);
    assert.match(src, /publishedBlocker\(verdict, level\)/);
    assert.match(src, /admission: \{ level: levelNow\(\), draining \}/);
  });
});

describe("A RESERVE IS KEPT, and given away when the room is nearly gone", () => {
  it("real bytes, once; half a one is none", async () => {
    const reserve = new DiskReserve(path.join(scratch, "ops", "kept.bin"), 9 * MiB + 5);
    const [first, second] = await Promise.all([reserve.make(), reserve.make()]);
    assert.deepEqual([first, second], [true, false]);
    const s = statSync(reserve.file);
    assert.equal(s.size, 9 * MiB + 5);
    assert.ok(s.blocks * 512 >= 9 * MiB, "no holes");
    assert.ok(reserve.held() && (await reserve.make()));
    assert.deepEqual([reserve.give(), reserve.give(), existsSync(reserve.file)], [true, false, false]);
    writeFileSync(path.join(scratch, "a-file"), "");
    const nowhere = new DiskReserve(path.join(scratch, "a-file", "kept.bin"), MiB);
    assert.deepEqual([await nowhere.make(), nowhere.held()], [false, false]);
  });

  /** A volume on which the reserve takes real room. */
  function fleet(total: number, others: { free: number }) {
    const lines: string[] = [];
    const clock = { ms: 1_800_000_000_000 };
    const kept = { bytes: 0 };
    const reserve = new (class extends DiskReserve {
      override held() { return kept.bytes > 0; }
      override async make(bytes = this.bytes) { kept.bytes = bytes; return true; }
      override give() { const had = kept.bytes > 0; kept.bytes = 0; return had; }
    })(path.join(scratch, "never"));
    const watch = new DiskWatch("/fleet", reserve, (l) => lines.push(l), () => clock.ms, volume(total, () => others.free - kept.bytes));
    return { watch, lines, clock, kept, later: (ms: number) => { clock.ms += ms; return watch.look(); } };
  }

  it("the whole way down and up again, said early, on every change and not every quarter of a minute", () => {
    const others = { free: 20 * GiB }, f = fleet(50 * GiB, others);
    assert.equal(f.watch.look(), "ok");
    assert.equal(f.kept.bytes, 256 * MiB);
    assert.deepEqual(f.watch.report(), { state: "ok", since: 0, usedPct: 60, buysWait: false });

    others.free = 9 * GiB;
    assert.equal(f.later(15_000), "filling");
    const since = Math.floor(f.clock.ms / 1000);
    f.later(15_000); f.later(23 * HOUR);
    assert.equal(f.lines.length, 1);
    assert.match(f.lines[0]!, /^\[alert\] the disk is filling: 83% used, 8\.8 GB left; it has to be made larger$/);
    assert.deepEqual(f.watch.report(), { state: "filling", since, usedPct: 83, buysWait: false });
    f.later(HOUR);
    assert.equal(f.lines.length, 2, "and once a day after that");

    others.free = 1000 * MiB;
    assert.equal(f.later(15_000), "nearly-full");
    assert.match(f.lines[2]!, /nearly full: 99% used, 744 MB left; new buys wait in the whole fleet, sales and stops go on/);
    f.later(59 * 60_000);
    assert.equal(f.lines.length, 3);
    f.later(60_000);
    assert.equal(f.lines.length, 4, "every hour while buys wait");

    others.free = 500 * MiB;
    assert.equal(f.later(15_000), "full");
    assert.equal(f.kept.bytes, 0, "given away");
    assert.deepEqual(f.lines.slice(4).map((l) => /given away/.test(l) || /the disk is full: 100% used, 244 MB left/.test(l)), [true, true]);
    assert.equal(f.later(15_000), "nearly-full", "with what it took there is room again to write a sale down");
    assert.deepEqual([f.kept.bytes, f.watch.report().buysWait], [0, true], "and it is not taken straight away again");

    others.free = 30 * GiB;
    assert.equal(f.later(15_000), "ok");
    assert.match(f.lines.at(-1)!, /^the disk has room again: 40% used, 30 GB left$/);
    assert.deepEqual([f.kept.bytes, f.watch.report().buysWait], [256 * MiB, false]);
  });

  it("a disk nobody can read is said, holds no buy back and keeps nothing", () => {
    const lines: string[] = [], file = path.join(scratch, "unread", "kept.bin");
    const watch = new DiskWatch("/fleet", new DiskReserve(file, MiB), (l) => lines.push(l), () => 5_000_000_000, () => { throw new Error("EIO"); });
    assert.equal(watch.look(), "unread");
    assert.deepEqual(watch.report(), { state: "unread", since: 5_000_000, usedPct: null, buysWait: false });
    assert.deepEqual([lines.length, existsSync(file)], [1, false]);
  });

  it("nothing is kept back where the fleet has no volume of its own, or is not running", () => {
    const f = fleet(50 * GiB, { free: 20 * GiB });
    f.watch.look(false);
    assert.equal(f.kept.bytes, 0);
  });
});
