/**
 * THE COIN FINDER: one small process that reads the chains once for everybody
 * and writes what it finds into the shared Postgres. No wallet, no key of an
 * owner, and it opens no book. Off unless MERRYMEN_FINDER=1.
 *
 * ONE COPY AT WORK. A copy works while it holds the lock below, and it writes on
 * the very connection that holds it: when that connection dies, the lock is free
 * for the next copy and this one can write nothing more. It then begins again
 * from the mark in the table, as after any crash.
 */
import { pathToFileURL } from "node:url";
import { LockBusyError, makePgDb, setPgWaits, withAdvisoryLock, type Db } from "../db";
import { EX_CONFIG, hostedFinderRefusals } from "../deploy-guard-checks";
import { errorText } from "../redact-urls";
import { guardStdio } from "../redact-stdio";
import { safety, second, solana, type FinderCtx, type FinderPart } from "./parts";
import { RobinhoodReader } from "./robinhood";
import { Line } from "./rpc";
import { COIN_SCHEMA, saveBeat } from "./store";

const LOCK = [0x4d4d, 0xc014] as const;
const say = (text: string) => console.log(`[finder] ${text}`);

/** Works until `stop`, or until its connection is gone, which is thrown. */
export async function runFinder(db: Db, parts: readonly FinderPart[], line: Line, stop: AbortSignal, waits = { busyMs: 5_000, sayMs: 60_000 }): Promise<void> {
  let waited = false;
  while (!stop.aborted) {
    try {
      await withAdvisoryLock(db, LOCK[0], LOCK[1], (own) => work(db, own, parts, line, stop, waits.sayMs), 1);
      return;
    } catch (e) {
      if (!(e instanceof LockBusyError)) throw e;
      if (!waited) say("another copy is at work; waiting for its place");
      waited = true;
      await pause(waits.busyMs, stop);
    }
  }
}

async function work(db: Db, own: Db, parts: readonly FinderPart[], line: Line, stop: AbortSignal, sayMs: number): Promise<void> {
  await own.exec(COIN_SCHEMA);
  let turn: Promise<unknown> = Promise.resolve(), lost: Error | null = null;
  const over = new AbortController(), end = AbortSignal.any([stop, over.signal]);
  const queued = <T>(run: () => Promise<T>): Promise<T> => { const mine = turn.then(run); turn = mine.catch(() => {}); return mine; };
  const write: FinderCtx["write"] = (fn) => queued(async () => {
    if (lost) throw lost;
    try { return await own.tx(fn); }
    catch (e) {
      // Was it this write, or the connection with the lock on it?
      try { await own.prepare("SELECT 1").get(); } catch { lost = e as Error; over.abort(); }
      throw e;
    }
  });
  // Without this a question that rides along would wait for a bundle nobody sends, and the finder would stand still for good.
  end.addEventListener("abort", () => line.close());
  const ctx: FinderCtx = { db, write, line, say }, notes = new Map<string, string>();
  say(`at work: ${parts.map((p) => p.name).join(", ")}`);
  const loop = async (part: FinderPart) => {
    let faults = 0, beat = 0;
    while (!end.aborted) {
      const from = Date.now();
      let wait = part.everyMs, note: string | null = null, fault: string | null = null;
      try {
        const did = await part.pass(ctx);
        faults = 0;
        note = did?.note ?? "";
        notes.set(part.name, note);
        if (did?.again) wait = 0;
      } catch (e) {
        if (end.aborted) break;
        fault = errorText(e).slice(0, 300);
        faults++;
        wait = Math.min(part.everyMs * 2 ** Math.min(faults - 1, 6), 60_000);
        notes.set(part.name, `fault ${faults} in a row: ${fault}`);
      }
      // Its sign of life for others: every ten seconds, and each first fault at once.
      if (Date.now() - beat > 10_000 || faults === 1) { beat = Date.now(); await write((tx) => saveBeat(tx, part.name, Math.floor(Date.now() / 1000), note, fault)).catch(() => {}); }
      await pause(Math.max(0, wait - (Date.now() - from)), end);
    }
  };
  const health = setInterval(() => { for (const p of parts) say(`${p.name}: ${notes.get(p.name) || "nothing yet"}`); }, sayMs);
  try { await Promise.all(parts.map(loop)); } finally { clearInterval(health); await turn; }
  if (lost) throw lost;
}

function pause(ms: number, stop: AbortSignal): Promise<void> {
  return new Promise((done) => {
    if (stop.aborted) return done();
    const go = () => { clearTimeout(timer); stop.removeEventListener("abort", go); done(); }, timer = setTimeout(go, ms);
    stop.addEventListener("abort", go);
  });
}

async function main(): Promise<void> {
  guardStdio();
  const refusals = hostedFinderRefusals(process.env);
  if (process.env.MERRYMEN_FINDER?.trim() !== "1") refusals.push("MERRYMEN_FINDER is not 1: the coin finder is off");
  if (!process.env.DATABASE_URL?.trim() && !refusals.some((r) => r.startsWith("DATABASE_URL"))) refusals.push("DATABASE_URL is not set: the finder writes to the shared Postgres only");
  if (refusals.length) { for (const r of refusals) console.error(`[finder] refused: ${r}`); process.exitCode = EX_CONFIG; return; }
  const stop = new AbortController();
  for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => {
    if (stop.signal.aborted) process.exit(1);
    say(`stopping on ${signal}`);
    stop.abort();
    // A round ends in seconds. What it had not saved is read again by the next copy.
    setTimeout(() => process.exit(0), 20_000).unref();
  });
  setPgWaits({ statementMs: 60_000 });
  while (!stop.signal.aborted) {
    try {
      const db = await makePgDb(process.env.DATABASE_URL!);
      await runFinder(db, [new RobinhoodReader(), solana, second, safety].filter((p) => p !== null), new Line(), stop.signal);
    } catch (e) {
      say(`beginning again: ${errorText(e).slice(0, 300)}`);
      await pause(5_000, stop.signal);
    }
  }
  say("stopped");
  process.exit(0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) void main();
