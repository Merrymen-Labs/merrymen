/** THE RECORDS' PROCESS. It talks to its parent (keeper.ts) and to the public pages it reads prices from. A line that could not be written ends it: it begins again from the lines that are kept. */
import { summary } from "./answer";
import type { Message } from "./keeper";
import { Ledger, type Row } from "./lines";
import { pack, unpack, type Memory } from "./memory";
import { KEYS } from "./rules";
import { run, type Store } from "./run";
import { Venue, type World } from "./venue";

const world: World = { fetch, now: Date.now, sleep: (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms))), say: (line) => console.log(line) };
const end = (e: unknown): never => { console.error(`it ends here: ${e instanceof Error ? e.message : String(e)}`); process.exit(1); };

type Said = { id: number; x?: unknown; error?: string };
const waiting = new Map<number, (said: Said) => void>();
let last = 0;
/** One question to the parent, and its answer. */
function parent(message: Message): Promise<unknown> {
  return new Promise((done, failed) => {
    const id = ++last;
    waiting.set(id, (said) => (said.error === undefined ? done(said.x) : failed(new Error(said.error))));
    process.send!({ id, ...message }, (e: Error | null) => { if (e) failed(e); });
  });
}

/** Lines go out in their order, each one until it is kept: the same line twice is one line. */
let turn: Promise<unknown> = Promise.resolve();
const kept = (message: Message): Promise<unknown> => (turn = turn.then(async () => {
  for (let k = 1; ; k++) try { return await parent(message); } catch (e) { if (k === 5) end(e); await world.sleep(2_000 * k); }
}));

/** The 600 are packed; everything else is small. */
const packed = (key: string) => key.startsWith("patient");
const store: Store = {
  async load<T>(key: string) { const body = (await parent({ load: key })) as string | null; return body === null ? null : packed(key) ? (unpack(Buffer.from(body, "base64")) as T) : (JSON.parse(body) as T); },
  async save(key, value) { await kept({ save: { key, body: packed(key) ? pack(value as Memory).toString("base64") : JSON.stringify(value) } }); },
};

async function main(): Promise<void> {
  const ledgers: Ledger[] = [];
  for (const key of KEYS) {
    const l = new Ledger(key, world.now, (row, s) => { void kept({ line: { row, now: summary(s) } }); });
    let broken = false;
    for (let rows: Row[]; !broken && (rows = (await parent({ lines: { key, after: l.n } })) as Row[]).length; ) {
      try { l.read(rows); } catch (e) { broken = true; world.say(`${key}-${l.number} IS NOT KEPT ANY MORE: ${(e as Error).message}`); }
    }
    if (!broken) ledgers.push(l);
  }
  await run({ venue: new Venue(world), store, ledgers, alive: () => { void kept({ save: { key: "alive", body: "1" } }); } });
}

if (process.send) {
  process.on("message", (said: Said) => { const done = waiting.get(said.id); waiting.delete(said.id); done?.(said); });
  process.on("disconnect", () => process.exit(0));
  main().catch(end);
}
