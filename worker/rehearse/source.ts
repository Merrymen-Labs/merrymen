/**
 * Between the copy and the real chain. The copy asks for one storage slot after another, and the public endpoint
 * refuses whoever asks often. So questions wait in one line, slots and balances of any number go as ONE read, and
 * answers are kept: what stood in a block never changes. Reading is all it lets through.
 */
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { encodeAbiParameters, keccak256 } from "viem";
import { SOURCE } from "./only-here";

type Ask = { method: string; params: unknown[] };
type Answer = { result?: unknown; error?: { code: number; message: string } };
type Waiting = { ask: Ask; key: string; done: (a: Answer) => void };
const READS = /^(eth_(chainId|blockNumber|getBalance|getCode|getStorageAt|getTransactionCount|getBlockBy(Number|Hash)|getTransactionByHash|getTransactionReceipt|getBlockReceipts|getLogs|call|gasPrice|maxPriorityFeePerGas|feeHistory)|net_version|web3_clientVersion)$/;
/** So long in one go it may say nothing, and then the rehearsal ends without a verdict. */
const PATIENCE_MS = 600_000;
const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const hex = (n: number | bigint) => { const h = n.toString(16); return h.length % 2 ? `0${h}` : h; };
/** The EVM's PUSH of a number. */
export const push = (n: number | bigint): string => (0x5f + hex(n).length / 2).toString(16) + hex(n);
const word = (v: unknown) => BigInt(String(v)).toString(16).padStart(64, "0");

export async function readBody(req: AsyncIterable<unknown>): Promise<string> {
  let body = "";
  for await (const part of req) body += part;
  return body;
}

export async function listen(server: Server): Promise<string> {
  await new Promise<void>((done, no) => server.once("error", no).listen(0, "127.0.0.1", done));
  return `http://127.0.0.1:${(server.address() as { port: number }).port}`;
}

/** Code that answers every slot it is asked for: for i in calldata: memory[i] = storage[calldata[i]]. */
const SLOTS = "0x5f5b3681101560145780355481526020016001565b365ff3";
const ASKER = "0x00000000000000000000000000000000000feed0";

/** One read for many slots and balances: for its length each contract carries SLOTS in place of its own code. */
function together(asks: readonly Ask[]): Ask {
  const slots = new Map<string, unknown[]>(), override: Record<string, { code: string }> = {}, tag = asks[0]!.params.at(-1);
  for (const { method, params } of asks) if (method === "eth_getStorageAt") slots.set(String(params[0]).toLowerCase(), [...(slots.get(String(params[0]).toLowerCase()) ?? []), params[1]]);
  let code = "", data = "", at = 0;
  for (const [address, list] of slots) {
    const n = list.length * 32;
    code += `${push(n)}${push(at)}${push(at)}37${push(n)}${push(at)}${push(n)}${push(at)}73${address.slice(2)}5afa50`;
    data += list.map(word).join(""); at += n; override[address] = { code: SLOTS };
  }
  for (const { method, params } of asks) if (method === "eth_getBalance") { code += `73${String(params[0]).slice(2)}31${push(at)}52`; at += 32; }
  return { method: "eth_call", params: [{ to: ASKER, data: `0x${data}`, gas: "0x2faf080" }, tag, { ...override, [ASKER]: { code: `0x${code}${push(at)}${push(0)}f3` } }] };
}
/** Its answer, given back to each who asked, in the order `together` took them. */
function apart(asks: readonly Ask[], result: string): Answer[] {
  const order: Ask[] = [], groups = new Map<string, Ask[]>();
  for (const a of asks) if (a.method === "eth_getStorageAt") groups.set(String(a.params[0]).toLowerCase(), [...(groups.get(String(a.params[0]).toLowerCase()) ?? []), a]);
  order.push(...[...groups.values()].flat(), ...asks.filter((a) => a.method === "eth_getBalance"));
  const by = new Map(order.map((a, i) => { const w = result.slice(2 + i * 64, 66 + i * 64); return [a, a.method === "eth_getBalance" ? `0x${BigInt(`0x${w}`).toString(16)}` : `0x${w}`]; }));
  return asks.map((a) => ({ result: by.get(a) }));
}
/** A Uniswap v3 pool's list of price steps in use, tickBitmap at slot 6: a quote in a thin pool walks through all of it. */
const steps = new Map<bigint, number>();
const step = (n: number) => BigInt(keccak256(encodeAbiParameters([{ type: "int16" }, { type: "uint256" }], [n, 6n])));
/** The slots that whoever reads this one reads next. They come along on the same trip. */
function alongside(slot: bigint): bigint[] {
  if (steps.size === 0) for (let n = -3_466; n <= 3_466; n++) steps.set(step(n), n);
  const at = steps.get(slot);
  if (at !== undefined) return Array.from({ length: 600 }, (_, i) => at - 300 + i).filter((n) => Math.abs(n) <= 3_466).map(step);
  // From slot 8 on a pool keeps its past prices, and an average is found by halving that list again and again.
  if (slot >= 8n && slot < 65_544n) return Array.from({ length: 1_200 }, (_, i) => slot - (slot - 8n < 600n ? slot - 8n : 600n) + BigInt(i));
  // What a contract keeps under a hash can be long: a new permission is written there word by word.
  return Array.from({ length: slot > 1n << 64n ? 40 : 7 }, (_, i) => slot + BigInt(i + 1));
}
const keyOf = (method: string, params: unknown[]) => `${method}${JSON.stringify(params).toLowerCase()}`;
const small = (a: Ask) => a.method === "eth_getStorageAt" || a.method === "eth_getBalance";

export class Source {
  readonly count = { asked: 0, fresh: 0, trips: 0, refused: 0, later: 0 };
  /** An account made a moment ago. The real chain has seen nothing of it, so it is not asked for that again and again. */
  newcomer: string | null = null;
  /** Called before anybody hears that the source has given no answer for ten minutes: the copy falls over that. */
  onSilent: () => void = () => {};
  /** Blocks whose state the public endpoint has forgotten. */
  private readonly forgotten = new Set<unknown>();
  private silence = { over: 0, since: 0 };
  private kept = new Map<string, Answer>();
  private written = new Set<string>();
  private line: Waiting[] = [];
  private waiting = new Map<string, Promise<Answer>>();
  private busy = false;

  // `get` is taken when it is made, before fence.mjs sends that address to the copy.
  constructor(private readonly file: string, private readonly get = globalThis.fetch, private readonly patience = PATIENCE_MS) {
    if (existsSync(file)) for (const row of readFileSync(file, "utf8").split("\n")) {
      try { const [key, answer] = JSON.parse(row) as [string, Answer]; this.kept.set(key, answer); this.written.add(key); } catch { /* a row cut short */ }
    }
  }

  ask(method: string, params: unknown[] = [], alone = false): Promise<Answer> {
    this.count.asked++;
    if (!READS.test(method)) return Promise.resolve({ error: { code: -32601, message: `${method} does not leave this computer` } });
    if (method === "eth_getLogs" && this.newcomer && JSON.stringify(params).toLowerCase().includes(this.newcomer.slice(2).toLowerCase())) return Promise.resolve({ result: [] });
    const known = this.kept.has(keyOf(method, params)), one = this.queue(method, params);
    void one.then((a) => this.write(method, params, a));
    if (method === "eth_getStorageAt" && !known && !alone) for (const slot of alongside(BigInt(String(params[1])))) void this.queue(method, [params[0], `0x${slot.toString(16)}`, params[2]]);
    void this.work();
    return one;
  }

  async read<T>(method: string, params: unknown[] = []): Promise<T> {
    const a = await this.ask(method, params);
    if (a.error) throw new Error(`${method}: ${a.error.message}`);
    return a.result as T;
  }

  /** Reads at once what earlier rehearsals read bit by bit, at today's block. */
  async warm(block: number): Promise<number> {
    const now = `0x${block.toString(16)}`, asks = new Map<string, Ask>();
    for (const [key, answer] of [...this.kept]) {
      const [, method, params] = /^(eth_get(?:StorageAt|Code|Balance|TransactionCount))(\[.*\])$/.exec(key) ?? [];
      if (!method) continue;
      const p = [...(JSON.parse(params!) as unknown[]).slice(0, -1), now], today = `${method}${JSON.stringify(p)}`;
      // Code that stands stays as it is, and a contract's count matters to the one it creates only.
      if (/Code|Count/.test(method) && answer.result !== "0x" && answer.result !== "0x0") this.kept.set(today, answer);
      else asks.set(today, { method, params: p });
    }
    const all = [...asks.values()].map((a) => this.queue(a.method, a.params));
    void this.work();
    await Promise.all(all);
    // What stood at older blocks has done its work.
    for (const key of [...this.kept.keys()]) if (!key.includes(`"${now}"`)) this.kept.delete(key);
    writeFileSync(this.file, [...this.kept].map((row) => `${JSON.stringify(row)}\n`).join(""));
    this.written = new Set(this.kept.keys());
    return all.length;
  }

  /** On disk goes what was asked for, once; not what came along with it. */
  private write(method: string, params: unknown[], answer: Answer): void {
    const key = keyOf(method, params);
    if (!this.kept.has(key) || this.written.has(key)) return;
    this.written.add(key);
    appendFileSync(this.file, `${JSON.stringify([key, answer])}\n`);
  }

  private queue(method: string, params: unknown[]): Promise<Answer> {
    const key = keyOf(method, params), kept = this.kept.get(key);
    if (kept) return Promise.resolve(kept);
    let one = this.waiting.get(key);
    if (!one) {
      one = new Promise<Answer>((done) => this.line.push({ ask: { method, params }, key, done })).finally(() => this.waiting.delete(key));
      this.waiting.set(key, one);
    }
    return one;
  }

  /** For how long it did not answer, all together. What waits for the copy does not count this time. */
  quiet(): number { return this.silence.over + (this.silence.since && Date.now() - this.silence.since); }

  private async send(asks: Ask[]): Promise<Answer[]> {
    for (let wait = 700; ;) {
      this.count.trips++;
      try {
        const res = await this.get(SOURCE, {
          method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(15_000), redirect: "error",
          body: JSON.stringify(asks.map((a, id) => ({ jsonrpc: "2.0", id, ...a }))),
        });
        const body = res.ok ? ((await res.json()) as (Answer & { id: number })[]) : null;
        if (Array.isArray(body) && body.length === asks.length && !body.some((b) => b.error?.code === 429)) {
          this.silence = { over: this.quiet(), since: 0 };
          return body.sort((a, b) => a.id - b.id);
        }
        await res.body?.cancel().catch(() => {});
      } catch { /* a slow line is asked again */ }
      this.count.refused++;
      this.silence.since ||= Date.now();
      if (Date.now() - this.silence.since > this.patience) {
        this.onSilent();
        return asks.map(() => ({ error: { code: -32000, message: "the source does not answer" } }));
      }
      await pause(wait);
      wait = Math.min(wait * 1.6, 15_000);
    }
  }

  /** One trip. The public endpoint forgets a block's state after about a quarter of an hour. Then today's stands in, and is counted. */
  private async trip(asks: Ask[]): Promise<Answer[]> {
    const late = asks.map((a) => (this.forgotten.has(a.params.at(-1)) ? { method: a.method, params: [...a.params.slice(0, -1), "latest"] } : a));
    if (late.some((a, i) => a !== asks[i])) {
      this.count.later += late.filter((a, i) => a !== asks[i]).length;
      return this.trip(late);
    }
    const many = asks.filter(small), rest = asks.filter((a) => !small(a));
    const heard = await this.send([...(many.length ? [together(many)] : []), ...rest]);
    const first = many.length ? heard.shift()! : null, answers = new Map<Ask, Answer>();
    rest.forEach((a, i) => answers.set(a, heard[i]!));
    const told = first && !first.error ? apart(many, String(first.result)) : null;
    many.forEach((a, i) => answers.set(a, told ? told[i]! : first!));
    const gone = asks.filter((a) => a.params.at(-1) !== "latest" && /historical state|missing trie node/.test(answers.get(a)!.error?.message ?? ""));
    if (gone.length) {
      for (const a of gone) this.forgotten.add(a.params.at(-1));
      const later = await this.trip(gone);
      gone.forEach((a, i) => answers.set(a, later[i]!));
    }
    return asks.map((a) => answers.get(a)!);
  }

  private async work(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    while (this.line.length > 0) {
      // All that can go as one read, at one block, and a few of the others.
      const tag = this.line.find((w) => small(w.ask))?.ask.params.at(-1);
      let slots = 0, others = 0;
      const now = this.line.filter(({ ask }) => (small(ask) ? ask.params.at(-1) === tag && slots++ < 1_500 : others++ < 5));
      this.line = this.line.filter((w) => !now.includes(w));
      const answers = await this.trip(now.map((n) => n.ask));
      this.count.fresh += now.length;
      now.forEach(({ key, done, ask }, i) => {
        const { result, error } = answers[i]!, answer: Answer = error ? { error } : { result: result ?? null };
        if (!error && !/latest|pending|safe|finalized/.test(key) && !/blockNumber|gasPrice|maxPriority|feeHistory/.test(ask.method)) this.kept.set(key, answer);
        done(answer);
      });
      await pause(60);
    }
    this.busy = false;
  }
}

/** For the copy: the same answers over HTTP. Its newest block is the one it was taken at, whatever the real chain does. */
export async function serveSource(source: Source, block: number): Promise<{ url: string; server: Server }> {
  const one = async (q: { id?: unknown; method?: unknown; params?: unknown }) => {
    const method = String(q.method), params = Array.isArray(q.params) ? q.params : [];
    const answer = method === "eth_blockNumber" ? { result: `0x${block.toString(16)}` } : await source.ask(method, params);
    return { jsonrpc: "2.0", id: q.id ?? null, ...answer };
  };
  const server = createServer(async (req, res) => {
    try {
      const body = JSON.parse(await readBody(req)) as object | object[];
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify(Array.isArray(body) ? await Promise.all(body.map(one)) : await one(body)));
    } catch { res.statusCode = 400; res.end(); }
  });
  return { url: await listen(server), server };
}
