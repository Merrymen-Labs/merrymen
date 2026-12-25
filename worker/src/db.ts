/**
 * The ledger's database driver — one async interface, two backends.
 *
 * The store (store.ts) is the single writer of the trade/equity/position/basis
 * ledger. It used to talk to node:sqlite synchronously. To let a HOSTED deploy
 * put that ledger in shared Postgres — so the web service can read what a worker
 * child writes, and it survives a redeploy — every store call is now async and
 * goes through this `Db` seam:
 *
 *   - SqliteDb (the default, and all self-hosted) wraps node:sqlite. Its
 *     operations are synchronous under the hood. Access to the connection is
 *     queued so an awaited transaction cannot absorb another caller's writes.
 *   - PgDb (added in the next stage, selected by DATABASE_URL) will run the same
 *     SQL against Postgres with placeholder + dialect translation.
 *
 * `?` placeholders and the sqlite spelling of SQL are the lingua franca here; a
 * Postgres backend translates them. Transactions run through `tx()` so the
 * Postgres backend can pin them to one connection (a pool.query-per-statement
 * transaction would scatter across connections and never commit as a unit).
 */
import { DatabaseSync } from "node:sqlite";
import { postgresAnswered } from "./pg-heard";

export interface RunResult {
  changes: number;
  lastInsertRowid: number | bigint;
}

export interface Stmt {
  run(...params: unknown[]): Promise<RunResult>;
  get(...params: unknown[]): Promise<unknown>;
  all(...params: unknown[]): Promise<unknown[]>;
}

export interface Db {
  prepare(sql: string): Stmt;
  exec(sql: string): Promise<void>;
  /** Use the supplied db for every operation in `fn`; it is scoped to this transaction. */
  tx<T>(fn: (db: Db) => Promise<T>): Promise<T>;
}

// ── sqlite backend ─────────────────────────────────────────────────────────

class SqliteDb implements Db {
  private pending: Promise<unknown> = Promise.resolve();

  constructor(
    private raw: DatabaseSync,
    private scope?: { active: boolean },
  ) {}

  private access<T>(operation: () => T | Promise<T>): Promise<T> {
    if (this.scope) {
      if (!this.scope.active) return Promise.reject(new Error("transaction is no longer active"));
      try {
        return Promise.resolve(operation());
      } catch (error) {
        return Promise.reject(error);
      }
    }
    const run = this.pending.then(operation);
    // A failed statement or rollback must not poison the next caller's work.
    this.pending = run.then(() => undefined, () => undefined);
    return run;
  }

  prepare(sql: string): Stmt {
    return {
      run: (...params) => this.access(() => this.raw.prepare(sql).run(...(params as never[])) as RunResult),
      get: (...params) => this.access(() => this.raw.prepare(sql).get(...(params as never[]))),
      all: (...params) => this.access(() => this.raw.prepare(sql).all(...(params as never[]))),
    };
  }
  exec(sql: string): Promise<void> {
    return this.access(() => this.raw.exec(sql));
  }
  tx<T>(fn: (db: Db) => Promise<T>): Promise<T> {
    if (this.scope) return Promise.reject(new Error("nested transactions are not supported"));
    return this.access(async () => {
      // Hold the queue through COMMIT/ROLLBACK. Only this scoped handle bypasses
      // it, so unrelated calls wait while the callback yields to the event loop.
      this.raw.exec("BEGIN");
      const scope = { active: true };
      try {
        const out = await fn(new SqliteDb(this.raw, scope));
        this.raw.exec("COMMIT");
        return out;
      } catch (error) {
        try {
          this.raw.exec("ROLLBACK");
        } catch {
          /* the transaction may already be gone */
        }
        throw error;
      } finally {
        scope.active = false;
      }
    });
  }
}

const sqliteWrappers = new WeakMap<DatabaseSync, Db>();

/**
 * Wrap an already-open node:sqlite connection as the async Db. store.ts opens the
 * connection and runs the schema SYNCHRONOUSLY (sqlite allows it, and that keeps
 * self-hosted's lazy-on-first-use init byte-for-byte); only the per-query calls
 * the store makes are routed through the async interface. Postgres selection
 * (DATABASE_URL) is added in the next stage as a sibling factory.
 */
export function wrapSqlite(raw: DatabaseSync): Db {
  // Multiple wrappers around one connection must share the same queue.
  let db = sqliteWrappers.get(raw);
  if (!db) {
    db = new SqliteDb(raw);
    sqliteWrappers.set(raw, db);
  }
  return db;
}

/**
 * IS THIS TABLE IN THE DATABASE? Asked of the catalogue, never learned from a
 * failed statement: in a Postgres transaction a failed read aborts the rest
 * (the chain-gap booking tool's snapshot is one), and on the first boot after
 * a deploy the shared DDL may not have run yet. to_regclass answers NULL for
 * an absent table on Postgres; SQLite has no such function, and its own
 * catalogue is asked instead. `name` is a plain identifier, never input.
 */
export async function tablePresent(db: Pick<Db, "prepare">, name: string): Promise<boolean> {
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error(`not a table name: ${name}`);
  try {
    const row = (await db.prepare(`SELECT to_regclass('${name}') AS t`).get()) as { t?: unknown } | undefined;
    return row?.t !== null && row?.t !== undefined;
  } catch (e) {
    if (!/no such function: to_regclass/i.test(String((e as Error)?.message ?? ""))) throw e;
    return !!(await db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?").get(name));
  }
}

// ── sqlite → postgres translation ────────────────────────────────────────────
//
// The store writes SQL in the sqlite dialect (that is the self-hosted default and
// the only backend the test suite exercises). These pure functions rewrite it for
// Postgres. They are exported so they can be unit-tested WITHOUT a live database —
// the translation is the part that can silently be wrong, so it is the part with
// tests. The live Postgres round-trip itself is gated before any funding deploy
// (docs/hosted-platform-plan.md), exactly like the grant store's PG backend.

/** Rewrite `?` positional placeholders to Postgres `$1,$2,…`, skipping any inside
 *  single-quoted string literals (the store has none today, but a `?` in a string
 *  must never be renumbered). */
export function toPgPlaceholders(sql: string): string {
  let out = "";
  let n = 0;
  let inStr = false;
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'") {
      inStr = !inStr;
      out += ch;
      continue;
    }
    if (ch === "?" && !inStr) {
      out += "$" + ++n;
      continue;
    }
    out += ch;
  }
  return out;
}

/** Translate ONE store query (not schema) to Postgres. */
export function translateQuery(sql: string): string {
  let s = sql;
  // `INSERT OR IGNORE INTO t (...) VALUES (...)` → append ON CONFLICT DO NOTHING.
  // Both store sites are single-statement with no existing conflict clause.
  if (/INSERT\s+OR\s+IGNORE\s+INTO/i.test(s)) {
    s = s.replace(/INSERT\s+OR\s+IGNORE\s+INTO/i, "INSERT INTO");
    if (!/ON\s+CONFLICT/i.test(s)) s = s.replace(/\s*;?\s*$/, " ON CONFLICT DO NOTHING");
  }
  // sqlite tolerates `ON CONFLICT(cols)`; Postgres wants a space before the list.
  s = s.replace(/ON CONFLICT\(/g, "ON CONFLICT (");
  // `unixepoch()` is sqlite-only; Postgres computes the same integer this way.
  s = s.replace(/unixepoch\(\)/g, "EXTRACT(EPOCH FROM now())::bigint");
  return toPgPlaceholders(s);
}

/** Translate the DDL (CREATE block + an ALTER) to Postgres. Case-sensitive on the
 *  UPPERCASE type/keyword tokens the schema uses, so lowercase prose in the SQL
 *  comments (`the real thing`, `an INTEGER`) is never mistaken for a type. */
export function translateSchema(sql: string): string {
  let s = sql;
  s = s.replace(/PRAGMA[^;]*;/gi, ""); // WAL etc. — no Postgres equivalent, and not needed
  // Auto-increment PK first, before the generic INTEGER rule eats the word.
  s = s.replace(/INTEGER PRIMARY KEY AUTOINCREMENT/g, "BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY");
  s = s.replace(/\bINTEGER\b/g, "BIGINT"); // sqlite INTEGER is 64-bit; match it, and epoch/block fit
  s = s.replace(/\bREAL\b/g, "DOUBLE PRECISION");
  s = s.replace(/unixepoch\(\)/g, "EXTRACT(EPOCH FROM now())::bigint");
  s = s.replace(/ADD COLUMN /g, "ADD COLUMN IF NOT EXISTS "); // idempotent re-runs on an existing db
  return s;
}

// ── postgres backend ─────────────────────────────────────────────────────────

/** The slice of a pg pool/client this driver uses. Kept minimal so `pg` stays a
 *  runtime-only dependency — no `@types/pg`, nothing to resolve at build. Mirrors
 *  grant-store.ts's PgClientLike. */
interface PgQueryable {
  query(sql: string | PgStatement, params?: unknown[]): Promise<{ rows: Record<string, unknown>[]; rowCount: number | null }>;
}
/** pg's own form for a statement with a limit of its own (its `query_timeout`, in milliseconds). */
interface PgStatement {
  text: string;
  values?: unknown[];
  query_timeout?: number;
}
interface PgPoolLike extends PgQueryable {
  connect(): Promise<PgClientLike>;
  on?(event: "error", listener: (e: unknown) => void): unknown;
  on?(event: "connect", listener: (client: PgClientLike) => void): unknown;
}
interface PgClientLike extends PgQueryable {
  /** Back to the pool; given an error, the pool closes the connection instead (pg-pool's release(err)). */
  release(err?: Error): void;
  on?(event: "error", listener: (e: unknown) => void): unknown;
  removeListener?(event: "error", listener: (e: unknown) => void): unknown;
}

/**
 * HOW LONG THIS PROCESS WAITS FOR POSTGRES. A server that refuses is an error
 * and always was; one that takes the call and never answers was a wait without
 * an end, and whatever stood behind it (a page, the whole fleet's pass) waited
 * with it.
 *
 *  - `connectMs`: getting a connection, a new one or a turn when all are out.
 *    For every process, since nobody can use a connection that never comes.
 *  - `statementMs`: one statement, and OFF until a process asks for it at its
 *    start: a tool that copies or counts a whole ledger may rightly take
 *    minutes. The server is told the limit too, so a statement that is merely
 *    slow is ended there and its connection stays good; the client's own limit
 *    comes a few seconds later, for a server that no longer answers at all.
 *    exec() is not held to it: schema and index builds take the time they take,
 *    up to SCHEMA_LIMIT_MS.
 *  - `quietMs`: once a wait has run out, everybody else on this pool fails at
 *    once for this long instead of each waiting its own turn to fail. A pass
 *    over a whole fleet asks a few hundred things, one after the other: at one
 *    limit each it would be an hour before it had failed, and what does not
 *    need the database would have waited with it. Then the next caller asks
 *    again, and an answer ends it. OFF until a process asks for it.
 *  - `max`: connections at most (pg's own default is 10).
 */
export interface PgWaits {
  connectMs: number;
  statementMs: number | null;
  quietMs: number | null;
  max: number | null;
}
const clientLimitMs = (statementMs: number) => statementMs + Math.min(5_000, statementMs);
/** exec() in a process with limits: long enough for any index build, but not for ever. */
const SCHEMA_LIMIT_MS = 15 * 60_000;
/**
 * ONE SET OF LIMITS FOR THE PROCESS, WHICH IS NOT ONE FOR EACH COPY OF THIS
 * FILE. The web server is compiled in layers, and the code that runs once at
 * its start has a copy of its own: limits said there would be unknown to every
 * page. So they hang on the process. (Pools do not: a Db is known by its class,
 * and each copy has its own.)
 */
const pgWaits = ((globalThis as Record<symbol, unknown>)[Symbol.for("merrymen.postgres-waits")] ??=
  { connectMs: 15_000, statementMs: null, quietMs: null, max: null } satisfies PgWaits) as PgWaits;

/** Said once at a process's start: a pool that is already open keeps the limits it was opened with. */
export function setPgWaits(waits: Partial<PgWaits>): void {
  for (const [name, value] of Object.entries(waits) as [keyof PgWaits, number | null | undefined][]) {
    if (value === undefined) continue;
    if (value === null ? name === "connectMs" : !Number.isSafeInteger(value) || value <= 0)
      throw new Error(`not a limit for Postgres: ${name}`);
    (pgWaits as unknown as Record<string, number | null>)[name] = value;
  }
}

/** Params sqlite bound loosely, made safe for pg's stricter serializer: bigints as
 *  decimal strings (the columns that hold them are TEXT), undefined as null. */
function coerceParams(params: unknown[]): unknown[] {
  return params.map((p) => (typeof p === "bigint" ? p.toString() : p === undefined ? null : p));
}

/** A wait of OURS ran out: nothing came back. (A pool whose connections are all out says "timeout exceeded when trying to connect"; that is no silent server.) */
const SILENT = /^(?:Query read timeout|Connection terminated due to connection timeout|timeout expired)/;
const isSilence = (e: unknown): e is Error => e instanceof Error && SILENT.test(e.message);

/** Postgres let a wait run out a moment ago, so this was not sent (PgWaits.quietMs). */
export class DatabaseSilentError extends Error {
  constructor() {
    super("Postgres did not answer a moment ago; not asked again yet");
    this.name = "DatabaseSilentError";
  }
}

/** Whether the server behind one pool answers at all: shared by the pool's Db and every connection taken from it. */
class Hearing {
  private quietUntil = 0;
  constructor(private readonly quietMs: number | null) {}
  /** Before anything new is begun on the pool. What has begun goes on, and fails or not by itself. */
  enter(): void {
    if (Date.now() < this.quietUntil) throw new DatabaseSilentError();
  }
  /** Passes the answer on, and remembers whether there was one. A refusal is one. */
  async listen<T>(asked: Promise<T>): Promise<T> {
    try {
      const answer = await asked;
      this.quietUntil = 0;
      postgresAnswered();
      return answer;
    } catch (e) {
      if (this.quietMs !== null && isSilence(e)) this.quietUntil = Date.now() + this.quietMs;
      throw e;
    }
  }
}

class PgDb implements Db {
  private lockedTransactionRunning = false;
  constructor(
    private q: PgQueryable,
    /** For a connection pinned from a pool (sessionLock), the pool's own Db: see rootDb. */
    readonly root?: PgDb,
    private readonly transactionScoped = false,
    /** The statement limit this pool was opened with (PgWaits), or null for none. */
    private readonly statementMs: number | null = null,
    private readonly hearing: Hearing = new Hearing(null),
  ) {}
  /** One statement, with the client's own limit when the pool has one. */
  private ask(on: PgQueryable, text: string, params?: unknown[], limitMs?: number) {
    return this.hearing.listen(this.statementMs === null
      ? on.query(text, params)
      : on.query({ text, ...(params ? { values: params } : {}), query_timeout: limitMs ?? clientLimitMs(this.statementMs) }));
  }
  /** A connection of one's own from the pool. */
  private async take(): Promise<PgClientLike> {
    this.hearing.enter();
    return this.hearing.listen((this.q as PgPoolLike).connect());
  }
  prepare(sql: string): Stmt {
    const text = translateQuery(sql);
    const ask = async (params: unknown[]) => {
      // On the pool itself this begins something new; on a connection somebody
      // holds, it goes on with what that connection has begun.
      if (!this.root && !this.transactionScoped) this.hearing.enter();
      return this.ask(this.q, text, coerceParams(params));
    };
    return {
      async run(...params) {
        const r = await ask(params);
        // The store never reads lastInsertRowid (verified), so 0 is a safe stand-in
        // rather than an extra RETURNING round-trip on every insert.
        return { changes: r.rowCount ?? 0, lastInsertRowid: 0 };
      },
      async get(...params) {
        return (await ask(params)).rows[0];
      },
      async all(...params) {
        return (await ask(params)).rows;
      },
    };
  }
  async exec(sql: string): Promise<void> {
    // exec carries only DDL here (schema + ALTERs), so it takes the schema dialect.
    const text = translateSchema(sql);
    // Inside a transaction the limits are the caller's own (its SET LOCAL).
    if (this.statementMs === null || this.transactionScoped) {
      await this.ask(this.q, text, undefined, SCHEMA_LIMIT_MS);
      return;
    }
    // The server's limit is lifted for this one statement, on this one
    // connection, and is back before anybody else gets it.
    const own = this.root ? null : await this.take();
    const on = own ?? this.q;
    let broken: Error | undefined;
    try {
      await this.ask(on, "SET statement_timeout = 0");
      await this.ask(on, text, undefined, SCHEMA_LIMIT_MS);
    } catch (e) {
      if (isSilence(e)) broken = e;
      throw e;
    } finally {
      if (!broken) {
        try {
          await this.ask(on, "RESET statement_timeout");
        } catch (e) {
          broken = e instanceof Error ? e : new Error(String(e));
        }
      }
      own?.release(broken);
    }
  }
  async tx<T>(fn: (db: Db) => Promise<T>): Promise<T> {
    if (this.transactionScoped) throw new Error("nested transactions are not supported");
    // Pin the transaction to ONE checked-out connection. A pool.query-per-statement
    // transaction would scatter BEGIN/…/COMMIT across connections and never commit
    // as a unit — the reason the seam routes transactions through tx() at all.
    if (this.root) {
      // A session-lock callback already owns this connection. Do not check
      // out a second connection while holding it (a full pool would deadlock).
      // Transaction-scoped handles have no root and cannot nest transactions.
      if (this.lockedTransactionRunning) throw new Error("nested or concurrent transactions are not supported");
      this.lockedTransactionRunning = true;
      try {
        await this.ask(this.q, "BEGIN");
        const out = await fn(new PgDb(this.q, undefined, true, this.statementMs, this.hearing));
        await this.ask(this.q, "COMMIT");
        return out;
      } catch (error) {
        try { await this.ask(this.q, "ROLLBACK"); } catch { /* original error wins */ }
        throw error;
      } finally {
        this.lockedTransactionRunning = false;
      }
    }
    const client = await this.take();
    let broken: Error | undefined;
    try {
      await this.ask(client, "BEGIN");
      const out = await fn(new PgDb(client, undefined, true, this.statementMs, this.hearing));
      await this.ask(client, "COMMIT");
      return out;
    } catch (e) {
      if (isSilence(e)) {
        // Something on it was never answered, and a ROLLBACK behind that would
        // only be waited for as long again. Closing it rolls back.
        broken = e;
      } else {
        try {
          await this.ask(client, "ROLLBACK");
        } catch (rollback) {
          // The caller gets its own error, not this one. But a connection that
          // could not say it rolled back may still have the transaction open, or
          // a statement nobody waits for any more: closed, never pooled.
          broken = rollback instanceof Error ? rollback : new Error(String(rollback));
        }
      }
      throw e;
    } finally {
      client.release(broken);
    }
  }
  /** withAdvisoryLock's Postgres half: see there. */
  async sessionLock<T>(cls: number, key: number, deadline: number, fn: (db: Db) => Promise<T>, held: () => void): Promise<T> {
    const pool = this.q as PgPoolLike;
    if (this.root || this.transactionScoped || typeof pool.connect !== "function")
      throw new Error("an advisory session lock is taken on a pool, not inside a transaction or session lock");
    for (let pause = 20; ; pause = Math.min(pause * 2, 250)) {
      const client = await this.take();
      let got = false;
      try {
        const r = await this.ask(client, "SELECT pg_try_advisory_lock($1::int, $2::int) AS ok", [cls, key]);
        got = r.rows[0]?.ok === true;
      } catch (e) {
        // Closed, not pooled: the lock may have been taken before the answer was lost.
        client.release(e instanceof Error ? e : new Error(String(e)));
        throw e;
      }
      if (got) {
        held();
        return this.holding(client, cls, key, fn);
      }
      client.release();
      if (Date.now() + pause > deadline) throw new LockBusyError();
      await new Promise((r) => setTimeout(r, pause));
    }
  }
  private async holding<T>(client: PgClientLike, cls: number, key: number, fn: (db: Db) => Promise<T>): Promise<T> {
    // The pool listens for a connection's errors only while it is idle. Held
    // here while `fn` awaits other things, a connection the server drops would
    // otherwise emit an error nobody handles, and that ends the process; with
    // this, the statements on it fail instead, and it is closed below.
    const quiet = () => {};
    client.on?.("error", quiet);
    let broken: Error | undefined;
    try {
      return await fn(new PgDb(client, this, false, this.statementMs, this.hearing));
    } catch (e) {
      if (isSilence(e)) broken = e; // Closed below, which lets go of the lock too.
      throw e;
    } finally {
      if (!broken) {
        try {
          await this.ask(client, "SELECT pg_advisory_unlock($1::int, $2::int)", [cls, key]);
        } catch (e) {
          broken = e instanceof Error ? e : new Error(String(e));
        }
      }
      client.removeListener?.("error", quiet);
      // A connection that could not say it let go is closed, never pooled: a
      // session lock goes with its connection, and a pooled one would keep it.
      client.release(broken);
    }
  }
}

/** The lock was still held elsewhere when the wait ran out. */
export class LockBusyError extends Error {
  constructor() {
    super("the lock is held elsewhere; try again");
    this.name = "LockBusyError";
  }
}

/**
 * A DATABASE FAILURE THAT IS WEATHER, NOT A DECISION: the same statement may
 * well succeed if it is simply asked again.
 *
 * 57014 is a statement timeout (PostgreSQL logged one at 11:01:01 on
 * 2026-10-05, "canceling statement due to statement timeout"); 55P03 is
 * lock_not_available (a `NOWAIT` or a lock_timeout); the 08 class and the
 * 57P0x codes are a dropped or restarting server; 53xxx is the server out of
 * connections, memory or disk; 40001/40P01 are serialization and deadlock
 * aborts. The node codes and pg/pg-pool messages are the client side of the
 * same events: a reset socket, a pool that could not hand out a connection in
 * time, a connection that ended under a query.
 *
 * Deliberately NOT transient: any other SQLSTATE — above all 23505, a
 * uniqueness the table enforces, and the 42 class, schema drift — and
 * anything that is not an Error. Those are answers, and asking again gets the
 * same one. Callers that have refusals of their own exclude them first
 * (recovery-reply-isolation.ts isTransientReplyDbError).
 */
const TRANSIENT_SQLSTATE = /^(?:08[0-9A-Z]{3}|53[0-9A-Z]{3}|57014|57P0[1-4]|55P03|40001|40P01)$/;
const TRANSIENT_NODE = new Set(["ECONNRESET", "ECONNREFUSED", "ETIMEDOUT", "EPIPE", "EHOSTUNREACH", "ENETUNREACH", "EAI_AGAIN", "ENOTFOUND"]);
const TRANSIENT_MESSAGE = /^(?:Connection terminated|Client has encountered a connection error|Client was closed and is not queryable|timeout exceeded when trying to connect|Query read timeout|timeout expired|Postgres did not answer a moment ago)/;
export function isTransientDbError(e: unknown): boolean {
  if (!(e instanceof Error)) return false;
  const code = (e as { code?: unknown }).code;
  if (typeof code === "string" && (TRANSIENT_SQLSTATE.test(code) || TRANSIENT_NODE.has(code))) return true;
  return TRANSIENT_MESSAGE.test(e.message);
}

/** Per Db, per lock: the tail of this process's queue for it. */
const queued = new WeakMap<object, Map<string, Promise<void>>>();

/**
 * ONE HOLDER AT A TIME, ACROSS PROCESSES, OF THE LOCK (cls, key), WHILE `fn`
 * RUNS — and `fn`'s statements go through the Db it is handed.
 *
 * On Postgres that is a SESSION-level advisory lock, the two-int form, on one
 * connection checked out of the pool for the whole of `fn`, and the Db handed
 * to `fn` runs its statements on that same connection, one at a time and each
 * committed as it runs (no transaction: nobody waits on a row it wrote).
 * Everything `fn` does through the database takes that one connection, so a
 * pool full of holders can never be a pool full of holders each waiting for a
 * second connection. The lock is TRIED, never waited on with a connection
 * held: a caller that finds it taken gives the connection back and tries again
 * shortly, until `waitMs` has passed, and then gets LockBusyError. A process
 * that dies holding it closes the connection, and Postgres lets go.
 *
 * Within this process callers queue first (a caller that gives up keeps its
 * place only until the one before it is done), so a burst from one process
 * holds one connection, not one each. On sqlite, and any Db that is not a
 * Postgres pool, that queue is the whole lock: one process by construction.
 */
export async function withAdvisoryLock<T>(db: Db, cls: number, key: number, fn: (db: Db) => Promise<T>, waitMs = 15_000): Promise<T> {
  const deadline = Date.now() + waitMs;
  const name = `${cls}:${key}`;
  let queue = queued.get(db);
  if (!queue) queued.set(db, (queue = new Map()));
  let counts = waiting.get(db);
  if (!counts) waiting.set(db, (counts = new Map()));
  const ahead = queue.get(name) ?? Promise.resolve();
  let leave!: () => void;
  const left = new Promise<void>((r) => (leave = r));
  // The next caller's turn: once the one ahead of this one is done AND this
  // one has left. A caller that gives up leaves at once, so whoever is next
  // still waits for the holder, never for somebody who has gone.
  const tail = ahead.then(() => left);
  queue.set(name, tail);
  counts.set(name, (counts.get(name) ?? 0) + 1);
  let isWaiting = true;
  const stopWaiting = () => {
    if (!isWaiting) return;
    isWaiting = false;
    const n = (counts.get(name) ?? 1) - 1;
    if (n > 0) counts.set(name, n);
    else counts.delete(name);
  };
  try {
    if (!(await settlesBy(ahead, deadline))) throw new LockBusyError();
    if (db instanceof PgDb) return await db.sessionLock(cls, key, deadline, fn, stopWaiting);
    stopWaiting();
    return await fn(db);
  } finally {
    stopWaiting();
    leave();
    if (queue.get(name) === tail) queue.delete(name);
  }
}

/** True once `p` settles, false if `deadline` comes first. */
async function settlesBy(p: Promise<void>, deadline: number): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      p.then(() => true),
      new Promise<boolean>((r) => {
        timer = setTimeout(() => r(false), Math.max(0, deadline - Date.now()));
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/** Per Db, per lock: callers in this process that want it and do not hold it yet. */
const waiting = new WeakMap<object, Map<string, number>>();

/**
 * How many callers in this process are waiting for the lock: queued behind
 * another here, or (Postgres) trying it while another process holds it. For a
 * test to wait on, never for code to decide by.
 */
export function advisoryLockWaitersForTest(db: Db, cls: number, key: number): number {
  return waiting.get(db)?.get(`${cls}:${key}`) ?? 0;
}

/**
 * The Db a connection pinned by withAdvisoryLock was taken from, or `db`
 * itself: what per-database memos (a table made once) are keyed on, so each
 * pinned connection does not count as a database of its own.
 */
export function rootDb(db: Db): Db {
  return db instanceof PgDb && db.root ? db.root : db;
}

/**
 * ONE POOL PER URL, FOR THE LIFE OF THE PROCESS.
 *
 * A pg.Pool is designed to be long-lived and shared — that is the entire point
 * of a pool — so building one per call and never ending it is not a small
 * waste, it is an unbounded one. The orchestrator called makePgDb from three
 * places on its 15-second reconcile, which is three fresh pools every fifteen
 * seconds, each holding its own sockets, for as long as the service runs.
 *
 * The web tier had already worked around it by memoising the driver by hand,
 * which is the tell: the footgun was in this function's contract rather than in
 * its callers. Memoising HERE removes it for every caller, present and future.
 *
 * Keyed on the URL because a process could legitimately talk to two databases,
 * and the promise (not the resolved Db) is cached so concurrent first callers
 * share one in-flight connect rather than racing to build two pools.
 */
const pools = new Map<string, Promise<Db>>();

export function makePgDb(url: string): Promise<Db> {
  const existing = pools.get(url);
  if (existing) return existing;
  const started = openPgDb(url).catch((e) => {
    // A failed connect must not poison the cache: the next tick should get a
    // fresh attempt rather than inheriting this rejection for ever.
    pools.delete(url);
    throw e;
  });
  pools.set(url, started);
  return started;
}

/** Test seam: drop the cached pools so a test can change the environment. */
export function resetPgPoolsForTest(): void {
  pools.clear();
}

/**
 * Open the Postgres backend: dynamic-import `pg` (runtime-only, absent from this
 * repo and from any self-hosted install), teach it to hand back int8/BIGINT as a
 * JS number so the store's readers see the same shape sqlite gave them, and pool
 * the connections. The schema is run by the caller through `exec()`.
 */
async function openPgDb(url: string): Promise<Db> {
  // @ts-expect-error pg has no types here (runtime-only); webpackIgnore stops the bundler resolving it
  const pg = (await import(/* webpackIgnore: true */ "pg")) as unknown as {
    Pool: new (c: {
      connectionString: string;
      max?: number;
      connectionTimeoutMillis?: number;
      statement_timeout?: number;
      keepAlive?: boolean;
      keepAliveInitialDelayMillis?: number;
    }) => PgPoolLike;
    types: { setTypeParser(oid: number, fn: (v: string) => unknown): void };
  };
  // int8 (oid 20) defaults to a JS string in node-postgres; sqlite returned a
  // number. Every int8 column here (epoch seconds, block numbers, ids, chat ids)
  // is well within 2^53, so Number is exact and keeps the store's read code — which
  // does arithmetic and comparisons on these — unchanged.
  pg.types.setTypeParser(20, (v) => (v === null ? null : Number(v)));
  const { connectMs, statementMs, quietMs, max } = pgWaits;
  const pool = new pg.Pool({
    connectionString: url,
    connectionTimeoutMillis: connectMs,
    ...(statementMs === null ? {} : { statement_timeout: statementMs }),
    ...(max === null ? {} : { max }),
    // A peer that vanished without a word (a host gone, a route cut) is found
    // out by the kernel instead of being waited for.
    keepAlive: true,
    keepAliveInitialDelayMillis: 10_000,
  });
  // A CONNECTION THAT DIES IS WEATHER, NOT THE END OF THE PROCESS. The pool
  // drops an idle connection the server closed (a restart, a failover, a
  // reaper) and says so with an 'error' event, which without a listener is an
  // uncaught exception: one restart of Postgres ended every process that had
  // merely asked it something before. The next statement opens a new one.
  pool.on?.("error", (e) => sayDropped(e));
  // And one that dies while somebody holds it: the pool takes its own listener
  // off for as long as it is out. Its statements fail by themselves; this only
  // keeps the event from ending the process.
  pool.on?.("connect", (client) => { client.on?.("error", () => {}); });
  return new PgDb(pool, undefined, false, statementMs, new Hearing(quietMs));
}

/** Said at most once a minute, by its code alone: a driver's message can carry a host or a role. */
let droppedSaidAt = 0;
function sayDropped(e: unknown): void {
  const now = Date.now();
  if (now - droppedSaidAt < 60_000) return;
  droppedSaidAt = now;
  const code = (e as { code?: unknown } | null)?.code;
  console.error(`[db] Postgres closed an idle connection (${typeof code === "string" && /^[A-Z0-9_]{1,32}$/.test(code) ? code : "no code"}); the next statement opens a new one`);
}
