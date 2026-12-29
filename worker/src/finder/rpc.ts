/**
 * ASKING THE CHAIN, POLITELY: one question at a time for the whole finder, many
 * small ones in one bundle. When an address refuses, it is left alone for a
 * while and the next one answers. Reading only; no key of anybody goes out.
 *
 * WHO CAN WAIT, RIDES ALONG: `ride` puts a question into the next bundle that is
 * sent anyway, so the money in the pools and the people behind the trades cost
 * no request of their own.
 */
import { robinhoodChain } from "../../../packages/core/src/chain";

export type Call = [method: string, params: unknown[]];
export interface Address {
  url: string;
  /** Questions in one bundle, and blocks in one question for events, at most. The second falls when it is refused. */
  bundle: number;
  span: number;
  /** Does it answer for the events of one address over two weeks? */
  far: boolean;
}
/** Too many blocks or too many events were asked for at once. */
export class TooWide extends Error {}
/** Blocks were asked for that are not there yet. */
export class PastHead extends TooWide {}
/** Nobody answers just now. */
export class Refused extends Error {}
/** Instead of an answer: the address is there, but what was called used up all its gas or gave up. The question is at fault, not the address. */
export const FAILED = Symbol("failed");

/** The chain's own address first, dRPC's free one behind it (3 questions, 100 blocks at most). MERRYMEN_FINDER_RPC names others, with commas. */
export function addressesOf(env: Record<string, string | undefined> = process.env): Address[] {
  const own = (env.MERRYMEN_FINDER_RPC ?? "").split(/[\s,]+/).filter((u) => /^https?:\/\//.test(u));
  return own.length ? own.map((url) => ({ url, bundle: 60, span: 3000, far: true }))
    : [{ url: robinhoodChain.rpcUrls.default.http[0], bundle: 60, span: 3000, far: true }, { url: "https://robinhood.drpc.org", bundle: 3, span: 100, far: false }];
}

const WIDE = /10,?000|exceeds? (?:the )?limit|blocks are allowed|ranges over|response size|too (?:large|many (?:logs|results|events))|narrow the block range|query timeout/i;
const BROKE = /out of gas|gas required|revert|execution (?:aborted|failed)|invalid (?:opcode|jump)|stack (?:under|over)flow|stack limit|write protection|out of bounds/i;
const EARLY = /beyond (?:the )?(?:current )?head|(?:greater|higher) than (?:the )?(?:latest|head)/i;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
type Said = { result?: unknown; error?: { message?: unknown } };
const value = (x: Said): unknown => x.result ?? (BROKE.test(String(x.error?.message ?? "")) ? FAILED : null);
interface Rider { since: number; calls: Call[]; done(results: unknown[]): void; fail(e: unknown): void }

export class Line {
  private held = new Map<Address, { until: number; for: number }>();
  private riders: Rider[] = [];
  /** How many questions an address takes in one bundle just now: half after a refusal, slowly more again. */
  private room: Map<Address, number>;
  private turn: Promise<unknown> = Promise.resolve();
  private next = 0;
  private closed = false;
  private shut!: () => void;
  private readonly over = new Promise<void>((r) => { this.shut = r; });
  /** Since the last look: bundles sent, refused, and answered by another address than the first. */
  count = { sent: 0, refused: 0, second: 0 };
  private readonly widest: Map<Address, number>;
  constructor(readonly addresses: Address[] = addressesOf(), private readonly gapMs = 700, private readonly ask: typeof fetch = fetch) {
    this.widest = new Map(addresses.map((a) => [a, a.span]));
    this.room = new Map(addresses.map((a) => [a, a.bundle]));
  }

  /** The address to ask now: the first that is not left alone. */
  pick(far = false): Address {
    const now = Date.now(), all = far ? this.addresses.filter((a) => a.far) : this.addresses, free = all.find((a) => (this.held.get(a)?.until ?? 0) <= now);
    return free ?? [...all].sort((a, b) => this.held.get(a)!.until - this.held.get(b)!.until)[0]!;
  }

  /** Not asked for a while, longer each time in a row. */
  leave(at: Address): void {
    const before = this.held.get(at)?.for ?? 0, hold = Math.min(before ? before * 2 : 4_000, 60_000);
    this.held.set(at, { until: Date.now() + hold, for: hold });
    this.count.refused++;
  }

  private async send(at: Address, calls: readonly Call[]): Promise<Said[]> {
    const wait = Math.max(this.next, this.held.get(at)?.until ?? 0) - Date.now();
    if (wait > 0) await Promise.race([sleep(wait), this.over]);
    if (this.closed) throw new Refused("nothing is asked any more");
    this.count.sent++;
    let status = 0, body: unknown;
    try {
      const r = await this.ask(at.url, { method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(25_000),
        body: JSON.stringify(calls.map(([method, params], id) => ({ jsonrpc: "2.0", id, method, params }))) });
      status = r.status;
      body = await r.json();
    } catch { body = null; }
    this.next = Date.now() + this.gapMs;
    if (!Array.isArray(body) || status !== 200) {
      const said = JSON.stringify(body ?? "").slice(0, 500);
      if (status !== 429 && EARLY.test(said)) throw new PastHead("past the newest block");
      if (status !== 429 && WIDE.test(said)) throw new TooWide("too much in one question");
      this.leave(at);
      if (status === 429) this.room.set(at, Math.max(3, Math.floor(Math.min(this.room.get(at)!, calls.length) / 2)));
      throw new Refused(status === 429 ? "asked too often" : status ? `answered ${status}` : "no answer");
    }
    this.held.delete(at);
    this.room.set(at, Math.min(at.bundle, Math.ceil(this.room.get(at)! * 1.1)));
    if (at !== this.addresses[0]) this.count.second++;
    const by = new Map((body as { id: number; result?: unknown; error?: { message?: unknown } }[]).map((x) => [x.id, x]));
    return calls.map((_, i) => by.get(i) ?? { error: { message: "left out of the answer" } });
  }
  private narrow(at: Address): void { at.span = Math.max(1, Math.floor(at.span / 2)); }
  /** One after the other, whoever asks. */
  private queued<T>(run: () => Promise<T>): Promise<T> {
    const mine = this.turn.then(run);
    this.turn = mine.catch(() => {});
    return mine;
  }

  /** A small question that found no room for 15 seconds goes alone. */
  private async stragglers(at: Address): Promise<void> {
    const r = this.riders.find((x) => Date.now() - x.since > 15_000 && x.calls.length <= at.bundle);
    if (!r) return;
    this.riders.splice(this.riders.indexOf(r), 1);
    try { r.done((await this.send(at, r.calls)).map(value)); } catch (e) { r.fail(e); }
  }

  /** One bundle to this very address, with whoever rides along. An error of one question fails them all: half an answer would look like a quiet chain. */
  bundle(at: Address, calls: readonly Call[]): Promise<unknown[]> {
    return this.queued(async () => {
      await this.stragglers(at);
      const along: Rider[] = [];
      let room = this.room.get(at)! - calls.length;
      this.riders = this.riders.filter((r) => { if (r.calls.length > room) return true; along.push(r); room -= r.calls.length; return false; });
      let got: Awaited<ReturnType<Line["send"]>>;
      try { got = await this.send(at, [...calls, ...along.flatMap((r) => r.calls)]); }
      catch (e) { for (const r of along) r.fail(e); if (e instanceof TooWide && !(e instanceof PastHead)) this.narrow(at); throw e; }
      let i = calls.length;
      for (const r of along) r.done(got.slice(i, i += r.calls.length).map(value));
      const mine = got.slice(0, calls.length).map((x) => {
        if (x.error) {
          const said = String(x.error.message ?? "");
          if (EARLY.test(said)) throw new PastHead("past the newest block");
          if (!WIDE.test(said)) throw new Refused(said.slice(0, 200));
          this.narrow(at);
          throw new TooWide(`too many blocks in one question, ${at.span} next`);
        }
        return x.result ?? null;
      });
      at.span = Math.min(this.widest.get(at)!, Math.ceil(at.span * 1.05));
      return mine;
    });
  }
  /** Now, in as many bundles as it takes, from whichever address answers. An error of one question is a null, or FAILED. */
  async now(calls: readonly Call[]): Promise<unknown[]> {
    const out: unknown[] = [];
    for (let tries = 0; out.length < calls.length;) {
      const at = this.pick(), part = calls.slice(out.length, out.length + this.room.get(at)!);
      try { out.push(...(await this.queued(() => this.send(at, part))).map(value)); tries = 0; }
      catch (e) { if (++tries >= 6) throw e; }
    }
    return out;
  }
  /** Events far back, three questions at a time: more at once are refused. Null for what nobody says now; it is not waited for long. */
  async far(calls: readonly Call[]): Promise<unknown[]> {
    const out: unknown[] = [];
    for (let tries = 0; out.length < calls.length && tries < 3 && this.addresses.some((a) => a.far);) {
      try { out.push(...(await this.queued(() => this.send(this.pick(true), calls.slice(out.length, out.length + 3)))).map((x) => x.result ?? null)); tries = 0; } catch { tries++; }
    }
    return calls.map((_, i) => out[i] ?? null);
  }
  /** With the next bundle that has room. An error of one question is a null, or FAILED. */
  ride(calls: Call[]): Promise<unknown[]> {
    return new Promise((done, fail) => {
      if (this.closed) fail(new Refused("nothing is asked any more"));
      else if (this.riders.length > 20) fail(new Refused("too many questions are waiting"));
      else this.riders.push({ since: Date.now(), calls, done, fail });
    });
  }
  /** Nothing is asked any more, and who waits for a turn or to ride along hears so at once. */
  close(): void {
    this.closed = true;
    this.shut();
    for (const r of this.riders.splice(0)) r.fail(new Refused("nothing is asked any more"));
  }
}
