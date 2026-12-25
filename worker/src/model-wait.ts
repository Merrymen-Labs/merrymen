/**
 * HOW LONG A LANGUAGE MODEL IS WAITED FOR.
 *
 * A model that answers nothing is not a refusal and not an error: it is a call
 * that never comes back, and whatever waited for it waits with it. So every
 * call has an end (inTime), from the request to the last byte of the answer,
 * and the loop that trades does not wait even that long (Aside): it asks, waits
 * a moment, goes on with what needs no model (stops, profit-taking, the owner's
 * orders), and takes the answer in a later tick.
 */

/** From the request to the last byte. A healthy host needs seconds. */
export const MODEL_WAIT_MS = 60_000;
/** A model on the owner's own machine, or at an address they gave: it may write slowly, and nobody else's work waits for it. */
export const OWN_MODEL_WAIT_MS = 240_000;

/** `MERRYMEN_MODEL_WAIT_MS` is for whoever runs the machine and knows their host better. */
export function modelWaitMs(creds: { provider: string }): number {
  const set = Number(process.env.MERRYMEN_MODEL_WAIT_MS);
  if (Number.isFinite(set) && set >= 100 && set <= 600_000) return set;
  return creds.provider === "ollama" || creds.provider === "custom" ? OWN_MODEL_WAIT_MS : MODEL_WAIT_MS;
}

/**
 * One call with its end. `call` hands the signal to the request, so that the
 * connection is closed and not only forgotten; a transport that ignores the
 * signal is left behind all the same. `still` begins the time anew: a reply
 * that arrives piece by piece is late when the next piece is, not when it is
 * long. The caller's own signal ends it earlier, in the caller's own words.
 */
export async function inTime<T>(
  who: string,
  ms: number,
  own: AbortSignal | undefined,
  call: (signal: AbortSignal, still: () => void) => Promise<T>,
): Promise<T> {
  const limit = new AbortController();
  // "timed out" is what llm-failure.ts and the X writer file as "not reached".
  const late = new Error(`${who} timed out: no answer within ${Math.round(ms / 1000)} seconds`);
  let timer: ReturnType<typeof setTimeout>;
  const begin = () => {
    timer = setTimeout(() => limit.abort(late), ms);
  };
  begin();
  const running = call(own ? AbortSignal.any([own, limit.signal]) : limit.signal, () => {
    clearTimeout(timer);
    if (!limit.signal.aborted) begin();
  });
  try {
    return await Promise.race([
      running,
      new Promise<never>((_, no) => limit.signal.addEventListener("abort", () => no(late), { once: true })),
    ]);
  } catch (e) {
    throw limit.signal.aborted && !own?.aborted ? late : e;
  } finally {
    clearTimeout(timer!);
    running.catch(() => {});
  }
}

/** How long a tick itself waits for a model: about what a healthy one needs. */
export const TICK_WAITS_MS = 20_000;

interface Asked<T> {
  settled: { value: T } | { error: unknown } | null;
}

/**
 * ONE QUESTION BESIDE THE LOOP.
 *
 * `ask` gives the answer if it comes while the tick waits, and null if it does
 * not; `late` then gives it to a later tick, once. While it is open there is no
 * second question (`open`). What the asker does with a late answer is its own
 * affair: it was formed on an earlier look at the market, so it is applied to
 * the present one, by the same rules as any other.
 */
export class Aside<T> {
  private asked: Asked<T> | null = null;
  constructor(private readonly waitMs: number = TICK_WAITS_MS) {}

  get open(): boolean {
    return this.asked !== null;
  }

  async ask(work: () => Promise<T>): Promise<{ value: T } | null> {
    if (this.asked) throw new Error("a question is open already");
    const mine: Asked<T> = { settled: null };
    const settled = work().then(
      (value) => void (mine.settled = { value }),
      (error: unknown) => void (mine.settled = { error }),
    );
    this.asked = mine;
    let timer: ReturnType<typeof setTimeout>;
    await Promise.race([settled, new Promise<void>((yes) => (timer = setTimeout(yes, this.waitMs)))]);
    clearTimeout(timer!);
    return this.late();
  }

  /** The answer, once, if it has come. Throws what the work threw. */
  late(): { value: T } | null {
    const settled = this.asked?.settled ?? null;
    if (!settled) return null;
    this.asked = null;
    if ("error" in settled) throw settled.error;
    return settled;
  }
}
