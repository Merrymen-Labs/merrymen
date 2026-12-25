/**
 * HOW LONG A PAGE'S QUESTIONS WAIT FOR POSTGRES, said once when the server
 * starts (instrumentation.ts), before anything is asked.
 *
 * A page gives each of its parts a second and a half (within.ts). These are
 * the limits behind that one: they end what nobody waits for any more, so that
 * a slow question gives its connection back and a server that says nothing
 * does not hold all of them.
 *
 *   connectMs    for a connection, or a turn when all are out;
 *   statementMs  for one statement; the slowest page here needs a fraction;
 *   quietMs      once Postgres let a wait run out, everybody else is told at
 *                once for this long, instead of each finding it out alone;
 *   max          connections of this one server. Postgres takes a hundred by
 *                default, and the agents' service needs its own.
 */
import { setPgWaits, type PgWaits } from "../../../worker/src/db";

export const WEB_PG_WAITS: PgWaits = { connectMs: 3_000, statementMs: 10_000, quietMs: 3_000, max: 20 };

export function limitWebPostgres(): void {
  setPgWaits(WEB_PG_WAITS);
}
