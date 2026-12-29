/**
 * WHEN AN AGENT'S BOOK IS COPIED UP, AND BESIDE WHOM. What is copied and how is ledger-mirror.ts; who may is asked by the
 * orchestrator each time (its lease). This says:
 *
 *   OwnerLanes   one thing at a time for one owner, eight owners side by side, news first but never twice in a row.
 *   BookMarks    whether a book has changed since it was copied, without opening it.
 *   owner_news   one row for each owner that the app asks: is there anything newer than what I have?
 */
import { closeSync, fstatSync, openSync, readSync, statSync } from "node:fs";
import path from "node:path";
import type { Db } from "./db";

/** Side by side. The pool to the shared database has ten connections, and others need it too. */
export const LANES = 8;

export class OwnerLanes {
  private free: number;
  /** Who waits for a lane, in the order they came. */
  private readonly waiting: { owner: string; go: () => void }[] = [];
  private readonly tails = new Map<string, Promise<void>>();
  /** Owners whose news waits to be copied, and when the last such copy began. */
  private readonly asked = new Set<string>();
  private readonly begun = new Map<string, number>();
  /** The last free lane went past somebody who had waited longer. */
  private jumped = false;

  constructor(lanes = LANES) { this.free = lanes; }

  /** The last thing under way or waiting for this owner; undefined when there is none. */
  inHand(owner: string): Promise<void> | undefined { return this.tails.get(owner); }

  /** Behind whatever is still going on for this owner, and it takes a lane only when that is over: a slow owner holds one, never two. */
  run<T>(owner: string, fn: () => Promise<T>): Promise<T> {
    const mine = (this.tails.get(owner) ?? Promise.resolve()).then(() => this.enter(owner)).then(async () => {
      try { return await fn(); } finally { this.leave(); }
    });
    const tail = mine.then(() => undefined, () => undefined);
    this.tails.set(owner, tail);
    void tail.then(() => { if (this.tails.get(owner) === tail) this.tails.delete(owner); });
    return mine;
  }

  /**
   * News of one owner: copied at once, or right behind what is going on for it. However often it is said, one copy waits
   * at most, because that one reads everything there is when it begins; and no owner has more than one in `everyMs`.
   * Whatever of this owner already waits for a lane goes before those without news: the news waits behind it.
   */
  hurry(owner: string, copy: () => Promise<void>, everyMs: number): void {
    if (this.asked.has(owner)) return;
    this.asked.add(owner);
    const go = (): void => {
      void this.run(owner, async () => {
        this.asked.delete(owner);
        this.begun.set(owner, Date.now());
        await copy();
      }).catch(() => { /* `copy` says its own faults */ });
    };
    const wait = (this.begun.get(owner) ?? 0) + everyMs - Date.now();
    if (wait > 0) setTimeout(go, wait); else go();
  }

  private async enter(owner: string): Promise<void> {
    if (this.free > 0) { this.free--; return; }
    await new Promise<void>((go) => this.waiting.push({ owner, go }));
  }

  /** News first, but every other lane goes to whoever has waited longest, or a crowd with news would keep the quiet ones out for ever. */
  private leave(): void {
    const hurried = this.jumped ? 0 : Math.max(0, this.waiting.findIndex((w) => this.asked.has(w.owner)));
    this.jumped = hurried > 0;
    const [next] = this.waiting.splice(hurried, 1);
    if (next) next.go(); else this.free++;
  }
}

/**
 * WHAT A BOOK LOOKS LIKE FROM OUTSIDE: null when that cannot be said, and then it is copied.
 *
 * A book in WAL mode has one place that every reader looks at before it reads, the header at the start of `-shm`
 * (sqlite.org/walformat.html, "WAL-Index Header"): how many transactions were committed, how far the log is valid, its
 * checksum and its salts. A commit that is not in it is seen by nobody, and no commit leaves it as it was. So the same
 * header in the same files is the same book. It is there twice, and two that differ are caught in the middle of a write.
 * The size or the time of the log would not do: a log that starts over keeps its size, and a time is only as fine as the
 * file system's.
 *
 * THE FILE STAYS OPEN from one question to the next. Closing any descriptor of a file drops every lock this process holds
 * on it (POSIX), and a copy reading the same book at that moment stands on such a lock. It is closed once the file has no
 * name any more, which happens when nobody has the book open.
 */
export class BookMarks {
  private readonly open = new Map<string, { fd: number; ino: bigint }>();

  of(home: string): string | null {
    try {
      const book = statSync(path.join(home, "merrymen.db"), { bigint: true });
      const shm = path.join(home, "merrymen.db-shm"), ino = statSync(shm, { bigint: true }).ino;
      let held = this.open.get(home);
      if (held && held.ino !== ino) { this.drop(home, held.fd); held = undefined; }
      if (!held) {
        const fd = openSync(shm, "r");
        held = { fd, ino: fstatSync(fd, { bigint: true }).ino };
        this.open.set(home, held);
      }
      const both = Buffer.alloc(96);
      if (readSync(held.fd, both, 0, 96, 0) !== 96 || held.ino !== ino) return null;
      const header = both.subarray(0, 48);
      // All zero: nobody has read the log yet, and it says nothing.
      if (!header.equals(both.subarray(48)) || header.every((b) => b === 0)) return null;
      return `${book.ino}:${book.size}:${book.mtimeNs}:${ino}:${header.toString("hex")}`;
    } catch {
      return null;
    }
  }

  /** Lets go of the books nobody has open. */
  tidy(): void {
    for (const [home, { fd }] of this.open) {
      try { if (fstatSync(fd).nlink === 0) this.drop(home, fd); } catch { this.open.delete(home); }
    }
  }

  private drop(home: string, fd: number): void {
    this.open.delete(home);
    try { closeSync(fd); } catch { /* gone already */ }
  }
}

/** One row for each owner. `seq` only grows, and it says nothing but that there is something newer. */
export const OWNER_NEWS_DDL = `
  CREATE TABLE IF NOT EXISTS owner_news (
    tenant TEXT PRIMARY KEY,
    seq INTEGER NOT NULL
  );
`;

export async function tellOwner(shared: Db, tenant: string): Promise<void> {
  await shared
    .prepare("INSERT INTO owner_news (tenant, seq) VALUES (?, 1) ON CONFLICT (tenant) DO UPDATE SET seq = owner_news.seq + 1")
    .run(tenant.toLowerCase());
}

/** Null: nothing was ever told about this owner. */
export async function newsOf(shared: Db, tenant: string): Promise<number | null> {
  const row = (await shared.prepare("SELECT seq FROM owner_news WHERE tenant = ?").get(tenant.toLowerCase())) as { seq: unknown } | undefined;
  return row ? Number(row.seq) : null;
}
