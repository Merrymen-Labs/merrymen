/**
 * HOW MANY ANSWERS POSTGRES HAS GIVEN THIS PROCESS, whoever asked. Who waits for
 * one of their own looks at it twice: when it grew, the database is at work and
 * only busy; when it stands still, nothing is coming back to anybody
 * (web/src/lib/within.ts). A count and not a time, so that no clock decides it.
 *
 * On the process, because the web server is compiled in layers and each has its
 * own copy of this file.
 */
const heard = ((globalThis as Record<symbol, unknown>)[Symbol.for("merrymen.postgres-answers")] ??= { count: 0 }) as { count: number };

export const postgresAnswered = (): void => { heard.count += 1; };
export const postgresAnswers = (): number => heard.count;
