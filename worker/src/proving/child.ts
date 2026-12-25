/**
 * THE PROVING GROUND'S PROCESS. The orchestrator starts it (keeper.ts) and is the only one it talks to.
 *
 * It is handed no wallet, no key, no database address and no agent: its whole environment is where to read the chain.
 * What it has to remember goes over the channel to its parent, which checks it and writes it down. When the parent goes,
 * it goes. When anything is not as it should be, it ends, and is started again later from what was saved.
 */
import { Ground } from "./ground";
import { loadTrees } from "./learner";
import { Line, PROVING_RPC, Unanswered } from "./look";
import { RULES, wayId } from "./rules";
import { lookOf, PAGE, type Asked, type Batch, type KeptLook, type Way } from "./store";
import type { Trade } from "./book";
import type { Coin } from "./market";

const say = (line: string): void => console.log(line);
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, Math.max(0, ms)));

type Said = { id: number; rows?: unknown[]; error?: string };
const waiting = new Map<number, (said: Said) => void>();
let last = 0;
/** One question to the parent, and its answer. */
function parent(message: { asked: Asked; after: (string | number)[] } | { save: Batch }): Promise<unknown[]> {
  return new Promise((done, failed) => {
    const id = ++last;
    waiting.set(id, (said) => (said.error === undefined ? done(said.rows ?? []) : failed(new Error(said.error))));
    process.send!({ id, ...message }, (e: Error | null) => { if (e) failed(e); });
  });
}
async function all<T>(asked: Asked, before: (string | number)[], next: (row: T) => string | number): Promise<T[]> {
  const out: T[] = [];
  for (let after = [...before]; ; ) {
    const rows = (await parent({ asked, after })) as T[];
    out.push(...rows);
    if (rows.length < PAGE[asked]) return out;
    after = [...before.slice(0, -1), next(rows.at(-1)!)];
  }
}

/** The chain does not always answer. Then the same step is asked for again, later and later, up to every ten minutes. */
async function patiently(step: () => Promise<void>): Promise<void> {
  for (let wait = 30_000; ; wait = Math.min(600_000, wait * 2)) {
    try { return await step(); } catch (e) {
      if (!(e instanceof Unanswered)) throw e;
      say(`the chain did not answer (${e.message}); asked again in ${wait / 1000} s`);
      await sleep(wait);
    }
  }
}

async function main(): Promise<void> {
  const [coins, ways, looks] = [await all<Coin>("coins", [0], (c) => c.id), await all<Way>("ways", [""], (w) => w.way), await all<KeptLook>("looks", [0], (l) => l.n)], trades: Trade[] = [];
  for (const rule of RULES) trades.push(...(await all<Trade>("trades", [wayId(rule), -1], (t) => t.no)));
  const line = new Line(process.env.MERRYMEN_PROVING_RPC || PROVING_RPC, { fetch, now: Date.now, sleep });
  const ground = new Ground({ coins, ways, trades, looks: looks.map((l) => ({ ...lookOf(l), judged: l.judged })) }, { line, now: Date.now, sleep, say, trees: loadTrees(), save: async (save) => { await parent({ save }); } });
  await patiently(() => ground.prepare());
  for (;;) await patiently(() => ground.pass());
}

if (process.send) {
  process.on("message", (said: Said) => { const done = waiting.get(said.id); waiting.delete(said.id); done?.(said); });
  process.on("disconnect", () => process.exit(0));
  main().catch((e) => { console.error(`it ends here: ${e instanceof Error ? e.message : String(e)}`); process.exit(1); });
}
