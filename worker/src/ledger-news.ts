/**
 * "THERE IS SOMETHING NEW IN MY BOOK": one word from an agent to the supervisor that started it, which copies that
 * agent's book at once instead of at its next round (orchestrator.ts hurryCopy).
 *
 * THE WORD CARRIES NOTHING: no row, no name, no number. Whose book it is, the channel it came over says. So a wrong or
 * a forged one can do no more than have the same book copied once again.
 *
 * IT MAY BE LOST. The rows are in the agent's own file before it is said, and the supervisor goes round every fifteen
 * seconds with or without it.
 */

/** Not an object, so whoever else listens on the channel (fomo/broker.ts, flow-broker.ts, fast-lane.ts) passes over it. */
export const LEDGER_NEWS = "ledger";
/** At most four times a second, however much is written. */
export const NEWS_EVERY_MS = 250;

/** What store.ts calls once a row its owner should see is in the file. Nobody listens where there is no supervisor. */
export const written = {
  listener: null as (() => void) | null,
  say(): void { this.listener?.(); },
};

/** The first word at once; what follows within `everyMs` is one word at the end of it. */
export function newsTeller(tell: () => void, everyMs = NEWS_EVERY_MS): () => void {
  let waiting = false, more = false;
  const say = (): void => {
    if (waiting) { more = true; return; }
    waiting = true;
    more = false;
    tell();
    setTimeout(() => { waiting = false; if (more) say(); }, everyMs).unref();
  };
  return say;
}

/** An agent of a fleet tells its supervisor from here on. Without a channel nothing changes. */
export function tellSupervisorOfNews(hosted: boolean, proc: Pick<NodeJS.Process, "send" | "connected"> = process): void {
  if (!hosted || typeof proc.send !== "function") return;
  written.listener = newsTeller(() => {
    // With a callback, so a send on a channel that is closing ends in it and not in an 'error' that ends the agent.
    try { if (proc.connected) proc.send!(LEDGER_NEWS, undefined, undefined, () => {}); } catch { /* the round copies it */ }
  });
}
