/**
 * THE SUPERVISOR'S STEPS, EACH ANSWERING FOR ITSELF.
 *
 * One pass of the orchestrator's loop (runOrchestrator) is a row of steps for
 * the whole fleet: bring the running set in line with the store, look at the
 * heartbeats, copy the books, fetch the news, carry the orders. What one of
 * them does must never decide whether the others happen.
 *
 *  - A step that throws is said, and the pass goes on behind it.
 *  - A step that may be waiting on somebody else's machine is given a time to
 *    answer in. Past it the pass goes on; the step itself is left to finish
 *    and is not started again until it has, so nothing runs beside itself.
 *  - Two steps are waited for however long they take, because the next one
 *    must not run beside them: bringing the running set in line, and copying
 *    the books. Of these it is watched that they MOVE. Each says so after every
 *    agent (`moved`); one that has not for minutes is stuck, and what follows
 *    from that is the orchestrator's to decide (besideTheLoop).
 *
 * It keeps what is wrong and since when, which the heartbeat carries.
 */

/** done · failed: it threw · late: still running, no longer waited for · under-way: the last one has not finished, so this one was not started. */
export type StepEnd = "done" | "failed" | "late" | "under-way";

export interface StepTrouble {
  step: string;
  why: "failed" | "late";
  /** Unix seconds: when it first did not work. */
  since: number;
}

/** The same trouble is said again this often while it lasts, so it is never only in a log that has rotated away. */
const RESAY_MS = 30 * 60_000;

const words = (e: unknown): string => (e instanceof Error ? e.message : String(e));

export class FleetSteps {
  private readonly running = new Set<string>();
  private readonly wrong = new Map<string, StepTrouble & { said: string; saidAt: number }>();
  private waited: { step: string; since: number } | null = null;
  private movedAt = 0;

  constructor(
    private readonly log: (line: string) => void,
    private readonly now: () => number = () => Date.now(),
  ) {}

  /**
   * Run one step. Never throws. With `limitMs` the caller waits that long and
   * no longer; without it the caller waits for the end, and the step is the
   * one whose movement is watched.
   */
  async run(step: string, fn: () => unknown, limitMs?: number): Promise<StepEnd> {
    if (this.running.has(step)) return "under-way";
    this.running.add(step);
    const startedAt = this.now();
    let ended = false;
    const work: Promise<StepEnd> = (async () => fn())()
      .then(
        (): StepEnd => {
          this.well(step, startedAt);
          return "done";
        },
        (e): StepEnd => {
          this.trouble(step, "failed", `${words(e)} — the rest of the pass goes on without it`);
          return "failed";
        },
      )
      .finally(() => {
        ended = true;
        this.running.delete(step);
      });
    if (limitMs === undefined) {
      const before = this.waited;
      this.waited = { step, since: startedAt };
      this.movedAt = startedAt;
      try {
        return await work;
      } finally {
        this.waited = before;
      }
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<StepEnd>((resolve) => {
      timer = setTimeout(() => {
        // It may have ended in the same turn of the clock.
        if (!ended) this.trouble(step, "late", `no answer within ${Math.round(limitMs / 1000)}s — the rest of the pass goes on, and it is not started again until it has finished`);
        resolve("late");
      }, limitMs);
    });
    try {
      return await Promise.race([work, late]);
    } finally {
      clearTimeout(timer);
    }
  }

  /** Something inside the step that is waited for was finished: the next agent, the next table. */
  moved(): void {
    this.movedAt = this.now();
  }

  /** The step being waited for, and how long nothing in it has moved. Null between two steps. */
  still(): { step: string; ms: number } | null {
    if (!this.waited) return null;
    return { step: this.waited.step, ms: Math.max(0, this.now() - Math.max(this.waited.since, this.movedAt)) };
  }

  /** What is wrong now, oldest first. */
  troubles(): StepTrouble[] {
    return [...this.wrong.values()].map(({ step, why, since }) => ({ step, why, since })).sort((a, b) => a.since - b.since);
  }

  private well(step: string, startedAt: number): void {
    const was = this.wrong.get(step);
    if (!was) return;
    this.wrong.delete(step);
    const took = Math.round((this.now() - startedAt) / 1000);
    this.log(`${step}: works again${was.why === "late" ? ` (it took ${took}s)` : ""}`);
  }

  private trouble(step: string, why: StepTrouble["why"], detail: string): void {
    const was = this.wrong.get(step), at = this.now(), said = `${why}: ${detail}`;
    const quiet = was !== undefined && was.said === said && at - was.saidAt < RESAY_MS;
    this.wrong.set(step, { step, why, since: was?.since ?? Math.floor(at / 1000), said, saidAt: quiet ? was.saidAt : at });
    if (!quiet) this.log(`[alert] ${step}: ${why === "failed" ? "failed — " : ""}${detail}`);
  }
}
