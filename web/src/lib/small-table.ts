/**
 * A SMALL TABLE OF THE WEB SERVER'S OWN, KEPT WHERE THIS INSTALL KEEPS THINGS.
 *
 * Hosted, that is the shared Postgres, through the one pool every other reader
 * uses. Self-hosted, it is a small SQLite file in the owner's home, and never
 * merrymen.db: the worker is that file's only writer, and this side opens it
 * read-only (lib/ledger.ts). The same shape as the sign-in nonces keep
 * (worker/src/auth-nonce-store.ts), for the same reasons.
 *
 * One schema and one set of statements serve both, written in the SQLite
 * spelling as everywhere here (worker/src/db.ts translates), so what the tests
 * run on SQLite is what Postgres is sent.
 *
 * A store that cannot be opened THROWS. Whoever asks says "we could not read
 * it"; nothing here turns that into an empty table.
 */
import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { merrymenHome } from "@merrymen/home";
import { makePgDb, wrapSqlite, type Db } from "../../../worker/src/db";

export interface SmallTableSpec {
  /** The self-hosted file's name, inside the owner's home. */
  file: string;
  /** CREATE TABLE IF NOT EXISTS …, in the SQLite spelling. */
  schema: string;
  /** A number no other schema lock here uses, so two servers starting at once do not race to create it. */
  lock: number;
}

export interface SmallTable {
  use<T>(fn: (db: Db) => Promise<T>): Promise<T>;
}

/** Hosted: one shared database, its table made once and only once that worked. */
export class SharedTable implements SmallTable {
  private ready: Promise<Db> | null = null;
  constructor(
    private spec: SmallTableSpec,
    private connect: () => Promise<Db>,
  ) {}

  private database(): Promise<Db> {
    if (!this.ready) {
      const started = (this.ready = this.connect().then(async (db) => {
        // IF NOT EXISTS is not enough when two servers start together: both can
        // find it missing. Whoever holds the lock creates it, the other waits.
        await db.tx(async (tx) => {
          await lockSchema(tx, this.spec.lock);
          await tx.exec(this.spec.schema);
        });
        return db;
      }));
      // A failed start is forgotten, so the next request tries afresh.
      started.catch(() => {
        if (this.ready === started) this.ready = null;
      });
    }
    return this.ready;
  }

  async use<T>(fn: (db: Db) => Promise<T>): Promise<T> {
    return fn(await this.database());
  }
}

/** SQLite has no such function, and needs none: one process, one file. */
async function lockSchema(tx: Db, lock: number): Promise<void> {
  try {
    await tx.prepare("SELECT pg_advisory_xact_lock(?)").get(lock);
  } catch (e) {
    if (!/no such function: pg_advisory_xact_lock/i.test(String((e as Error)?.message ?? ""))) throw e;
  }
}

/** Self-hosted: a file of its own, opened for one use and closed again. */
export class LocalTable implements SmallTable {
  constructor(
    private spec: SmallTableSpec,
    private home: string,
  ) {}

  async use<T>(fn: (db: Db) => Promise<T>): Promise<T> {
    mkdirSync(this.home, { recursive: true });
    const raw = new DatabaseSync(path.join(this.home, this.spec.file));
    try {
      raw.exec("PRAGMA busy_timeout = 5000");
      raw.exec(this.spec.schema);
      return await fn(wrapSqlite(raw));
    } finally {
      raw.close();
    }
  }
}

/**
 * The table for this install, looked up on every use: a test, or a second
 * database, is answered from its own and never from the one before it.
 */
export function smallTable(spec: SmallTableSpec): SmallTable {
  const shared = new Map<string, SharedTable>();
  return {
    use(fn) {
      const url = process.env.DATABASE_URL;
      if (!url) return new LocalTable(spec, merrymenHome()).use(fn);
      let table = shared.get(url);
      if (!table) shared.set(url, (table = new SharedTable(spec, () => makePgDb(url))));
      return table.use(fn);
    },
  };
}
