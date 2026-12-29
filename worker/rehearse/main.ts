/**
 * The way of a buy, on a copy of Robinhood Chain: the real worker, the real permission, the real vault, and nothing
 * real at stake. Each run ends in "held" or "broke, because"; "not shown" is neither, and "Stopped" means that the
 * rehearsal itself could not go on and says nothing about the product. Run: node_modules/.bin/tsx worker/rehearse/main.ts [first kill bundler five fall rise out]
 * It needs the internet to read the chain, and contracts/ installed with npm ci --ignore-scripts.
 */
import { spawn, type ChildProcess } from "node:child_process";
import { createWriteStream, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Server } from "node:http";
import { BaseError, erc20Abi, formatUnits, type Address, type Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { CASH, TRENCHER_VAULT_ABI, type StoredGrant } from "../../packages/core/src/index";
import { robinhoodChain } from "../../packages/core/src/chain";
import { Bundler } from "./bundler";
import { askedAhead, fitToBuy, livingCoins, type Coin } from "./coins";
import { copyClient, fund, keepTime, largeBuyer, largeHolder, memoryOf, priceUsd, push, readAhead, startCopy, type Copy } from "./copy";
import { openDoor } from "./door";
import { onlyHere, SOURCE } from "./only-here";
import { FACTORY, FACTORY_CODE, moveIn, signUp } from "./owner";
import { nameOf, serveList, serveModel, type Wish } from "./pretend";
import { serveSource, Source } from "./source";

const RUNS = ["first", "kill", "bundler", "five", "fall", "rise", "out"] as const;
const HERE = import.meta.dirname, ROOT = path.resolve(HERE, "../..");
/** The copy lives in one process beside whatever else this computer does. */
const MEMORY_MB = 2_300;
const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const say = (line: string) => console.log(line);
type Row = { id: number; status: string; user_op_hash: Hex | null; user_op_nonce: string | null; fill_side: string | null; fill_symbol: string | null; fill_qty_raw: string | null; fill_cash_usdg: number | null; buy_token: string | null; sell_token: string | null; realized_pnl_usdg: number | null; reject_rule: string | null; budget_settled_at: number | null };

const atEnd: (() => void)[] = [];
const cleanUp = () => { for (const f of atEnd.splice(0).reverse()) try { f(); } catch { /* the rest is cleaned all the same */ } };

/** The rehearsal cannot go on. That is no verdict on the product. */
const stop = (why: string): never => { say(`Stopped: ${why}`); cleanUp(); process.exit(2); };

/** The real worker in a process of its own. What it is told is what a hosted child is told, with addresses on this computer. */
class Worker {
  child: ChildProcess | null = null;
  constructor(private readonly home: string, readonly env: Record<string, string>) {}
  start(): void {
    const empty = path.join(this.home, "..", "cwd"), log = createWriteStream(path.join(this.home, "..", "worker.log"), { flags: "a" });
    mkdirSync(empty, { recursive: true });
    this.child = spawn(process.execPath, ["--import", path.join(HERE, "fence.mjs"), "--import", import.meta.resolve("tsx"), path.join(ROOT, "worker/src/index.ts")], { cwd: empty, stdio: ["ignore", "pipe", "pipe"], env: this.env });
    this.child.stdout!.pipe(log); this.child.stderr!.pipe(log);
  }
  async kill(): Promise<void> {
    const c = this.child;
    this.child = null;
    if (!c || c.exitCode !== null || c.signalCode !== null) return;
    await new Promise<void>((r) => { c.once("exit", () => r()); c.kill("SIGKILL"); });
  }
}

async function main(): Promise<void> {
  const chosen = process.argv.slice(2), runs = chosen.length ? RUNS.filter((r) => chosen.includes(r)) : RUNS;
  if (chosen.some((c) => !(RUNS as readonly string[]).includes(c))) throw new Error(`Runs are: ${RUNS.join(" ")}`);
  // An address left over from real work must not be mistaken for one of a rehearsal.
  onlyHere(Object.fromEntries(Object.entries(process.env).filter(([k, v]) => v && /^(MERRYMEN|NEXT_PUBLIC)_.*(RPC|URL|BUNDLER)/.test(k))));
  // REHEARSE_FOLDER keeps what was read of the chain and the worker's log for another look; else all of it goes.
  const kept = process.env.REHEARSE_FOLDER, base = kept ?? mkdtempSync(path.join(tmpdir(), "merrymen-rehearsal-"));
  mkdirSync(base, { recursive: true });
  const folder = mkdtempSync(path.join(base, "run-"));
  atEnd.push(() => { if (!kept) rmSync(base, { recursive: true, force: true }); });

  const source = new Source(path.join(base, "chain.jsonl"));
  source.onSilent = () => stop("the real chain did not answer for ten minutes.");
  const block = Number(BigInt(await source.read<string>("eth_blockNumber"))) - 5;
  const [ethUsdCoins, header] = [await livingCoins(source, block), await source.read<{ baseFeePerGas: Hex }>("eth_getBlockByNumber", [`0x${block.toString(16)}`, false])];
  const { coins: all, ethUsd } = ethUsdCoins, thrifty = fitToBuy(all), asked = await Promise.all(
    [...thrifty.slice(0, 10), ...all.filter((c) => c.depthUsd > 60_000 && c.fdvUsd > 60_000 && !thrifty.some((t) => t.token === c.token)).sort((a, b) => a.fee - b.fee || b.depthUsd - a.depthUsd)]
      .filter((c, i, l) => l.findIndex((x) => x.token === c.token) === i).slice(0, 14).map(async (c) => ({ c, ...(await askedAhead(source, block, c)) })));
  for (const { c, noPrice, saved } of asked) if (noPrice ?? saved) say(`The worker would not buy ${c.symbol} now: ${noPrice ?? saved}.`);
  /** Those its savings let through: the first buys are made of them, as an owner's agent would make them. */
  const wanted = asked.filter((a) => !a.noPrice && !a.saved).map((a) => a.c), coins = [...wanted, ...asked.filter((a) => !a.noPrice && a.saved).map((a) => a.c)].slice(0, 5);
  if (wanted.length < 2) stop(`the worker with its savings would buy ${wanted.length} coins right now, and a rehearsal needs two.`);
  if (coins.length < 5) stop(`only ${coins.length} coins are traded well enough right now.`);
  say(`Copied at block ${block}. Coins: ${coins.map((c) => `${c.symbol} (${c.fee / 10_000} %, $${Math.round(c.depthUsd).toLocaleString("en-US")} deep)`).join(", ")}`);

  await source.warm(block);
  const served = await serveSource(source, block);
  const servers: Server[] = [served.server];
  atEnd.push(() => servers.forEach((s) => { s.closeAllConnections(); s.close(); }));
  const payer = generatePrivateKey(), { url: chainUrl, child: chain } = await startCopy({ source: served.url, block, payer, folder, atEnd: (f) => atEnd.push(f) });
  let most = 0;
  const watch = setInterval(() => {
    most = Math.max(most, memoryOf(chain.pid!) ?? 0);
    if (most > MEMORY_MB) stop(`the copy of the chain holds more than ${MEMORY_MB} MB of memory.`);
  }, 8_000);
  atEnd.push(() => clearInterval(watch));
  const copy: Copy = copyClient(chainUrl), fee = BigInt(header.baseFeePerGas);
  await copy.mine({ blocks: 1 });
  const began = Date.now();
  const door = await openDoor(chainUrl);
  servers.push(door.server);
  await readAhead(copyClient(door.url), source, block, coins);
  say(`Prices read ahead in ${Math.round((Date.now() - began) / 1_000)} s.`);
  atEnd.push(keepTime(copy, fee));

  const bundler = new Bundler(chainUrl, payer);
  await bundler.start();
  atEnd.push(() => bundler.stop());
  const list = await serveList(coins, (c) => priceUsd(copy, c, ethUsd)), wishes = new Map<string, Wish>(), model = await serveModel(wishes);
  servers.push(list.server, model.server);

  // From here on this process reaches the copy where it asks for the chain, and only the source outside it.
  onlyHere({ "the copy": chainUrl, "the way to the copy": door.url, "the bundler": bundler.url, "the list of coins": list.url, "the model": model.url, "the way to the source": served.url });
  const routes = { [SOURCE]: door.url, "https://api.geckoterminal.com": list.url };
  process.env.REHEARSE_SOURCE_HOST = new URL(SOURCE).hostname;
  (await import("./fence.mjs")).reroute(routes);

  const key = generatePrivateKey(), grant: StoredGrant = await signUp(key), account = grant.smartAccount;
  source.newcomer = account;
  await fund(copy, account, 100_000_000n, 4_000_000_000_000_000n);
  const home = path.join(folder, "home");
  moveIn(home, grant);
  // The first operation writes the whole permission to the chain, and all of those places are new. Put together once by
  // the product's own code and not sent, it finds them read; else the worker gives up on the bundler and waits five minutes.
  process.env.MERRYMEN_HOME = home;
  const { createAgentExecutor } = await import("../src/executor"), trial = await createAgentExecutor({ chain: robinhoodChain, serializedGrant: grant.serialized, bundlerUrl: bundler.url, rpcUrl: door.url });
  for (let read = false, n = 0; !read && n < 8; n++) await trial.installKey({ onSubmitted: async () => { read = true; throw new Error("Read ahead, not sent."); } }).catch(() => {});
  if (bundler.taken.length) throw new Error("What was only to be read ahead was sent.");
  say(`A new owner with $100 and 0.004 ETH, its permission signed by the app's own code (${(grant.serialized.length / 1024).toFixed(0)} KB).`);

  /** What the worker said last about selling a coin: its reason, and why there was no price where that is the reason. */
  const reason = (c: Coin): string => {
    const lines = readFileSync(path.join(folder, "worker.log"), "utf8").split("\n"), name = nameOf(c);
    const why = lines.findLast((l) => l.includes(`selling ${name}`))?.split(" — ").slice(1).join(", ") ?? "no reason in its log";
    const price = lines.findLast((l) => l.startsWith("[price] refusing") && l.includes(name))?.split(`${name} (`)[1]?.split(")")[0];
    return why.startsWith("can't be priced") && price ? `${why} (${price})` : why;
  };
  const worker = new Worker(home, {
    PATH: process.env.PATH ?? "", HOME: folder, MERRYMEN_HOME: home, REHEARSE_ROUTES: JSON.stringify(routes),
    MERRYMEN_RPC_MAINNET: door.url, MERRYMEN_BUNDLER_URL: bundler.url, MERRYMEN_RPC_FAILOVER: "0", MERRYMEN_SPONSOR_GAS: "0", MERRYMEN_ADMISSION_LEVEL: "trade",
    MERRYMEN_BRAIN_URL: model.url, MERRYMEN_BRAIN_TOKEN: "rehearsal", TRENCHER_FACTORY_CODE_HASH: FACTORY_CODE,
    ...(process.env.MERRYMEN_BUY_REHEARSAL ? { MERRYMEN_BUY_REHEARSAL: process.env.MERRYMEN_BUY_REHEARSAL } : {}),
  });
  atEnd.push(() => worker.child?.kill("SIGKILL"));

  const { DatabaseSync } = await import("node:sqlite");
  const rows = (): Row[] => {
    const file = path.join(home, "merrymen.db");
    if (!existsSync(file)) return [];
    const db = new DatabaseSync(file, { readOnly: true });
    try { return db.prepare("SELECT * FROM trades ORDER BY id").all() as unknown as Row[]; } catch { return []; } finally { db.close(); }
  };
  /** The copy answers one after the other. A read that did not come in time is asked again; what is sent is not. */
  const read = async <T>(ask: () => Promise<T>): Promise<T> => {
    for (let n = 0; ; n++) try { return await ask(); } catch (e) { if (n === 4 || chain.exitCode !== null) throw e; await pause(2_000); }
  };
  const holds = (token: Address, who: Address): Promise<bigint> => read(() => copy.readContract({ address: token, abi: erc20Abi, functionName: "balanceOf", args: [who] }));
  const price = (c: Coin) => read(() => priceUsd(copy, c, ethUsd));
  const vault = (grant as unknown as { trencherVaultAddress?: Address }).trencherVaultAddress!;
  const inVault = (c: Coin) => holds(c.token, vault), dollars = () => holds(CASH.USDG as Address, account);
  const booked = (c: Coin, side: "buy" | "sell", since: number) => rows().filter((r) => r.id > since && r.fill_side === side && [r.buy_token, r.sell_token].some((t) => t?.toLowerCase() === c.token));
  const last = () => rows().at(-1)?.id ?? 0;
  /** One operation in the book: settled, once, and as what it was. The first of these is waited for. */
  const settledRow = (hash?: Hex) => rows().some((r) => r.user_op_hash === hash && r.status !== "submitted");
  const rowWrong = (hash: Hex | undefined, c: Coin, got: bigint): string | false => {
    const own = rows().filter((r) => r.user_op_hash === hash);
    if (own.length !== 1) return `${c.symbol} is in ${own.length} rows of the book`;
    if (own[0]!.status !== "landed") return `the row of ${c.symbol} says ${own[0]!.status}`;
    if (own[0]!.fill_side !== "buy" || own[0]!.fill_qty_raw === null) return `the row of ${c.symbol} says landed, but not that it was a buy, how much came or what was paid`;
    return own[0]!.fill_qty_raw !== String(got) && `the book says ${own[0]!.fill_qty_raw} of ${c.symbol}, the chain ${got}`;
  };

  /** Waits, and says after how many seconds; null when it did not come. While the real chain does not answer, nobody's time runs out. */
  const until = async (what: () => boolean | Promise<boolean>, seconds: number): Promise<number | null> => {
    const start = Date.now(), quiet = source.quiet();
    while (Date.now() - start < seconds * 1_000 + source.quiet() - quiet) {
      if (await Promise.resolve().then(what).catch(() => false)) return Math.round((Date.now() - start) / 1_000);
      if (chain.exitCode !== null) throw new Error("The copy of the chain stopped.");
      await pause(500);
    }
    return null;
  };
  /** `open`: what did not come to pass, without which nothing wrong proves nothing. */
  const verdict = (name: string, wrong: readonly (string | false | null | undefined)[], well: string, open?: string | false) => {
    const why = wrong.filter(Boolean);
    say(`${name}: ${why.length ? `broke, because ${why.join("; ")}` : open ? `not shown, because ${open}` : `held. ${well}`}`);
    if (why.length || open) process.exitCode = 1;
  };
  /** The model was asked about the coin once more and said yes, and the worker has had a minute to act on it. It looks at every coin it holds about every five minutes. */
  const askedAgain = async (c: Coin): Promise<boolean> => {
    const was = model.asked.get(nameOf(c)) ?? 0, after = await until(() => (model.asked.get(nameOf(c)) ?? 0) > was, 600);
    if (after !== null) await pause(60_000);
    return after !== null;
  };
  /**
   * Two buys a day is one of the worker's savings (thrift.ts). A run that needs more, or a coin they leave alone, has it
   * start anew without them: without ALL of them, also the network's share, the pool's fee, the coin's age and its name.
   */
  const bought = new Set<Coin>();
  const mayBuy = async (...more: Coin[]) => {
    for (const c of more) bought.add(c);
    const without = worker.env.MERRYMEN_THRIFT !== "0" && (bought.size > 2 || more.some((c) => !wanted.includes(c)));
    // A coin the model said "hold" to is not asked about for five minutes, then ten, then twenty. A new start forgets that.
    if (!without && !more.some((c) => model.asked.has(nameOf(c)))) return;
    await until(() => !rows().some((r) => r.status === "submitted"), 300);
    await worker.kill();
    if (without) {
      worker.env.MERRYMEN_THRIFT = "0";
      say("From here on the worker runs without its savings: they allow two buys a day.");
    }
    worker.start();
  };
  /** No operation twice: one nonce once, also among those the bundler turned away, and one row for one operation. */
  const twice = () => {
    const nonces = bundler.taken.map((t) => String(t.nonce)), hashes = rows().flatMap((r) => (r.user_op_hash ? [r.user_op_hash] : []));
    return [bundler.again() > 0 && `${bundler.again()} operations were handed over again after they had been taken`, nonces.length !== new Set(nonces).size && "one place in the line was sent twice", hashes.length !== new Set(hashes).size && "one operation has two rows"].filter(Boolean).join(" and ");
  };
  const buy = async (c: Coin, seconds: number) => {
    const since = last(), had = await inVault(c), sent = bundler.taken.length;
    wishes.set(nameOf(c), { action: "buy", usd: 2.5 });
    const after = await until(async () => (await inVault(c)) > had, seconds);
    wishes.delete(nameOf(c));
    const inBook = after === null ? null : await until(() => booked(c, "buy", since).length > 0, 300);
    const got = (await inVault(c)) - had, [row] = booked(c, "buy", since);
    return { after, ops: bundler.taken.length - sent, wrong: after === null ? `${c.symbol} was not bought within ${seconds} s` : inBook === null ? `${c.symbol} was bought and is in no row of the book`
      : row!.fill_qty_raw !== String(got) ? `${c.symbol}: the book says ${row!.fill_qty_raw}, the chain ${got}` : booked(c, "buy", since).length !== 1 ? `${c.symbol} was booked ${booked(c, "buy", since).length} times` : null };
  };
  const sell = async (c: Coin, seconds: number, ask = true) => {
    const since = last();
    if (ask) wishes.set(nameOf(c), { action: "sell", usd: 50 });
    const after = await until(async () => (await inVault(c)) === 0n, seconds);
    wishes.delete(nameOf(c));
    const inBook = after === null ? null : await until(() => booked(c, "sell", since).length > 0, 300), [row] = booked(c, "sell", since);
    return { after, got: row?.fill_cash_usdg ?? NaN, row, wrong: after === null ? `${c.symbol} was not sold within ${seconds} s` : inBook === null ? `${c.symbol} was sold and the sale is in no row of the book` : booked(c, "sell", since).length !== 1 ? `the sale of ${c.symbol} was booked ${booked(c, "sell", since).length} times` : null };
  };

  worker.start();
  const held = new Set<Coin>();
  // Whatever is read for the first time comes slot by slot from the real chain, and the worker gives up a read after ten seconds.
  await mayBuy(coins[0]!);
  const first = await buy(coins[0]!, 1_500);
  if (first.after !== null) held.add(coins[0]!);
  const code = async (a: Address) => ((await read(() => copy.getCode({ address: a }))) ?? "0x") !== "0x";
  verdict("The first buy ever", [first.wrong, !(await code(account)) && "the account is not on the chain", !(await code(vault)) && "the vault is not on the chain", twice()],
    `${coins[0]!.symbol} after ${first.after} s from a cold start, in ${first.ops} operation${first.ops === 1 ? "" : "s"}, booked once.`);
  if (first.after === null) return;

  if (runs.includes("kill")) {
    const c = coins[1]!;
    await mayBuy(c);
    const had = await inVault(c), sent = bundler.taken.length;
    let killed: Promise<void> | null = null;
    bundler.onTaken = () => { killed ??= worker.kill(); };
    wishes.set(nameOf(c), { action: "buy", usd: 2.5 });
    const gone = await until(() => killed !== null, 900);
    bundler.onTaken = null;
    await killed;
    const hash = bundler.taken[sent]?.hash, before = rows().some((r) => r.user_op_hash === hash);
    worker.start();
    const settled = await until(() => settledRow(hash), 300);
    // The model still says buy: a second one would be a buy of a coin it holds already.
    const again = await askedAgain(c);
    wishes.delete(nameOf(c));
    const got = (await inVault(c)) - had;
    if (got > 0n) held.add(c);
    verdict("Killed between sending and receipt", [gone === null && "nothing was sent to kill it at", !before && "no row was written before the operation left", settled === null ? "its row was not settled five minutes after the restart" : rowWrong(hash, c, got),
      bundler.taken.length - sent > 1 && `${bundler.taken.length - sent} operations were sent`, twice()],
      `${c.symbol}: one operation, booked once, ${settled} s after the restart, and none more when the model said buy again.`, !again && `the model was not asked about ${c.symbol} again within ten minutes, so nothing could be ordered twice`);
  }

  if (runs.includes("bundler")) {
    const c = coins[2]!, other = [...held].find((h) => h !== c);
    await mayBuy(c);
    const had = await inVault(c), sent = bundler.taken.length;
    bundler.mood = "hangs-up";
    wishes.set(nameOf(c), { action: "buy", usd: 2.5 });
    const left = await until(() => bundler.taken.length > sent, 900);
    const again = await askedAgain(c), calls = () => [...bundler.asked.values()].reduce((sum, n) => sum + n, 0), before = calls();
    bundler.mood = "too-many";
    if (other) wishes.set(nameOf(other), { action: "sell", usd: 50 });
    const turnedAway = await until(() => calls() > before, 300);
    await pause(30_000);
    bundler.mood = "well";
    const back = Date.now();
    const hash = bundler.taken[sent]?.hash, settled = await until(() => settledRow(hash), 300);
    const got = (await inVault(c)) - had;
    if (got > 0n) held.add(c);
    const out = other ? await until(async () => (await inVault(other)) === 0n, 600) : null, total = Math.round((Date.now() - back) / 1_000);
    wishes.clear();
    if (other && out !== null) held.delete(other);
    // The worker reads from the chain what became of an operation, whatever the bundler says. Until it has, it may order nothing else.
    const orders = bundler.taken.slice(sent), blind = orders.some((o, i) => i > 0 && !((rows().find((r) => r.user_op_hash === orders[i - 1]!.hash)?.budget_settled_at ?? Infinity) * 1_000 <= o.at));
    const trades = rows().filter((r) => orders.some((o) => o.hash === r.user_op_hash)).map((r) => `${r.sell_token} ${r.buy_token}`.toLowerCase());
    verdict("The bundler silent, then 429, then late", [left === null && "nothing was sent", blind && "an operation was sent before the one before it was settled", trades.length !== new Set(trades).size && "one trade was ordered twice", settled === null ? "the row of the buy was not settled five minutes after it answered again" : rowWrong(hash, c, got),
      !other && "there was nothing held to sell", other && out === null && `${other.symbol} was not sold within ten minutes of its answering again`, twice()],
      `${c.symbol} booked ${settled === 0 ? "from the chain while it was silent" : `${settled} s after it answered again`}, and ${other?.symbol} sold ${total} s after.`,
      !again ? `the model was not asked about ${c.symbol} again while the bundler was silent, so nothing could be ordered twice` : turnedAway === null && "the worker asked the bundler nothing while it answered 429");
  }

  if (runs.includes("five")) {
    const missing = coins.filter((c) => !held.has(c));
    await mayBuy(...missing);
    const more = await Promise.all(missing.map(async (c) => ({ c, b: await buy(c, 900) })));
    for (const m of more) if (m.b.after !== null) held.add(m.c);
    const sold = await Promise.all([...held].map(async (c) => ({ c, s: await sell(c, 900) })));
    for (const s of sold) if (s.s.after !== null) held.delete(s.c);
    verdict("Five coins bought and sold", [...more.map((m) => m.b.wrong), ...sold.map((s) => s.s.wrong), twice()],
      `Bought after ${more.map((m) => `${m.b.after} s`).join(", ")}; sold after ${sold.map((s) => `${s.s.after} s`).join(", ")}; in dollars back: ${sold.map((s) => `${s.c.symbol} ${s.s.got.toFixed(2)}`).join(", ")} of 2.50 each.`);
  }

  if (runs.includes("fall")) {
    let c = [...held][0], b: Awaited<ReturnType<typeof buy>> | null = null;
    if (!c) { c = coins[0]!; await mayBuy(c); b = await buy(c, 900); if (b.after !== null) held.add(c); }
    if (b?.wrong) verdict("A fall of 12 %", [b.wrong], "");
    else {
      const holder = await largeHolder(source, c, block), before = await price(c), enough = await push(copy, c, holder, 0.88), now = await price(c);
      // It goes by the price of the moment and sells once the fall has stood for ten seconds.
      const s = await sell(c, 1_500, false);
      if (s.after !== null) held.delete(c);
      verdict(`A fall of ${((1 - now / before) * 100).toFixed(1)} %`, [!enough && "nobody held enough to press the price down by 12 %", s.wrong, s.after !== null && !/^down .* from entry/.test(reason(c)) && `it was sold, but for this: ${reason(c)}`, twice()], `${c.symbol} was sold ${s.after} s later for $${s.got.toFixed(2)} of $2.50, booked at ${s.row?.realized_pnl_usdg?.toFixed(2) ?? "no figure"}. Its reason: ${s.after === null ? "none" : reason(c)}.`);
    }
  }

  if (runs.includes("rise")) {
    const c = coins[3]!;
    if (!held.has(c)) await mayBuy(c);
    const b = held.has(c) ? null : await buy(c, 900);
    if (!b || b.after !== null) held.add(c);
    if (b?.wrong) verdict("A rise of 8 %", [b.wrong], "");
    else {
      // Less than the 20 % it waits for, so none of its rules says sell.
      const buyer = await largeBuyer(copy), before = await price(c), enough = await push(copy, c, buyer, 1.08), now = await price(c);
      const s = await sell(c, 300, false);
      if (s.after !== null) held.delete(c);
      verdict(`A rise of ${((now / before - 1) * 100).toFixed(1)} %`, [!enough && "the price did not rise by 8 %", s.after !== null && `${c.symbol} was sold ${s.after} s later for $${s.got.toFixed(2)} of $2.50 (${reason(c)})`, twice()], `${c.symbol} was still held five minutes later.`);
    }
  }

  await until(() => !rows().some((r) => r.status === "submitted"), 300);
  const fills = rows().filter((r) => r.status === "landed" && r.fill_side), sum = (l: Row[], of: (r: Row) => bigint) => l.reduce((n, r) => n + (r.fill_side === "buy" ? of(r) : -of(r)), 0n);
  const should = 100_000_000n - sum(fills, (r) => BigInt(Math.round((r.fill_cash_usdg ?? 0) * 1e6))), have = await dollars(), off: string[] = [];
  for (const c of coins) if (sum(fills.filter((r) => [r.buy_token, r.sell_token].some((t) => t?.toLowerCase() === c.token)), (r) => BigInt(r.fill_qty_raw ?? 0)) !== (await inVault(c))) off.push(c.symbol);
  verdict("The book against the chain", [should !== have && `by the book $${formatUnits(should, 6)} are left, the account holds $${formatUnits(have, 6)}`, off.length > 0 && `not the same number of ${off.join(", ")}`],
    `${fills.length} trades: the same dollars to the last digit, and the same number of every coin.`);

  if (runs.includes("out")) {
    if (held.size === 0) { await mayBuy(coins[3]!); const b = await buy(coins[3]!, 900); if (b.after !== null) held.add(coins[3]!); }
    await worker.kill();
    const { ownerFromPrivateKey, planRecovery, recoverFunds } = await import("../src/recover");
    const to = privateKeyToAccount(generatePrivateKey()).address, at = { vault, factory: FACTORY }, o = { chain: robinhoodChain, owner: ownerFromPrivateKey(key), rpcUrl: door.url, expectedSmartAccount: account, newCoinVault: at };
    const plan = await planRecovery(o), named = new Set([...plan.balances, ...(plan.newCoinVault?.holdings ?? [])].map((h) => h.address.toLowerCase()));
    const things = [{ symbol: "USDG", token: CASH.USDG as Address }, ...coins], there = await Promise.all(things.map(async (c) => (await holds(c.token, account)) + (await holds(c.token, vault))));
    const result = await recoverFunds({ ...o, bundlerUrl: bundler.url, to, newCoinVault: { ...at, shown: (plan.newCoinVault?.holdings ?? []).map((h) => h.address) }, shown: plan.balances.map((h) => h.symbol) }).catch((e: unknown) => ({ skipped: [], unreadable: [], stopped: e instanceof BaseError ? `${e.shortMessage} ${e.details}` : String(e) }));
    const left: string[] = [], missing: string[] = [], arrived: string[] = [];
    for (const [i, c] of things.entries()) {
      for (const [where, who] of [["account", account], ["vault", vault]] as const) { const n = await holds(c.token, who); if (n > 0n) left.push(`${n} ${c.symbol} in the ${where}`); }
      const came = await holds(c.token, to);
      if (came !== there[i]) missing.push(`${came} of ${there[i]} ${c.symbol}`);
      if (came > 0n) arrived.push(c.symbol === "USDG" ? `$${formatUnits(came, 6)}` : c.symbol);
    }
    const eth = await read(() => copy.getBalance({ address: account })), brought = await read(() => copy.getBalance({ address: to })), inUsd = (wei: bigint) => `${formatUnits(wei, 18)} ETH ($${(Number(formatUnits(wei, 18)) * ethUsd).toFixed(2)})`;
    verdict("Everything taken out", ["stopped" in result && result.stopped, left.length > 0 && `this stayed: ${left.join(", ")}`, [...held].filter((c) => !named.has(c.token)).map((c) => `${c.symbol} was not named`).join(", "), missing.length > 0 && `there arrived only ${missing.join(", ")}`, result.skipped.length > 0 && `skipped: ${result.skipped.map((s) => `${s.symbol} (${s.reason})`).join(", ")}`, result.unreadable.length > 0 && `not readable: ${result.unreadable.join(", ")}`],
      `At the receiver: ${arrived.join(", ")}, each to the last unit, and ${inUsd(brought)}. ${inUsd(eth)} stayed in the account for the fee.`);
  }
  say(`Operations sent: ${bundler.taken.length}. Rows in the book: ${rows().length}. Asked of the real chain: ${source.count.fresh}, of them ${source.count.later} answered from a later block. Dollars left: ${formatUnits(await dollars(), 6)}. The copy held ${Math.round(most)} MB at most.`);
}

process.once("SIGINT", () => { cleanUp(); process.exit(130); });
process.once("SIGTERM", () => { cleanUp(); process.exit(143); });
main().catch((e: unknown) => stop(e instanceof BaseError ? `the copy of the chain gave no answer (${e.shortMessage})` : e instanceof Error ? e.message : String(e))).finally(() => { cleanUp(); setTimeout(() => process.exit(), 500); });
