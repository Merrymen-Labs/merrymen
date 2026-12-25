/**
 * WORK THAT CAN WAIT. A place is built, its paint is mixed and its shapes are sent to the graphics card in many small
 * steps, and a step is only taken while the picture that is being made has time left. So a whole country can grow beside
 * somebody who plays with him, and not one picture comes late.
 */
/** A step may say what has to come true before the next one: something the graphics card does on its own meanwhile. */
export type Step = void | (() => boolean);
export type Work<T = unknown> = Generator<Step, T>;
export type Chore = { /** Somebody stands there and waits for it: it goes first, and gets more of every picture. */ wanted: boolean };
type Job = Chore & { work: Work; until: (() => boolean) | null; fail: (e: unknown) => void };

export class Chores {
  private readonly jobs: Job[] = [];
  /** How long a step takes on this machine, by the longest of late. A slow phone soon takes one in each picture. */
  private long = 0.5;
  constructor(private readonly clock: () => number = () => performance.now()) {}
  do(work: Work, wanted = false, fail: (e: unknown) => void = () => {}): Chore { const j: Job = { work, wanted, fail, until: null }; this.jobs.push(j); return j; }
  /** Somebody waits. */
  get wanted() { return this.jobs.some((j) => j.wanted); }
  get idle() { return !this.jobs.length; }
  /** Works for about so many milliseconds: always one step, and then as many as surely fit. Says whether anything was done. */
  turn(ms: number, all = true): boolean {
    const end = this.clock() + ms; let did = false;
    for (;;) {
      const j = this.next(all), t = this.clock(); if (!j || (did && t + this.long > end)) return did; did = true;
      try { const r = j.work.next(); if (r.done) this.drop(j); else j.until = typeof r.value === "function" ? r.value : null; } catch (e) { this.drop(j); j.fail(e); }
      this.long = Math.max(this.clock() - t, this.long * 0.92);
    }
  }
  /** What somebody waits for goes first. Of the rest, one is finished before the next is begun. */
  private next(all: boolean): Job | null {
    const can = (j: Job) => { if (j.until && !j.until()) return false; j.until = null; return true; };
    for (const j of this.jobs) if (j.wanted && can(j)) return j; if (!all) return null;
    const j = this.jobs.find((q) => !q.wanted); return j && can(j) ? j : null;
  }
  private drop(j: Job) { const i = this.jobs.indexOf(j); if (i >= 0) this.jobs.splice(i, 1); }
  clear() { this.jobs.length = 0; }
}

/** All the steps at once, for whoever has nothing else to do. */
export function atOnce<T>(work: Generator<unknown, T>): T { for (;;) { const r = work.next(); if (r.done) return r.value; } }

let bell: MessageChannel | null = null; const line: (() => void)[] = [];
/** As soon as the page has answered whoever touches it. A clock that is set to nothing waits four milliseconds each time. */
export function next(f: () => void) { if (!bell) { bell = new MessageChannel(); bell.port1.onmessage = () => line.shift()?.(); } line.push(f); bell.port2.postMessage(0); }
