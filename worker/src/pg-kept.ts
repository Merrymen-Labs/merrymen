/**
 * ONE CONNECTION TO POSTGRES, KEPT OPEN AND REPLACED WHEN IT DIES.
 *
 * The small stores (settings, follows, pictures, likes, the tour) each keep one
 * connection for as long as the process lives. Postgres restarts, a network
 * drops a quiet line, a server stops answering. Nobody listened for that: the
 * event ended the process, or the dead connection was kept and every later
 * call on that store failed until somebody restarted it. Here a connection
 * that is gone is forgotten, and the next call opens another.
 *
 * THE CALL THAT LOST IT STILL FAILS AND IS NEVER SENT AGAIN. It may have been
 * a write, and whether it arrived is exactly what nobody knows.
 *
 * NO WAIT IS WITHOUT AN END. These stores ask for single rows of small tables,
 * so the limits are far above anything they need: they are there for a server
 * that takes the call and says nothing.
 *
 * `pg` is imported at RUNTIME only (webpackIgnore), so the file backends build
 * with it absent.
 */
import { postgresAnswered } from "./pg-heard";

export interface PgClientLike {
  query(sql: string, params?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
}
/** What a real client has besides; a stand-in in a test may have none of it. */
interface Watched extends PgClientLike {
  on?(event: "error" | "end", listener: () => void): unknown;
  end?(): unknown;
}
export type PgConnect = (url: string) => Promise<PgClientLike>;

export interface PgLimits { connectMs: number; statementMs: number }
const LIMITS: PgLimits = { connectMs: 15_000, statementMs: 20_000 };

/** Open one connection. A server that refuses, or does not answer in time, is an error and leaves nothing open. */
export async function connectPgClient(url: string, limits: PgLimits = LIMITS): Promise<PgClientLike> {
  // @ts-expect-error pg has no types here (runtime-only); webpackIgnore stops the bundler resolving it
  const pg = (await import(/* webpackIgnore: true */ "pg")) as unknown as {
    Client: new (c: Record<string, unknown>) => Watched & { connect(): Promise<void> };
  };
  const c = new pg.Client({
    connectionString: url,
    connectionTimeoutMillis: limits.connectMs,
    // The server ends a statement that is merely slow, and the connection stays
    // good. Our own limit comes a little later, for one that no longer answers.
    statement_timeout: limits.statementMs,
    query_timeout: limits.statementMs + Math.min(5_000, limits.statementMs),
    keepAlive: true,
    keepAliveInitialDelayMillis: 10_000,
  });
  // Before anybody watches it: a connection may die between here and there.
  c.on?.("error", () => {});
  try {
    await c.connect();
    return c;
  } catch (e) {
    close(c);
    throw e;
  }
}

function close(c: Watched): void {
  void Promise.resolve().then(() => c.end?.()).catch(() => {});
}

/** The connection can no longer be asked, whatever its own event says. An answer that was refused is not this. */
const UNUSABLE = /^(?:Query read timeout|Connection terminated|Client (?:has encountered a connection error|was closed))/;

/**
 * The same connection, and `lost` is called once when it is gone: closed by
 * the server, broken, or silent past its limit. It is closed from our side
 * then too, so that a server which wakes up later has nobody waiting there.
 */
export function watchPgClient(client: PgClientLike, lost: () => void): PgClientLike & { end(): void } {
  const c = client as Watched;
  let gone = false;
  const drop = () => {
    if (gone) return;
    gone = true;
    lost();
    close(c);
  };
  c.on?.("error", drop);
  c.on?.("end", drop);
  return {
    async query(sql, params) {
      try {
        const answer = await c.query(sql, params);
        postgresAnswered();
        return answer;
      } catch (e) {
        if (e instanceof Error && UNUSABLE.test(e.message)) drop();
        throw e;
      }
    },
    end: drop,
  };
}

/**
 * A store's way to its connection: opened by the first call, `prepare`d once
 * (its tables), shared by every call after, opened afresh after it was lost or
 * never came. Callers that arrive together share one attempt.
 */
export function keptPgClient(open: () => Promise<PgClientLike>, prepare: (c: PgClientLike) => Promise<void> = async () => {}): () => Promise<PgClientLike> {
  let ready: Promise<PgClientLike> | null = null;
  return () => {
    if (ready) return ready;
    const forget = () => { if (ready === started) ready = null; };
    const started: Promise<PgClientLike> = (async () => {
      const c = watchPgClient(await open(), forget);
      try {
        await prepare(c);
      } catch (e) {
        // Closed, so that a start which keeps failing does not leave one open each time.
        c.end();
        throw e;
      }
      return c;
    })();
    ready = started;
    started.catch(forget);
    return started;
  };
}
