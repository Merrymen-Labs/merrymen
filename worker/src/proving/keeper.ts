/**
 * WHO KEEPS THE PROVING GROUND: the orchestrator's side of it. OFF unless MERRYMEN_PROVING=1.
 *
 * NOTHING IN HERE CAN HOLD AN AGENT UP. The ground runs in a process of its own, at a low priority and with a small
 * memory; the orchestrator starts it and never waits for it. What it sends is checked and written, one thing after the
 * other, once every few minutes. A fault in it ends it alone: it is started again after five minutes, then ten, and at
 * the longest after an hour.
 *
 * IT IS HANDED NOTHING BUT WHERE TO READ THE CHAIN (`bareEnv`): not the database's address, no key of any service, no
 * agent's settings. It asks for its rows over the channel, and gets only the proving ground's own (store.ts).
 */
import { spawn as spawnProcess, type ChildProcess } from "node:child_process";
import os from "node:os";
import { fileURLToPath } from "node:url";
import type { Db } from "../db";
import { makeProvingTables, PAGE, readPage, saveBatch, type Asked, type Batch } from "./store";

const CHILD = fileURLToPath(new URL("./child.ts", import.meta.url));
const FIRST_WAIT_MS = 5 * 60_000, LONGEST_WAIT_MS = 60 * 60_000;

type Env = Readonly<Record<string, string | undefined>>;
export const provingOn = (env: Env): boolean => env.MERRYMEN_PROVING?.trim() === "1";

/** All it is told. */
export function bareEnv(env: Env): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of ["PATH", "HOME", "TMPDIR", "TZ", "NODE_ENV", "MERRYMEN_PROVING_RPC"]) { const v = env[name]; if (v) out[name] = v; }
  return out;
}

export interface KeeperDeps {
  env: Env;
  db: () => Promise<Db>;
  log: (line: string) => void;
  cwd: string;
  /** How a child's output reaches the log (orchestrator.ts relayChildOutput). */
  relay: (stream: NodeJS.ReadableStream | null, sink: NodeJS.WriteStream, tag: string) => void;
  spawn?: (command: string, args: string[], o: object) => ChildProcess;
}

/** Start it, once. The answer stops it; null when it is off. Never throws. */
export function startProving(d: KeeperDeps): (() => void) | null {
  if (!provingOn(d.env)) return null;
  let wait = FIRST_WAIT_MS, stopped = false, timer: NodeJS.Timeout | null = null, proc: ChildProcess | null = null;
  const later = (why: string): void => {
    if (stopped || timer) return;
    d.log(`proving ground: ${why}; started again in ${Math.round(wait / 60_000)} min`);
    timer = setTimeout(() => { timer = null; run(); }, wait);
    timer.unref();
    wait = Math.min(LONGEST_WAIT_MS, wait * 2);
  };
  const run = (): void => {
    const began = Date.now();
    let mine: ChildProcess;
    try {
      mine = (d.spawn ?? spawnProcess)(process.execPath, ["--max-old-space-size=256", "--import", "tsx", CHILD], { cwd: d.cwd, env: bareEnv(d.env), stdio: ["ignore", "pipe", "pipe", "ipc"] });
    } catch (e) { return later(`it could not be started (${(e as NodeJS.ErrnoException).code ?? "unknown"})`); }
    proc = mine;
    try { if (mine.pid) os.setPriority(mine.pid, 10); } catch { /* A process at the usual priority is no fault. */ }
    d.relay(mine.stdout, process.stdout, "[proving]");
    d.relay(mine.stderr, process.stderr, "[proving]");
    let turn: Promise<void> = Promise.resolve();
    mine.on("message", (m: unknown) => { turn = turn.then(() => answer(d.db, mine, m)); });
    const gone = (why: string) => { if (proc !== mine) return; proc = null; if (Date.now() - began > LONGEST_WAIT_MS) wait = FIRST_WAIT_MS; later(why); };
    mine.on("error", () => gone("it could not be started"));
    mine.on("exit", (code) => gone(`it ended (${code ?? "stopped"})`));
  };
  run();
  return () => { stopped = true; if (timer) clearTimeout(timer); proc?.kill(); };
}

/** One message of the child: a page of rows, or something to write down. Whatever goes wrong is its answer, and it ends itself. */
export async function answer(open: () => Promise<Db>, child: Pick<ChildProcess, "send" | "connected">, m: unknown): Promise<void> {
  const { id, asked, after, save } = (m ?? {}) as { id?: number; asked?: Asked; after?: (string | number)[]; save?: Batch };
  if (typeof id !== "number") return;
  let said: { id: number; rows?: unknown[]; error?: string };
  try {
    const db = await open();
    await makeProvingTables(db);
    if (save) { await saveBatch(db, save); said = { id }; }
    else if (asked && asked in PAGE && Array.isArray(after)) said = { id, rows: await readPage(db, asked, after) };
    else said = { id, error: "not a question of the proving ground" };
  } catch (e) { said = { id, error: (e instanceof Error ? e.message : String(e)).slice(0, 200) }; }
  try { if (child.connected) child.send!(said, () => { /* It is gone: its exit is already known. */ }); } catch { /* The same. */ }
}
