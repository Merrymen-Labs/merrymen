/**
 * A BUY IS REHEARSED BEFORE IT IS SIGNED.
 *
 * The quoter prices a buy without moving its coin, and sell-lock.ts moves the
 * coin without buying it. Neither runs what would be signed. This does: the
 * node is asked with eth_simulateV1 to run exactly those calls from the
 * agent's account, and then to sell what they brought back again with the calls
 * our own seller would build. Nothing is signed and nothing is sent.
 *
 * TWO QUESTIONS, because the amount to sell is only known after the buy. The
 * first runs the buy on top of the newest block and says which block that was.
 * The second runs the same buy on the same block, and in a second block a
 * minute later the sale of what the first one brought. A holder that had some
 * before is asked about once more, because our seller sells all of it at once.
 *
 * JUDGED BY BALANCES, never by what a call returned: the account's money and
 * the holder's coins, before and after. The fees of the route are known from
 * the quote, so a coin with a tax of its own is found because the numbers do
 * not add up.
 *
 * It only ever refuses. A sale is never asked, and never held back by it.
 *
 * WHAT IT DOES NOT SHOW. It is one try, at this size, at this moment:
 *   - Not that the session key may make these calls: the wall is not in the
 *     path of a simulation.
 *   - Not a coin that can tell a simulation from a sale (sell-lock.ts).
 *   - Not a tax, a lock or a limit that starts later than the minute tried.
 *   - Not a sale in parts, or of more than is held after this buy.
 *   - Not liquidity that is taken out afterwards, nor several agents leaving
 *     the same small pool at once: each is tried as if it were alone.
 */
import {
  createPublicClient,
  decodeErrorResult,
  encodeAbiParameters,
  encodeFunctionData,
  erc20Abi,
  keccak256,
  numberToHex,
  parseAbi,
  type Address,
  type Hex,
  type PublicClient,
} from "viem";
import { CASH } from "../../packages/core/src/index";
import type { Call } from "./executor";
import { GAS_BOUNDS } from "./gas-limits";
import { redactUrls } from "./redact-urls";
import { classifyRevert, withDecodedReasons, type RevertClass } from "./revert";
import { classifyRpcError } from "./rpc-error";
import { chainRead, failoverOff, readFirst } from "./rpc-meter";
import { SELL_CHECK_TTL_MS } from "./sell-lock";
import { bestRoute, buildTradeCalls, type Quote } from "./venues/uniswap";
import type { PoolKey } from "./venues/uniswap-v4";

/** Sums are raw units: `spent` and `back` of the money paid with, `got` of the coin. */
export type Rehearsal =
  | { answer: "lands"; spent: bigint; got: bigint; back: bigint; buyGas: bigint; sellGas: bigint }
  /** `keepMs`: how long it stands. Short where it is the price or the account and not the coin. */
  | { answer: "would-not-land"; detail: string; keepMs: number }
  | { answer: "cannot-be-sold"; detail: string }
  | { answer: "comes-back-short"; detail: string }
  | { answer: "burns-too-much"; detail: string }
  /** Every pool answered and none sells it. For pretend money: a real buy is told so before it is rehearsed. */
  | { answer: "no-way"; detail: string; keepMs: number }
  | { answer: "unread"; detail: string };

export type RehearsalRefused = Exclude<Rehearsal, { answer: "lands" }>;

export interface BuyToRehearse {
  account: Address;
  /** Who has the coin afterwards: the Trencher vault, or the account. */
  holder: Address;
  /** What is paid with. */
  pay: Address;
  token: Address;
  amountIn: bigint;
  /** The fewest coins the calls below accept. */
  minOut: bigint;
  /** Exactly what the executor would be handed, in order. */
  buy: readonly Call[];
  /** The seller's own calls for the same route back. */
  sale: (amount: bigint, deadline: bigint) => readonly Call[];
  quote: Quote;
  /** The most gas the executor would sign the buy with. */
  maxGas?: bigint;
  /** PRETEND MONEY ONLY: `account` is given `amountIn` of USDG for the simulation, and nowhere else. */
  pretend?: boolean;
}

/** On unless it is switched off: it can only refuse. */
export const buyRehearsalOn = (env: Record<string, string | undefined> = process.env): boolean =>
  env.MERRYMEN_BUY_REHEARSAL?.trim() !== "0";

const NODE_TIMEOUT_MS = 4_000;
/** A node that said "too often" is not asked again in the same instant, and the second one may be the same. */
const BUSY_PAUSE_MS = 1_500;
/** How long no coin is proposed after nobody answered, the first time, the second and from then on. */
const SILENT_MS = [60_000, 5 * 60_000, 15 * 60_000] as const;
const GAS_PRICE_TTL_MS = 10 * 60_000;
/** How long after the buy its sale is tried. */
const HOLD_SEC = 60n;
/** More than this lost there and back is refused, whatever explains it. */
const MAX_LOSS_BPS = 1_000;
/** What rounding and a pool's own small share may cost beside the fees. */
const SPARE_BPS = 100;
/** What one call may burn in the simulation, so that a coin that burns everything is an answer and not a dead node. */
const CALL_GAS = 6_000_000n;
const SAY_EVERY_MS = 3_600_000;

/** For a short time: a pool can open at any moment. */
const NO_WAY = { answer: "no-way", detail: "none of the pools I can use sells it", keepMs: SELL_CHECK_TTL_MS.sellable } as const satisfies Rehearsal;
const NOBODY_SAID = { answer: "unread", detail: "no node of the chain could try the whole buy without money first" } as const satisfies Rehearsal;

/** Rounded down, so that a loss never reads as none. */
const usd = (raw: bigint): string => (raw > 0n && raw < 10_000n ? "less than $0.01" : `$${(Number(raw / 10_000n) / 100).toFixed(2)}`);
const isUsd = (t: string): boolean => t.toLowerCase() === CASH.USDG.toLowerCase();

/** The route a quote bought along, for the way back: same pools, other end first. */
export function wayBack(quote: Quote): Quote {
  if (!quote.path) return quote;
  return { ...quote, path: { tokens: [...quote.path.tokens].reverse(), fees: [...quote.path.fees].reverse() } };
}

/** What the route's pools keep of one pass, in bps. Null for a v4 pool whose hook sets the fee as it goes. */
export function routeFeeBps(quote: Quote): number | null {
  if (quote.v4 && quote.v4.key.fee >= 0x800000) return null;
  return (quote.path ? quote.path.fees.reduce((a, b) => a + b, 0) : quote.fee) / 100;
}

/**
 * The part of a round trip that may be lost before the coin is refused, in bps.
 * The impact is not in it: the sale runs back through the same pools with nobody
 * in between, so it comes back (a $62,000 buy of 2.8 % impact lost its fees and
 * no more, read on the chain 2026-12-27).
 */
export function allowedLossBps(quote: Quote): number {
  const fee = routeFeeBps(quote);
  return fee === null ? MAX_LOSS_BPS : Math.min(MAX_LOSS_BPS, 2 * fee + SPARE_BPS);
}

/** The errors of TrencherVault.sol and V4SelfSwap.sol that revert.ts does not name. */
const VENUE_ERRORS = parseAbi([
  "error BudgetExceeded()",
  "error InvalidFill()",
  "error TokenFailure()",
  "error InvalidRoute()",
  "error TransferFromFailed()",
  "error SettleMismatch(uint256 owed, uint256 paid)",
]);
const VENUE_SAYS: Record<string, string> = {
  BudgetExceeded: "the vault has spent what it may spend in a day",
  InvalidFill: "what arrived was not what the pool gave",
  TokenFailure: "the coin refused a step of it",
  InvalidRoute: "the vault does not know its pool",
  SettleMismatch: "the pool received less than was sent",
};
const CHAIN_SAYS: Partial<Record<RevertClass, string>> = {
  slippage: "the price had moved too far",
  allowance: "the token did not let itself be spent",
  "no-liquidity": "its pool had too little in it",
  deadline: "it ran out of time",
};
/** Refusals that say something about this moment or this account, not about the coin. */
const PASSING: readonly string[] = ["slippage", "insufficient-balance", "allowance", "deadline", "BudgetExceeded"];

const keep = (rule: string, named: boolean): number =>
  // What nobody named may be anything, a price that moved too, so it does not stand for hours (revert.ts).
  PASSING.includes(rule) ? SELL_CHECK_TTL_MS.unknownTransient : named ? SELL_CHECK_TTL_MS.locked : SELL_CHECK_TTL_MS.sellable;

/**
 * The chain's reason in our words. A coin writes its own revert text, so that
 * text is only ever matched, never repeated to an owner.
 */
function reasonOf(call: SimCall, paid: "the money" | "the coin"): { say: string; keepMs: number } {
  try {
    const name = decodeErrorResult({ abi: VENUE_ERRORS, data: call.returnData }).errorName;
    if (name === "TransferFromFailed") return { say: `${paid} could not be moved`, keepMs: SELL_CHECK_TTL_MS.unknownTransient };
    // viem reads Solidity's own Error(string) with any abi: that one is revert.ts's.
    if (name in VENUE_SAYS) return { say: VENUE_SAYS[name]!, keepMs: keep(name, true) };
  } catch {
    /* not one of ours */
  }
  const { rule } = classifyRevert(withDecodedReasons(`${call.why} ${call.returnData}`));
  const say = rule === "insufficient-balance" ? `${paid} could not be moved` : CHAIN_SAYS[rule];
  return { say: say ?? "of something the chain did not name", keepMs: keep(rule, say !== undefined) };
}

interface SimCall {
  ok: boolean;
  returnData: Hex;
  gasUsed: bigint;
  why: string;
}
interface SimBlock {
  number: bigint;
  timestamp: bigint;
  calls: SimCall[];
}

/**
 * Where USDG keeps what `account` has: a mapping in slot 1, read on the chain
 * 2026-12-27. findBalanceSlot does not find it, because its marker is wider than
 * the balance there. Were it to move, the buy would be refused for want of money.
 */
const usdgSlot = (account: Address): Hex => keccak256(encodeAbiParameters([{ type: "address" }, { type: "uint256" }], [account, 1n]));

const noSim = () => new Error("an answer that is not a simulation");
const hex = (v: unknown): Hex => {
  if (typeof v !== "string" || !/^0x[0-9a-fA-F]*$/.test(v)) throw noSim();
  return v as Hex;
};
const num = (v: unknown): bigint => {
  if (hex(v).length < 3) throw noSim();
  return BigInt(v as string);
};

/** One question to one node, before whatever this process is scouting, and called off when it takes too long. */
async function ask(client: PublicClient, timeoutMs: number, method: string, params: unknown[]): Promise<unknown> {
  const off = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, no) => {
    timer = setTimeout(() => {
      no(new Error(`no answer within ${timeoutMs / 1000} seconds, our own queue included`));
      off.abort();
    }, timeoutMs);
  });
  try {
    return await Promise.race([readFirst(() => client.request({ method, params } as never, { retryCount: 0, signal: off.signal })), late]);
  } finally {
    clearTimeout(timer);
  }
}

/** Run the blocks on one node, and read its answer strictly: anything that is not the shape we asked for throws. */
async function simulate(
  client: PublicClient,
  timeoutMs: number,
  gasPrice: bigint,
  blocks: { time?: bigint; money?: { slot: Hex; value: bigint }; from: Address; calls: readonly Call[] }[],
  at: bigint | "latest",
): Promise<SimBlock[]> {
  const price = numberToHex(gasPrice);
  const params = [
    {
      // At the price of the day, as the real one would run, and with the ETH for
      // it put into the account for the simulation alone (sell-lock.ts on a price of zero).
      blockStateCalls: blocks.map((b, i) => ({
        blockOverrides: { baseFeePerGas: price, ...(b.time === undefined ? {} : { time: numberToHex(b.time) }) },
        stateOverrides: {
          ...(i === 0 ? { [b.from]: { balance: numberToHex(10n ** 18n) } } : {}),
          ...(b.money ? { [CASH.USDG]: { stateDiff: { [b.money.slot]: numberToHex(b.money.value, { size: 32 }) } } } : {}),
        },
        calls: b.calls.map((c) => ({ from: b.from, to: c.to, data: c.data, value: numberToHex(c.value), gas: numberToHex(CALL_GAS), maxFeePerGas: price, maxPriorityFeePerGas: "0x0" })),
      })),
      validation: false,
    },
    at === "latest" ? at : numberToHex(at),
  ];
  const raw = await ask(client, timeoutMs, "eth_simulateV1", params);
  if (!Array.isArray(raw) || raw.length !== blocks.length) throw noSim();
  return raw.map((b: Record<string, unknown> | null, i) => {
    const calls = b?.calls;
    if (!b || !Array.isArray(calls) || calls.length !== blocks[i]!.calls.length) throw noSim();
    return {
      number: num(b.number),
      timestamp: num(b.timestamp),
      calls: calls.map((c: Record<string, unknown> | null) => {
        if (!c || (c.status !== "0x1" && c.status !== "0x0")) throw noSim();
        const error = c.error as { message?: unknown; data?: unknown } | undefined;
        const data = hex(c.returnData ?? "0x");
        return {
          ok: c.status === "0x1",
          returnData: data === "0x" && typeof error?.data === "string" ? hex(error.data) : data,
          gasUsed: num(c.gasUsed),
          why: typeof error?.message === "string" ? error.message.slice(0, 300) : "",
        };
      }),
    };
  });
}

const balanceOf = (token: Address, of: Address): Call => ({
  to: token,
  value: 0n,
  data: encodeFunctionData({ abi: erc20Abi, functionName: "balanceOf", args: [of] }),
});

/** Put `calls` between two readings of the balances, and take the answer apart again. */
function weighed(t: BuyToRehearse, calls: readonly Call[]) {
  const scales = [balanceOf(t.pay, t.account), balanceOf(t.token, t.holder)];
  return {
    calls: [...scales, ...calls, ...scales],
    read(b: SimBlock) {
      const balance = (c: SimCall): bigint | null => (c.ok && c.returnData.length === 66 ? BigInt(c.returnData) : null);
      const n = calls.length;
      const [had, coinsBefore] = b.calls.slice(0, 2).map(balance);
      const [has, held] = b.calls.slice(2 + n).map(balance);
      // The money always says what an account has, so there it is the node. A coin may well not.
      if (had == null || has == null) throw new Error("a balance that does not read");
      const ran = b.calls.slice(2, 2 + n);
      const failed = ran.findIndex((c) => !c.ok);
      return {
        failed: failed < 0 ? null : { at: failed, call: ran[failed]! },
        gas: ran.reduce((sum, c) => sum + c.gasUsed, 0n),
        burnt: ran.some((c) => !c.ok && (c.gasUsed >= (CALL_GAS * 9n) / 10n || /out of gas/i.test(c.why))),
        had,
        money: has - had,
        held,
        coins: coinsBefore == null || held == null ? null : held - coinsBefore,
      };
    },
  };
}

/** The questions to one node. Throws when it does not answer them. */
async function rehearseAt(client: PublicClient, t: BuyToRehearse, timeoutMs: number, gasPrice: bigint): Promise<Rehearsal> {
  const money = t.pretend ? { slot: usdgSlot(t.account), value: t.amountIn } : undefined;
  // The executor signs its estimate times this headroom, and refuses past the ceiling.
  const tooMuch = (gas: bigint, max: bigint) => (gas * BigInt(GAS_BOUNDS.callHeadroomBps)) / 10_000n > max;
  const wouldNot = (detail: string, keepMs: number = SELL_CHECK_TTL_MS.locked): Rehearsal => ({ answer: "would-not-land", keepMs, detail: `tried without money, ${detail}` });
  const burns = (what: string): Rehearsal => ({ answer: "burns-too-much", detail: `${what} would burn more network fee than I sign for` });

  const buying = weighed(t, t.buy);
  const buyBlock = { money, from: t.account, calls: buying.calls };
  const [first] = await simulate(client, timeoutMs, gasPrice, [buyBlock], "latest");
  const bought = buying.read(first!);
  // Before any reason the chain gives: the vault says of an empty account what it says of a bad coin.
  if (bought.had < t.amountIn) return wouldNot("the account holds less than the buy costs", SELL_CHECK_TTL_MS.unknownTransient);
  if (bought.burnt) return burns("the buy");
  if (bought.failed) {
    const { say, keepMs } = reasonOf(bought.failed.call, "the money");
    const step = bought.failed.at === t.buy.length - 1 ? "the buy itself" : `step ${bought.failed.at + 1} of ${t.buy.length}`;
    return wouldNot(`${step} was refused because ${say}`, keepMs);
  }
  const spent = -bought.money;
  const got = bought.coins;
  if (spent <= 0n) return wouldNot("nothing was paid");
  if (got === null) return wouldNot("the coin did not say how much of it arrived");
  if (got <= 0n) return wouldNot("no coin arrived");
  if (tooMuch(bought.gas, t.maxGas ?? GAS_BOUNDS.absoluteMax)) return burns("the buy");

  const later = first!.timestamp + HOLD_SEC;
  /** The same buy again, and a minute later the sale of `amount`. */
  const sell = async (amount: bigint, what: string): Promise<{ no: Rehearsal } | { no: null; money: bigint; gas: bigint }> => {
    const no = (detail: string) => ({ no: { answer: "cannot-be-sold", detail } as const });
    let back: readonly Call[];
    try {
      back = t.sale(amount, later + 600n);
    } catch {
      return no("no sale of it can be put together for the way it would be bought");
    }
    const selling = weighed(t, back);
    const [again, after] = await simulate(client, timeoutMs, gasPrice, [buyBlock, { time: later, from: t.account, calls: selling.calls }], first!.number - 1n);
    if (again!.number !== first!.number || buying.read(again!).coins !== got) throw new Error("two answers that do not agree");
    const sold = selling.read(after!);
    if (sold.burnt || (!sold.failed && tooMuch(sold.gas, GAS_BOUNDS.absoluteMax))) return { no: burns(`selling ${what} again`) };
    if (sold.failed) return no(`tried without money, it could be bought, but selling ${what} a minute later was refused because ${reasonOf(sold.failed.call, "the coin").say}`);
    if (sold.money <= 0n) return no(`tried without money, selling ${what} a minute later brought nothing`);
    return { no: null, money: sold.money, gas: sold.gas };
  };
  const sold = await sell(got, "it");
  if (sold.no) return sold.no;
  // Fewer coins than the calls accept: the router looks at what the pool gave, and not at what arrived.
  if (got < t.minOut || sold.money * 10_000n < spent * BigInt(10_000 - Math.ceil(allowedLossBps(t.quote)))) {
    const sums = isUsd(t.pay) ? `${usd(spent)} in, ${usd(sold.money)} back` : `${percent(sold.money, spent)} back`;
    return { answer: "comes-back-short", detail: `tried without money, ${sums} if sold at once, which is more than its fees can explain` };
  }
  // Our seller sells a holding whole, so with coins from before that sale is tried too.
  if (bought.held! > got) {
    const whole = await sell(bought.held!, "all of it I would then hold");
    if (whole.no) return whole.no;
  }
  return { answer: "lands", spent, got, back: sold.money, buyGas: bought.gas, sellGas: sold.gas };
}

/** What a node said, without the question viem repeats in its message, and without a key. */
function shortly(e: unknown): string {
  const o = e as { details?: string; shortMessage?: string; message?: string };
  return redactUrls(o.details || o.shortMessage || o.message || String(e)).replace(/\s+/g, " ").slice(0, 200);
}

const percent = (part: bigint, whole: bigint): string => `${(Number((part * 1_000n) / whole) / 10).toFixed(1)}%`;

/** The rule each refusal is booked with. */
export const REHEARSAL_RULES = {
  "would-not-land": "would-not-land",
  "cannot-be-sold": "cannot-be-sold",
  "comes-back-short": "comes-back-short",
  "burns-too-much": "burns-too-much",
  "no-way": "no-route",
  unread: "rehearsal-unread",
} as const satisfies Record<RehearsalRefused["answer"], string>;

/** May the buy go on? Null when it may. */
export function rehearsalRefusal(r: Rehearsal, label: string): { rule: string; detail: string } | null {
  return r.answer === "lands" ? null : { rule: REHEARSAL_RULES[r.answer], detail: `not buying ${label}: ${r.detail}` };
}

/** The line a buy that went on adds to its event. */
export function rehearsalLine(r: Extract<Rehearsal, { answer: "lands" }>, pay: string): string {
  const sums = isUsd(pay) ? `${usd(r.spent)} in, ${usd(r.back)} back if sold at once` : `${percent(r.back, r.spent)} of it back if sold at once`;
  return `Tried it first without money: ${sums}.`;
}

/**
 * One per worker, like SellLockGate, and replaced with the connection as it is.
 * A refusal is remembered as long as that one remembers its own. That nobody
 * answered says nothing about a coin, so it is remembered for all of them.
 */
export class BuyRehearsals {
  private readonly kept = new Map<string, { refused: RehearsalRefused; until: number }>();
  private saidAt = -Infinity;
  private silent = { at: -Infinity, times: 0 };
  private gasPrice = { wei: 0n, until: -Infinity };
  private readonly now: () => number;
  private readonly timeoutMs: number;
  private readonly pauseMs: number;
  private readonly publicNode: (client: PublicClient) => PublicClient;

  constructor(opts: { now?: () => number; timeoutMs?: number; pauseMs?: number; publicNode?: (client: PublicClient) => PublicClient } = {}) {
    this.now = opts.now ?? Date.now;
    this.timeoutMs = opts.timeoutMs ?? NODE_TIMEOUT_MS;
    this.pauseMs = opts.pauseMs ?? BUSY_PAUSE_MS;
    // No url: the chain's own public address.
    this.publicNode = opts.publicNode ?? ((c) => createPublicClient({ chain: c.chain, transport: chainRead(undefined, "rehearsal", { timeoutMs: this.timeoutMs }) }) as PublicClient);
  }

  /** The refusal still believed for `token`, without a chain read: is it worth proposing? */
  refusalFor(token: string): RehearsalRefused | null {
    const k = this.kept.get(token.toLowerCase());
    if (k && k.until > this.now()) return k.refused;
    return this.silent.times > 0 && this.now() < this.silent.at + this.silentMs() ? NOBODY_SAID : null;
  }

  private silentMs(): number {
    return SILENT_MS[Math.min(this.silent.times, SILENT_MS.length) - 1]!;
  }

  /** The same for a buy somebody wants now: after a minute the nodes are asked again, however long they were silent. */
  private standing(token: string): RehearsalRefused | null {
    const k = this.refusalFor(token);
    if (k && k.answer !== "unread") return k;
    return this.now() < this.silent.at + SILENT_MS[0] ? NOBODY_SAID : null;
  }

  /** Read once in a while: it only has to look like the day's. */
  private async priceOf(client: PublicClient): Promise<bigint> {
    if (this.gasPrice.until <= this.now()) {
      this.gasPrice = { wei: num(await ask(client, this.timeoutMs, "eth_gasPrice", [])), until: this.now() + GAS_PRICE_TTL_MS };
    }
    return this.gasPrice.wei;
  }

  async rehearse(client: PublicClient, t: BuyToRehearse): Promise<Rehearsal> {
    const known = this.standing(t.token);
    if (known) return known;
    const why: string[] = [];
    let busy = false;
    // Where the operator keeps every read on one address, that holds here too.
    for (const node of failoverOff() ? [() => client] : [() => client, () => this.publicNode(client)]) {
      if (busy) await new Promise((r) => setTimeout(r, this.pauseMs));
      try {
        const c = node();
        const r = await rehearseAt(c, t, this.timeoutMs, await this.priceOf(c));
        this.silent = { at: -Infinity, times: 0 };
        return this.remember(t.token, r);
      } catch (e) {
        why.push(shortly(e));
        busy = ["rate-limited", "declined"].includes(classifyRpcError(e).kind);
      }
    }
    // Pretend money goes on without an answer, so it keeps no coin from being proposed.
    this.silent = { at: this.now(), times: t.pretend ? 0 : this.silent.times + 1 };
    if (t.pretend) return NOBODY_SAID;
    if (this.now() - this.saidAt >= SAY_EVERY_MS) {
      this.saidAt = this.now();
      console.error(`[rehearsal] NOBODY BUYS: no node can try a buy without money (eth_simulateV1). Ours: ${why[0]}.${why[1] ? ` The chain's public one: ${why[1]}` : ""}`);
    }
    return this.remember(t.token, NOBODY_SAID);
  }

  /**
   * THE SAME QUESTION FOR PRETEND MONEY, from the route on: the money is put into
   * the account for the simulation alone. Without a route there is nothing to
   * try: a no where every pool was heard, as for real money, and unread where
   * one was not.
   */
  async rehearsePaper(
    client: PublicClient,
    t: { account: Address; token: Address; amountIn: bigint; v4Keys: readonly PoolKey[] | null },
  ): Promise<Rehearsal> {
    const known = this.standing(t.token);
    if (known) return known;
    const pay = CASH.USDG as Address;
    const legs = { tokenIn: pay, tokenOut: t.token };
    const quote = await bestRoute(client, { ...legs, amountIn: t.amountIn, via: CASH.WETH as Address, v4: t.v4Keys !== null, v4Keys: t.v4Keys ?? [] }).catch(() => undefined);
    if (quote === undefined) return NOBODY_SAID;
    if (quote === null) return this.remember(t.token, NO_WAY);
    const build = (q: Quote, tokenIn: Address, tokenOut: Address, amountIn: bigint, deadline: bigint) =>
      buildTradeCalls({ quote: q, tokenIn, tokenOut, recipient: t.account, amountIn, minAmountOut: 1n, deadline: Number(deadline) });
    return this.rehearse(client, {
      account: t.account, holder: t.account, pay, token: t.token, amountIn: t.amountIn, minOut: 1n, quote, pretend: true,
      buy: build(quote, pay, t.token, t.amountIn, BigInt(Math.floor(this.now() / 1000) + 300)),
      sale: (amount, deadline) => build(wayBack(quote), t.token, pay, amount, deadline),
    });
  }

  private remember(token: string, r: Rehearsal): Rehearsal {
    if (r.answer !== "lands") {
      const now = this.now();
      // An unread coin sits out longer than the silence, so that another is asked first when it ends.
      const ms = r.answer === "unread" ? 2 * this.silentMs() : "keepMs" in r ? r.keepMs : SELL_CHECK_TTL_MS.locked;
      for (const [k, v] of this.kept) if (v.until <= now) this.kept.delete(k);
      this.kept.set(token.toLowerCase(), { refused: r, until: now + ms });
    }
    return r;
  }
}
