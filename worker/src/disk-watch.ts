/**
 * ROOM ON THE DISK, WATCHED BEFORE IT RUNS OUT.
 *
 * The agents' books are on one volume. A sale is written down before it is
 * sent (index.ts: what is not recorded is not sent), so on a full disk nothing
 * can be sold any more, no copy can begin, and a worker cannot even write that
 * it is alive. It once stayed full for 26 days. A disk does not fill up in a
 * minute, so there is time for all of this:
 *
 *  - The supervisor looks four times a minute and says early, in the log and
 *    with every beat, that the disk is filling.
 *  - NEW BUYS WAIT WHILE THERE IS STILL ROOM TO SELL. Every worker looks for
 *    itself (buysWaitForRoom), so it does not depend on being told.
 *  - A RESERVE IS KEPT, a file of real bytes that is good for nothing. When the
 *    room is nearly gone the supervisor deletes it, which works on a full disk
 *    too, and what it took is there for the rows of sales, stops and beats.
 *
 * It never deletes anything an agent wrote. Nothing in a book has been copied
 * elsewhere whole: its journal is on this disk only.
 */
import { existsSync, rmSync, statfsSync, statSync } from "node:fs";
import { mkdir, open } from "node:fs/promises";
import path from "node:path";

const MiB = 1024 * 1024, GiB = 1024 * MiB;

export interface DiskRoom {
  /** As df says it, of what an ordinary process may use; the fuller of bytes and files. */
  usedPct: number;
  /** Bytes an ordinary process may still write, and all there are. */
  free: number;
  total: number;
}

export type Statfs = (dir: string) => { bsize: number; blocks: number; bfree: number; bavail: number; files: number; ffree: number };

/** Null where nobody can say. */
export function diskRoom(dir: string, statfs: Statfs = statfsSync): DiskRoom | null {
  try {
    const s = statfs(dir), used = s.blocks - s.bfree, usable = used + s.bavail;
    if (!(usable > 0) || !(s.bsize > 0)) return null;
    const bytes = used / usable, files = s.files > 0 ? 1 - s.ffree / s.files : 0;
    const usedPct = Math.min(100, Math.max(0, Math.ceil(100 * Math.max(bytes, files))));
    // A volume that has no file left to give is as full as one without bytes.
    return { usedPct, free: s.files > 0 && s.ffree < 100 ? 0 : s.bavail * s.bsize, total: usable * s.bsize };
  } catch {
    return null;
  }
}

/** So many bytes, or that part of a volume too small for them. */
const below = (room: DiskRoom, bytes: number, part: number): boolean => room.free < Math.min(bytes, room.total * part);

export type DiskState = "ok" | "filling" | "nearly-full" | "full" | "unread";
/** What is kept back for selling, stopping and saying so, on a volume of six gigabytes and more. */
export const RESERVE_BYTES = 256 * MiB;
const RESERVE_PART = 0.04;

export function diskState(room: DiskRoom | null): DiskState {
  if (!room) return "unread";
  if (below(room, RESERVE_BYTES, RESERVE_PART)) return "full";
  if (below(room, 1536 * MiB, 0.15) || room.usedPct >= 90) return "nearly-full";
  return room.usedPct >= 80 ? "filling" : "ok";
}

/**
 * Whether what is left is for selling. It begins with more than twice the
 * reserve free, so that buys do not start again because that was given away,
 * and it ends a quarter higher than it began, so that it does not begin and
 * end with every file. A worker of its own, on somebody's computer, has no
 * reserve and shares the disk with everything else there: only the last bytes
 * are kept.
 */
export function buysWaitAt(room: DiskRoom | null, inFleet: boolean, already = false): boolean {
  if (!room) return false;
  const more = already ? 1.25 : 1;
  return inFleet ? below(room, 768 * MiB * more, 0.1 * more) : below(room, 128 * MiB * more, 0.02 * more);
}

const LOOK_EVERY_MS = 15_000;
let looked: { dir: string; at: number; wait: boolean } | null = null;
/**
 * DO NEW BUYS WAIT? Asked by a worker before each order. A disk nobody can ask
 * about holds nothing back: it is not known to be full, and the row that has
 * to be written before a send is the one that finds out.
 */
export function buysWaitForRoom(dir: string, inFleet: boolean, nowMs: number = Date.now(), statfs?: Statfs): boolean {
  const last = looked?.dir === dir ? looked : null;
  if (last && nowMs >= last.at && nowMs - last.at < LOOK_EVERY_MS) return last.wait;
  looked = { dir, at: nowMs, wait: buysWaitAt(diskRoom(dir, statfs), inFleet, last?.wait) };
  return looked.wait;
}

/** The reserve: real bytes, since a file of holes holds no room. */
export class DiskReserve {
  private making = false;
  constructor(readonly file: string, readonly bytes = RESERVE_BYTES) {}

  held(): boolean {
    try { return !this.making && statSync(this.file).size > 0; } catch { return false; }
  }
  /** Written a piece at a time, beside everything else this process does. True once it is there, whole. */
  async make(bytes = this.bytes): Promise<boolean> {
    if (this.making) return false;
    if (this.held()) return true;
    this.making = true;
    let done = false;
    try {
      await mkdir(path.dirname(this.file), { recursive: true });
      const fd = await open(this.file, "w", 0o600);
      try {
        const piece = Buffer.alloc(Math.min(4 * MiB, bytes), 0x5a);
        for (let left = bytes; left > 0; ) left -= (await fd.write(piece, 0, Math.min(piece.length, left))).bytesWritten;
        await fd.sync();
        done = true;
      } finally {
        await fd.close();
      }
      return true;
    } catch {
      return false;
    } finally {
      // Half a reserve is only room taken away.
      if (!done) this.give();
      this.making = false;
    }
  }
  /** Give it away. True when there was one. */
  give(): boolean {
    const was = existsSync(this.file);
    try { rmSync(this.file, { force: true }); } catch { return false; }
    return was;
  }
}

const said = (bytes: number): string => (bytes >= 10 * GiB ? `${Math.round(bytes / GiB)} GB` : bytes >= GiB ? `${(bytes / GiB).toFixed(1)} GB` : `${Math.round(bytes / MiB)} MB`);
const HOUR_MS = 60 * 60_000;

/** The supervisor's look. */
export class DiskWatch {
  private state: DiskState = "ok";
  private room: DiskRoom | null = null;
  private wait = false;
  private since = 0;
  private saidAt = 0;
  constructor(
    private readonly dir: string,
    private readonly reserve: DiskReserve,
    private readonly log: (line: string) => void,
    private readonly now: () => number = () => Date.now(),
    private readonly statfs?: Statfs,
  ) {}

  /** `mayKeep` false looks and gives away, and keeps nothing back. */
  look(mayKeep = true): DiskState {
    const at = this.now(), was = this.state, waited = this.wait;
    const room = (this.room = diskRoom(this.dir, this.statfs)), state = (this.state = diskState(room));
    this.wait = buysWaitAt(room, true, waited);
    if (state !== was) this.since = at;
    if (state === "full" && this.reserve.give()) this.log("[alert] the disk is full: what was kept back for this is given away, for sales, stops and beats");
    // What lasts for weeks is not said every hour of them.
    const again = at - this.saidAt >= HOUR_MS * (this.wait ? 1 : state === "filling" ? 24 : 6);
    if (state === "ok") {
      if (was !== "ok") this.log(`the disk has room again: ${room!.usedPct}% used, ${said(room!.free)} left`);
    } else if (state !== was || this.wait !== waited || again) {
      this.saidAt = at;
      this.log(!room ? "[alert] the room on the disk cannot be read" : `[alert] the disk is ${state.replace("-", " ")}: ${room.usedPct}% used, ${said(room.free)} left` +
        (this.wait ? "; new buys wait in the whole fleet, sales and stops go on: it has to be made larger now" : "; it has to be made larger"));
    }
    // Kept back only where it is no burden: buys go on with it there, and once more when it is gone.
    if (mayKeep && room && !this.reserve.held()) {
      const bytes = Math.floor(Math.min(this.reserve.bytes, room.total * RESERVE_PART));
      if (!buysWaitAt({ ...room, free: room.free - 2 * bytes }, true)) {
        void this.reserve.make(bytes).then((ok) => { if (!ok) this.log("[alert] no room could be kept back on the disk; it is tried again"); });
      }
    }
    return state;
  }
  /** For the beat: what the last look saw. */
  report(): { state: DiskState; since: number; usedPct: number | null; buysWait: boolean } {
    return { state: this.state, since: Math.floor(this.since / 1000), usedPct: this.room?.usedPct ?? null, buysWait: this.wait };
  }
}
