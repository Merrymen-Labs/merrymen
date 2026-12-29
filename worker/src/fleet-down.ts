/**
 * WHO SHOULD BE RUNNING AND IS NOT, and since when.
 *
 * For 26 days no agent of a whole fleet ran, and every line that said so was
 * true and said something else: a home that could not be written, a restore
 * that failed, a worker that died, a lease held elsewhere. Each of them is one
 * of many reasons, and a reason nobody thought of has no line at all. This
 * asks the one question behind all of them. The pass names who should run
 * (`meant`), the watch looks who does (`look`), and whoever should and does
 * not is down, whatever the reason.
 */

/** Out for less than this is a start, a deploy, a restart that went well. */
export const DOWN_AFTER_SEC = 10 * 60;
/** This many deaths inside the hour, and an agent that comes back each time is still not one that runs. */
const CRASHES_AN_HOUR = 4;
const HOUR_SEC = 3600;

export interface DownNow {
  tenant: string;
  /** Unix seconds. */
  since: number;
  why: "down" | "crashing";
  /** How often its worker has died inside the last hour. */
  deaths: number;
}

export class WorkersDown {
  private should: ReadonlySet<string> = new Set();
  private readonly off = new Map<string, number>();
  private readonly died = new Map<string, number[]>();
  private readonly told = new Set<string>();

  /** Who should run here, as the last pass that could tell says. */
  meant(tenants: Iterable<string>): void {
    this.should = new Set(tenants);
    for (const map of [this.off, this.died]) for (const t of [...map.keys()]) if (!this.should.has(t)) map.delete(t);
    for (const t of [...this.told]) if (!this.should.has(t)) this.told.delete(t);
  }
  wants(tenant: string): boolean {
    return this.should.has(tenant);
  }
  /** How many should run. */
  get size(): number {
    return this.should.size;
  }
  /** Its worker has ended, or was ended because it hung. */
  death(tenant: string, nowSec: number): void {
    this.died.set(tenant, [...(this.died.get(tenant) ?? []), nowSec].filter((t) => nowSec - t < HOUR_SEC));
  }
  /** One look: `up` says of an agent whether its worker has run for a while and beats. Returns who is down, longest first. */
  look(up: (tenant: string) => boolean, nowSec: number): DownNow[] {
    const out: DownNow[] = [];
    for (const tenant of this.should) {
      const deaths = (this.died.get(tenant) ?? []).filter((t) => nowSec - t < HOUR_SEC);
      if (up(tenant)) this.off.delete(tenant);
      else if (!this.off.has(tenant)) this.off.set(tenant, nowSec);
      const since = this.off.get(tenant);
      if (deaths.length >= CRASHES_AN_HOUR) out.push({ tenant, since: Math.min(since ?? deaths[0]!, deaths[0]!), why: "crashing", deaths: deaths.length });
      else if (since !== undefined && nowSec - since >= DOWN_AFTER_SEC) out.push({ tenant, since, why: "down", deaths: deaths.length });
    }
    return out.sort((a, b) => a.since - b.since);
  }
  /** Of those `look` just gave: who was said to be down and is no longer. */
  back(down: readonly DownNow[]): string[] {
    const now = new Set(down.map((d) => d.tenant)), over = [...this.told].filter((t) => !now.has(t));
    this.told.clear();
    for (const t of now) this.told.add(t);
    return over;
  }
}
