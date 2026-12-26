/** LONG WORK IN SHORT TURNS: this process answers everybody else as well, so after three thousandths of a second whoever is waiting comes first. */
import type { Turns } from "./portrait";

const TURN_MS = 3;
/** Works until `until` (as `performance.now()` counts), and not a turn longer: what nobody waits for any more is not finished. */
export const turnsUntil = (until: number): Turns => async (work) => {
  for (;;) {
    const end = performance.now() + TURN_MS; let step = work.next(); while (!step.done && performance.now() < end) step = work.next();
    if (step.done) return step.value; if (performance.now() > until) { work.return(undefined as never); throw new Error("the picture took too long"); }
    await new Promise<void>((on) => setImmediate(on));
  }
};
