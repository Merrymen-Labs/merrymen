/**
 * Steady Basket — Phase 1's deterministic strategy. No LLM anywhere.
 * DCA a fixed USDG amount into a weighted stock-token basket on a schedule,
 * park idle USDG in the Morpho Steakhouse vault between buys.
 *
 * A Strategy NEVER executes anything. It reads a snapshot and returns intents;
 * the runner pushes each intent through checkPolicy → simulate → execute.
 */

import type { TradeIntent } from "../policy";
import type { CurveLeg } from "../strategist/proposals";
import {
  curveBuyImpactBps,
  curveBuyOut,
  curveGraduated,
  curveMinOut,
} from "../venues/pons-price";
import { entryGateFor, lockedLegs } from "../entry-gates";
import { entryBrake, opsSpent, type Snapshot, type Tick } from "./types";
import type { Why } from "./reasons";

/**
 * The smallest park worth proposing: one cent, raw USDG (6dp).
 *
 * A RENDERING FLOOR, NOT A RISK SETTING. usdg() prints to two decimals, so any
 * amount below this renders as "0.00 USDG" — and a real intent for an amount
 * the sentence beside it calls zero is how "vault-deposit 0.00 USDG" reached
 * the public feed with a refusal badge on it. Nothing about WHEN cash above the
 * idle floor is parked changes; only that a park must be an amount somebody
 * could see.
 *
 * AND THE SMALLEST AMOUNT WORTH FETCHING BACK. Interest that comes in while the
 * last of it is on its way out leaves a millionth of a dollar behind, and a real
 * withdrawal went out for that, for a real network fee.
 */
export const MIN_PARK_RAW = 10_000n;

/**
 * The smallest round worth starting: one dollar, raw USDG (6dp) — the smallest
 * amount per buy the settings take. An owner's own smaller size still goes out.
 *
 * With the cash all but gone, this went on proposing each leg's part of what
 * was left, however little that was. A live buy of a cent or less has no
 * measurable price impact, so it is refused, with a warning and a rejected row
 * every time — and it came back on the next check. Below this the tick is
 * `under-one-buy`, said once.
 */
export const MIN_ROUND_RAW = 1_000_000n;

/**
 * The smallest order a leg's part may be CUT to: five dollars, raw USDG.
 *
 * A swap on this chain costs 0.38 to 0.78 USDG in gas whatever its size
 * (measured; BRAIN_MIN_TRADE_USDG in brain-live.ts is the same line, drawn for
 * the same reason), so a cut order moves less money and costs just as much.
 */
export const MIN_CUT_ORDER_RAW = 5_000_000n;

export type { Snapshot };

export interface BasketLeg {
  symbol: string;
  token: `0x${string}`;
  /**
   * This leg's part of a round. Equal parts rounded DOWN (registry.ts), so
   * three legs come to 9_999 and nothing may assume they add up to 10_000.
   */
  weightBps: number;
}

export interface SteadyBasketConfig {
  legs: BasketLeg[];
  buyPerTickUsdg: bigint;
  /** Idle USDG above this floor gets deposited to the vault. */
  idleFloorUsdg: bigint;
  /** Venue-agnostic: Rialto meta-router or Uniswap SwapRouter02, runner's pick. */
  swapRouter: `0x${string}`;
  vault: `0x${string}`;
  usdg: `0x${string}`;
  /**
   * THE ALWAYS-ON SIDE OF THE CHAIN, for when the always-off side is shut.
   *
   * All 24 Chainlink equity feeds go stale at a weekend, so every leg is
   * skipped and this strategy returns nothing for two days in three. That is
   * most of what "no trading is being done" meant, and `all-legs-stale` below
   * was only ever the honest sentence about it.
   *
   * SUPPLIED PER TICK, NOT CONFIGURED, because a curve leg carries THIS TICK'S
   * reserves — the input a slippage floor is derived from, and curve-prices.ts
   * measures p99 movement at 1,546 bps over 240 seconds. A cached leg is a
   * floor for a market that has already moved.
   *
   * WHAT IS ALREADY TRUE OF ANYTHING IN HERE, before this file sees it: the
   * owner put its symbol in their basket, their signature covers its address,
   * the curve is one the worker knows, and the rail is live (paper cannot
   * simulate a curve trade). `curveLegsNow` enforces all four. This strategy
   * does not widen that set and cannot — it only decides whether to use it.
   */
  curve?: {
    legs: ReadonlyMap<string, CurveLeg>;
    tokens: ReadonlyMap<string, `0x${string}`>;
    slippageBps: number;
    maxImpactBps: number;
  } | null;
  /**
   * TAKE A PROFIT WHEN A LEG HAS RUN THIS FAR AHEAD OF WHAT IT COST, in bps.
   * Zero means never, and zero is the default.
   *
   * WHY THIS STRATEGY HAD NO SELL AT ALL. Every intent it could emit was a
   * buy, a vault deposit or a vault withdrawal — `sellToken` was always cash.
   * An agent on the shipped default could accumulate forever and never realise
   * anything, which is not a strategy anybody chose; it is a strategy nobody
   * noticed was one-way. In production one funded agent bought nine times with
   * real money and still holds all six positions, because there was no code
   * path that could ever sell them.
   *
   * TAKE-PROFIT ONLY, AND NO STOP-LOSS. A stop-loss on a DCA sleeve is
   * incoherent: the whole thesis of averaging in is to keep buying through a
   * drawdown, so a rule that sells the dip would fight the rule that buys it,
   * and the two would trade against each other with the owner paying the
   * spread both ways. Taking a profit does not contradict accumulating — it is
   * the other half of it, and it is the half an owner means by "if it is happy
   * with its profit it sells".
   *
   * OFF BY DEFAULT, DELIBERATELY. Turning this on changes what a live agent
   * does with somebody's money, and the threshold that is right for one book is
   * wrong for another. registry.ts already states the rule this follows: a
   * setting is "know about this", never "do this to me" — the owner turns it on.
   */
  takeProfitBps?: number;
}

/** The whole part of a round of `buyUsdg` that has this weight: the most the wall could take for it in one trade. */
function wholePart(weightBps: number, buyUsdg: bigint, snap: Snapshot): bigint {
  const wanted = (buyUsdg * BigInt(weightBps)) / 10_000n;
  const perTrade = wanted < snap.perTradeCapUsdg ? wanted : snap.perTradeCapUsdg;
  // A day's cap under one part is what the owner signed, not a shortage to wait
  // out: the part is then the whole day.
  return snap.dailyCapUsdg !== undefined && snap.dailyCapUsdg < perTrade ? snap.dailyCapUsdg : perTrade;
}

/**
 * How far a part may be cut to fit what is left of the day: to half, and not
 * under MIN_CUT_ORDER_RAW. A part smaller than that is bought whole or not yet.
 *
 * OR TO WHAT THE DAY LEAVES BESIDE ITS WHOLE PARTS, when that alone is worth an
 * order. A day of 95 holds one part of 66 and 28 more, and no waiting ever makes
 * those 28 into half of 66: they were left over every day, for as long as the
 * limits stood.
 */
function leastPart(part: bigint, day: bigint | undefined): bigint {
  const half = part / 2n;
  let least = half > MIN_CUT_ORDER_RAW ? half : MIN_CUT_ORDER_RAW;
  const beside = day === undefined ? 0n : day % part;
  if (beside >= MIN_CUT_ORDER_RAW && beside < least) least = beside;
  return least < part ? least : part;
}

/**
 * WHO GOES FIRST, by the day.
 *
 * When the day has no room for every leg, somebody is last, and it was always
 * the same somebody. The legs come in the token registry's order, and live the
 * day is a trailing 24 hours that comes back in pieces, so the first leg took
 * nearly every piece: replayed over July to December 2026 on a first
 * permission's limits, an "equal" basket put 77% into NVDA and 5% into QQQ.
 *
 * BY THE CLOCK, NEVER BY WHAT IS HELD. "Whichever I hold least of" would send
 * every buy into a coin on its way to zero, and buy back whatever a take-profit
 * had just sold.
 *
 * One leg further each day. A basket of seven moves one more each week, or the
 * same leg would have every Saturday; with two legs that extra step gave one of
 * them two days running. No clock, no turns: the basket's own order.
 *
 * AND A LEG REFUSED TODAY GOES TO THE BACK (`Snapshot.refusedToday`), or the one
 * whose turn it is could hold up all the others until midnight with a buy that
 * is refused on every check.
 */
function inTurn<T extends { leg: BasketLeg }>(open: readonly T[], snap: Snapshot): readonly T[] {
  let order = open;
  if (open.length > 1 && snap.nowSec !== undefined) {
    const day = Math.floor(snap.nowSec / 86_400);
    const first = (day + (open.length % 7 === 0 ? Math.floor(day / open.length) : 0)) % open.length;
    order = [...open.slice(first), ...open.slice(0, first)];
  }
  const refused = snap.refusedToday;
  if (!refused?.size) return order;
  const last = ({ leg }: T) => refused.has(leg.token.toLowerCase());
  return [...order.filter((o) => !last(o)), ...order.filter(last)];
}

export function steadyBasketTick(cfg: SteadyBasketConfig, snap: Snapshot): Tick {
  if (!snap.sequencerUp) return { intents: [], why: [] };

  // ── THE DAY'S TRADE COUNT, READ BEFORE ANYTHING THAT SPENDS ONE ─────────
  //
  // The budget clamp below fixed "refused again" for the MONEY and left the
  // COUNT exactly as it was: with `maxOpsPerDay` used up and budget to spare,
  // this proposed the same legs every tick and the wall refused every one with
  // `ops-cap`. So a buy, a park and an unpark are all withheld here — each is
  // one operation, and none is an exit the wall exempts. The take-profit sell
  // is untouched: the count does not bind it, so neither may this.
  const countSpent = opsSpent(snap);
  // THE DRAWDOWN BREAKER BINDS THE BUYS, and only the buys. Tripped, the wall
  // refuses every buy and every park with `drawdown-breaker`; the take-profit
  // and the unpark bring money home, which the breaker never blocks. A held
  // coin whose balance did not read binds them the same way (entryBrake;
  // policy.ts holding-unread).
  const braked = entryBrake(snap) !== undefined;

  // A leg the key cannot sell back is never bought: nothing waits for it, and
  // nothing is kept for it.
  const buyable = cfg.legs.filter((leg) => !entryGateFor(snap.entryGates, leg.token));
  // ONE ROUND, AS THE WALL WOULD TAKE IT, not as configured: each leg is its own
  // trade under the per-trade cap. Never less than one such trade, because the
  // 24/7 fallback below spends the whole size in one go, and the legs' parts
  // round down to a little under it.
  //
  // THE SAME FIGURE pulls cash out of the vault, keeps it from going in, and
  // keeps the day's room for the next buys. With two figures the same dollars
  // went in on one check and out on the next, for a network fee each way: a
  // cushion smaller than the buy size did it all weekend, and a buy size over
  // the per-trade cap did it for good.
  const oneBuy = cfg.buyPerTickUsdg < snap.perTradeCapUsdg ? cfg.buyPerTickUsdg : snap.perTradeCapUsdg;
  const allLegs = buyable.reduce((sum, leg) => sum + wholePart(leg.weightBps, cfg.buyPerTickUsdg, snap), 0n);
  const oneRound = allLegs > oneBuy ? allLegs : oneBuy;

  // Cash can't cover a round but the vault can: pull enough back to fund the
  // next one plus the liquidity floor. Withdraw-only tick — buys resume next
  // tick once the cash has actually landed.
  if (!countSpent && snap.cashUsdg < oneRound && snap.vaultUsdg >= MIN_PARK_RAW) {
    const need = oneRound + cfg.idleFloorUsdg - snap.cashUsdg;
    const amountUsdg = need > snap.vaultUsdg ? snap.vaultUsdg : need;
    return {
      intents: [{ kind: "vault-withdraw", target: cfg.vault, amountUsdg }],
      why: [{ code: "unpark", usdgRaw: amountUsdg, needRaw: need }],
    };
  }

  const intents: TradeIntent[] = [];
  // Positionally paired with `intents` — see Tick. Pushed together, always.
  const why: (Why | null)[] = [];

  // ── LEAVING, BEFORE ENTERING ────────────────────────────────────────────
  //
  // Exits first, the same order trencher uses and for the same reason: a tick
  // that both takes a profit and opens a new leg should realise the one it can
  // measure before it spends on one it cannot. There is at most one exit per
  // tick, so a basket that has run does not liquidate itself in a single pass.
  //
  // A STALE PRICE IS NOT A GAIN. `priceStale` means the market for that leg is
  // closed, so its value is last session's number — selling against it would be
  // taking a profit measured at a price nobody is currently making. And a leg
  // with no cost on record is skipped rather than assumed free: `costUsdg` is
  // null when the ledger has no basis for it, and treating null as zero would
  // read the entire holding as profit, which is the accounting bug this
  // codebase exists downstream of.
  if (cfg.takeProfitBps && cfg.takeProfitBps > 0) {
    for (const [symbol, h] of snap.holdings) {
      if (h.priceStale) continue;
      const cost = h.costUsdg ?? null;
      if (cost === null || cost <= 0n) continue;
      if (snap.pausedTokens.has(h.token.toLowerCase())) continue;
      const gainBps = Number(((h.valueUsdg - cost) * 10_000n) / cost);
      if (gainBps < cfg.takeProfitBps) continue;
      intents.push({
        kind: "swap",
        target: cfg.swapRouter,
        sellToken: h.token,
        buyToken: cfg.usdg,
        sellAmountRaw: h.rawBalance,
        notionalUsdg: h.valueUsdg,
      });
      why.push({ code: "take-profit", symbol, gainBps, usdgRaw: h.valueUsdg, costRaw: cost });
      break;
    }
  }

  // Counted so the tick can say WHY it bought nothing. An empty intent list
  // reads identically whether the schedule declined, the feeds were stale, or
  // the cash was short — and only this function can tell them apart.
  let skippedStale = 0;
  let skippedPaused = 0;
  let skippedLocked = 0;

  // ── THE DAY'S BUDGET BINDS THE BUYS, NOT JUST THE SWEEP ──────────────────
  //
  // This loop consulted `snap.cashUsdg` and nothing else, so once the daily cap
  // was spent it proposed the same legs every tick and checkPolicy refused every
  // one. On the shipped defaults that is not an edge case, it is Tuesday:
  // `buyPerTickUsdg` 25 against a `dailyUsdg` of 50 at `tickSeconds` 60 spends
  // the entire day's budget in TWO MINUTES and then refuses for the remaining
  // 1,438 — three refusals a tick, ~4,300 a day.
  //
  // The cap is right and stays. The bug is the pairing: two files that never
  // meet ship a per-tick rate 720× the daily allowance. Making the strategy read
  // the headroom is what turns "refused again" into "the budget is spent", which
  // is a thing an owner can act on.
  //
  // It also unblocks the `Why` mechanism. `bought` goes true whenever this loop
  // pushes anything, and `bought` true means `idle` is never set — so the one
  // machine built to say why nothing happened could not fire in the commonest
  // way for nothing to happen. Proposing nothing is what lets it speak.
  //
  // The clamp only ever SHRINKS the proposal, exactly like the sweep's below.
  // Reported as `idle` at the bottom, not pushed to `why` here — `why` is what
  // the tick DID, and this is the reason it did nothing. Same treatment as
  // `all-legs-stale` and `under-one-buy`.
  const budgetToday = snap.spendHeadroomUsdg;
  const budgetSpent = budgetToday <= 0n;
  const buyBudget = cfg.buyPerTickUsdg < snap.cashUsdg ? cfg.buyPerTickUsdg : snap.cashUsdg;
  const worthARound = buyBudget > 0n && (buyBudget >= MIN_ROUND_RAW || buyBudget >= cfg.buyPerTickUsdg);
  // LESS LEFT THAN THE SMALLEST ORDER ANY LEG WOULD SEND: the day is over for
  // the buys whatever the feeds do, so they are not asked. Asked, the last half
  // cent of the day turned the reason from "too little is left" to "the feeds
  // are stale" and back each time a price aged past its limit, and every turn
  // is a new post.
  const smallest = buyable
    .map((leg) => wholePart(leg.weightBps, buyBudget, snap))
    .filter((part) => part > 0n)
    .map((part) => leastPart(part, snap.dailyCapUsdg));
  const tooLittle =
    snap.dailyCapUsdg !== undefined && worthARound && !budgetSpent && smallest.length > 0 && smallest.every((least) => budgetToday < least);

  // Every leg that could be bought on this tick, and its whole part.
  const open: { leg: BasketLeg; part: bigint }[] = [];
  if (!budgetSpent && !tooLittle && !countSpent && !braked && worthARound) {
    for (const leg of cfg.legs) {
      if (snap.pausedTokens.has(leg.token.toLowerCase())) {
        skippedPaused += 1;
        continue;
      }
      if (snap.staleFeeds.has(leg.symbol)) {
        skippedStale += 1;
        continue; // no reference price → no trade
      }
      // A LEG THE SIGNED KEY CANNOT SELL BACK is skipped, not proposed: the wall
      // refuses the buy (`no-exit`), and it refused it every tick for the life
      // of the grant. AFTER the stale and paused tests, deliberately — `shut`
      // below counts only those two, so a locked leg on a weekend is still a
      // stale leg and the 24/7 fallback still fires exactly when it did.
      if (entryGateFor(snap.entryGates, leg.token)) {
        skippedLocked += 1;
        continue;
      }
      // A leg that rounds to nothing is not a trade; `non-positive` would
      // refuse it.
      const part = wholePart(leg.weightBps, buyBudget, snap);
      if (part > 0n) open.push({ leg, part });
    }
  }

  // What this tick has asked for so far, and the trades the day has left after
  // it. A count nobody read is not a small one.
  const asked = () => intents.reduce((sum, i) => sum + (i.kind === "swap" ? i.notionalUsdg : 0n), 0n);
  const count = snap.opsHeadroom;
  const tradesLeft = () => (typeof count === "number" && Number.isFinite(count) ? count - intents.length : Infinity);

  const sold = asked();
  for (const { leg, part } of inTurn(open, snap)) {
    // CLAMP TO WHAT IS LEFT, per leg, as the legs consume it. Gating the loop
    // on `budgetToday > 0` alone would still propose a full 25 against a
    // headroom of 3 and be refused — the same dead loop, one tick later. The
    // same for the count: three buys against two trades is one refusal a tick.
    const room = budgetToday - asked();
    const legAmount = part < room ? part : room;
    if (legAmount <= 0n || tradesLeft() <= 0) break;
    // BUT NOT TO A SLIVER. What comes back of the day comes in pieces, and
    // buying each one as it came cut the orders finer every day while every
    // order paid the same gas. The leg whose turn it is waits for a piece worth
    // sending — and nobody jumps the queue, or a small leg would take them all.
    // Where the day's cap is not known, nor is whether waiting would ever end.
    if (snap.dailyCapUsdg !== undefined && legAmount < leastPart(part, snap.dailyCapUsdg)) break;
    intents.push({
      kind: "swap",
      target: cfg.swapRouter,
      sellToken: cfg.usdg,
      buyToken: leg.token,
      sellAmountRaw: legAmount,
      notionalUsdg: legAmount,
    });
    why.push({
      code: "dca-leg",
      symbol: leg.symbol,
      usdgRaw: legAmount,
      weightBps: leg.weightBps,
      legs: cfg.legs.length,
    });
  }

  // NOTHING BOUGHT, AND THE FEEDS ARE WHY.
  //
  // Only reported when the schedule genuinely wanted to buy — cash was
  // sufficient and there were legs — and every one of them was skipped. A tick
  // that bought nothing because it had no cash is a different silence with a
  // different remedy, and saying "the feeds are stale" about it would be
  // wrong. A sweep to the vault is not a buy, so this still fires beside one:
  // over a weekend that sweep is the only thing an agent does, and its owner is
  // still owed the sentence about why.
  const bought = intents.some((i) => i.kind === "swap" && i.sellToken === cfg.usdg);
  const shut =
    !bought && buyBudget > 0n && skippedStale + skippedPaused === cfg.legs.length && cfg.legs.length > 0;

  // ── THE 24/7 FALLBACK ────────────────────────────────────────────────
  //
  // ONLY WHEN NOTHING ELSE COULD HAVE TRADED. `shut` is the same condition
  // `all-legs-stale` reports: the schedule genuinely wanted to buy, there was
  // cash for it, and every single leg was skipped. So this can never displace
  // an equity buy, never fire on a short-cash tick, and never fire on a Monday.
  //
  // Stocks stay the default. This is the owner's own decision — "keep the
  // basket, add a 24/7 fallback" — and its whole safety argument is that
  // everything it can reach was already chosen twice: the symbol is in their
  // basket ("trade it") and the address is in their signature ("you may").
  // registry.ts calls that pairing deliberately not automatic, and it stays
  // that way: a coin the owner merely WATCHES is not reachable from here.
  //
  // SIZED LIKE A LEG: what the wall takes in one trade, and what is left of the
  // day. It asked for the whole buy size whatever the limits were, so on a first
  // permission's 10 USDG a trade it was refused on every check of a weekend. The
  // cash has to cover all of it, because being short of money is no reason to
  // buy a coin.
  //
  // CHOSEN BEFORE ANYTHING IS PARKED, and sent after. Chosen after, the parking
  // had left one round in the account, the coin took it, and the next check
  // fetched the same dollars back out of the vault, for a network fee each way,
  // all weekend.
  const whole = wholePart(10_000, cfg.buyPerTickUsdg, snap);
  const coinRoom = budgetToday - asked();
  const coinSize = whole < coinRoom ? whole : coinRoom;
  const coin = shut && snap.cashUsdg >= whole && tradesLeft() > 0 && coinSize >= leastPart(whole, snap.dailyCapUsdg)
    ? pickCurveBuy(cfg, snap, coinSize)
    : null;

  // A sell consumes turnover headroom but does not spend existing cash. Do not
  // count its proceeds until they settle, or reserve a full ticket for skipped legs.
  const cashSpent = intents.reduce((sum, i) => sum +
    (i.kind === "swap" && i.sellToken === cfg.usdg ? i.sellAmountRaw : 0n), 0n);
  const idleAfterBuys = snap.cashUsdg - cashSpent - (coin ? oneRound : 0n);
  // NEVER PARKED BELOW WHAT PULLS IT BACK OUT, at the top of this tick.
  const keep = cfg.idleFloorUsdg > oneRound ? cfg.idleFloorUsdg : oneRound;
  // NOR WHAT A ROUND LEAVES OVER. The legs' parts round down, so money taken out
  // of the vault for a round went back a cent or two at a time, each trip for a
  // network fee larger than what it carried.
  const leftOver = oneRound - allLegs;
  // A DEPOSIT IS AN OPERATION TOO, and the wall counts it like a buy. So one
  // goes out only while the day has a round's worth of trades left after the
  // buys: they keep first claim on the count, as they do on the money below. It
  // used to take the last ones, and the next buys were refused `ops-cap`.
  if (tradesLeft() - (coin ? 1 : 0) > Math.max(1, buyable.length) && !braked && idleAfterBuys > keep + leftOver) {
    const excess = idleAfterBuys - keep;
    // Size the sweep to what the wall will actually take. A deposit is capped at
    // the DAILY limit (policy.ts), and this tick's buys have already eaten into
    // today's budget — so proposing the whole excess on a small grant meant the
    // deposit was rejected every single tick, forever, while the cash never moved.
    // Sweep what fits now; the rest goes next tick. Nothing here loosens a cap:
    // the proposal only ever shrinks.
    //
    // ── BUYS KEEP FIRST CLAIM ON THE DAY'S BUDGET ─────────────────────────
    //
    // A vault deposit counts toward the daily spend (only withdrawals are
    // excluded), and this sweep took everything that was left — so on nine
    // agents the parked cash exactly consumed the cap, and every buy after it
    // was refused with `daily-cap` until the day rolled. The fit was exact:
    // vault 483.335 + positions 16.498 against a 500 cap. And because the sweep
    // repeats daily, those agents were capped permanently.
    //
    // Keeping one round back is enough to keep the sleeve alive, and it
    // LOOSENS NOTHING — the sweep already shrinks itself to what the wall will
    // take, and this shrinks it slightly further. The cap itself is untouched.
    const roomToday = budgetToday - asked();
    // A whole ROUND of it (`oneRound` above). This used to be the per-trade cap
    // once, 10 of a 25 round, so the parking left the buys less than half of one.
    // AND KEPT WHEN LESS THAN A ROUND IS LEFT, which is when it matters. It was
    // dropped to nothing there, on the reasoning that the buy was impossible
    // that day too; but the day comes back in pieces, and each piece was parked
    // before the next could join it.
    const headroom = roomToday > oneRound ? roomToday - oneRound : 0n;
    const amountUsdg = excess < headroom ? excess : headroom;
    // NOT DUST. This was `> 0n`, and a sub-cent excess produced a real intent
    // for an amount the sentence beside it renders as "0.00 USDG" — the wall
    // refused it, and the refusal went out as a public post reading
    // "vault-deposit 0.00 USDG". The floor is the smallest amount usdg() can
    // print as non-zero; it is a rendering floor, not a risk setting, and it
    // changes nothing about when cash above the idle floor gets parked.
    if (amountUsdg >= MIN_PARK_RAW) {
      intents.push({ kind: "vault-deposit", target: cfg.vault, amountUsdg });
      // `clamped` when the daily budget cut the sweep short. Saying 'parked the
      // idle cash' while parking part of it would leave the sentence and the
      // balance disagreeing in front of the owner.
      why.push({
        code: "park",
        usdgRaw: amountUsdg,
        floorRaw: keep,
        clamped: amountUsdg < excess,
      });
    }
  }

  if (coin) {
    intents.push(coin.intent);
    why.push(coin.why);
  }

  const boughtCurve = intents.some((i) => i.kind === "curve-trade");
  // THE OTHER SILENCE, WHICH HAD NO SENTENCE AT ALL.
  //
  // The comment above `shut` names this case exactly — "a tick that bought
  // nothing because it had no cash is a different silence with a different
  // remedy" — and then nothing ever wrote the different sentence. When cash is
  // below one tick's buy the loop above never runs, so `skippedStale` and
  // `skippedPaused` stay 0, so `shut` is false, so `all-legs-stale` cannot
  // fire; and the agent is not `no-cash` either, because only an exact zero
  // blocks the live rail. The owner sees "trading for real — every leg
  // available" beside an empty tape, forever, on stock defaults (25 USDG a
  // tick, a 50 USDG idle floor).
  //
  // Reported only when there was something it WANTED to buy — no legs
  // configured is a different fact, and the basket screen already says it.
  const short = !bought && cfg.legs.length > 0 && snap.cashUsdg < cfg.buyPerTickUsdg;
  // AND THE THIRD SILENCE, which on shipped defaults is by far the commonest.
  //
  // Ordered AHEAD of `short`, because when the budget is spent the cash test
  // says nothing useful: an agent can be flush and still forbidden to buy, and
  // "you have 900 USDG and one buy costs 25" is a baffling thing to read at that
  // moment. Behind `shut`, because a closed market is the more fundamental fact
  // — there would be nothing to buy either way.
  //
  // A LITTLE LEFT, BUT TOO LITTLE TO SEND, is the same silence: legs were open
  // and none was bought. Unless this tick sold: the room a sale takes is counted
  // cautiously here, and is there to be read again on the next one.
  const waits = sold === 0n && (tooLittle || open.length > 0);
  const spent = !bought && cfg.legs.length > 0 && (budgetSpent || waits);
  // The count's version of the same silence, ranked just behind it: when both
  // are spent both sentences are true, and the money one is the sentence owners
  // already know. Ahead of `short` for the reason `spent` is — cash is not what
  // is stopping a buy the count forbids.
  const counted = !bought && cfg.legs.length > 0 && countSpent;
  // EVERY LEG LEFT TO BUY IS ONE THE KEY CANNOT SELL BACK — every leg that was
  // not stale or paused was locked. Only reachable when the loop ran, so never
  // beside `spent` or `counted`; behind `shut`, which is the more fundamental
  // fact (a locked leg on a closed market counts as stale and never gets here);
  // and AHEAD of `short`, because adding funds would not buy a locked leg.
  const locked =
    !bought && skippedLocked > 0 && skippedStale + skippedPaused + skippedLocked === cfg.legs.length;
  // Ahead of every other silence: with the breaker tripped nothing else on
  // this list could have bought either, and this is the one that says why.
  const brake = !bought && cfg.legs.length > 0 ? entryBrake(snap) : undefined;
  const idle: Why | undefined = brake ??
    (shut && !boughtCurve
      ? {
          code: "all-legs-stale",
          legs: cfg.legs.length,
          paused: skippedPaused,
          // Which of two true sentences this becomes. Passed through rather than
          // re-derived: the snapshot decided it beside the staleness it explains.
          marketShut: snap.marketShut,
        }
      : locked
        ? { code: "legs-locked", legs: cfg.legs.length, locked: lockedLegs(snap.entryGates, cfg.legs) }
      : spent
        ? { code: "budget-spent", capRaw: cfg.buyPerTickUsdg, ...(waits ? { waits } : {}) }
        : counted
        ? { code: "ops-spent" }
        : short
        ? {
            code: "under-one-buy",
            cashRaw: snap.cashUsdg,
            needRaw: cfg.buyPerTickUsdg,
            // Named because it changes the remedy: with cash in the vault this
            // clears itself on the unpark, and without it the owner has to act.
            // What is fetched, that is: a speck in it is not (the top of this tick).
            vaultRaw: snap.vaultUsdg >= MIN_PARK_RAW ? snap.vaultUsdg : 0n,
          }
        : undefined);

  return idle ? { intents, why, idle } : { intents, why };
}

/**
 * ONE curve buy, or nothing.
 *
 * ONE, deliberately, for `amountInRaw`. The equity path splits a tick's budget
 * across weighted legs; splitting it across memecoins would be an allocation
 * policy nobody chose. The highest-conviction thing available is the
 * owner's own basket order, so this takes the first leg that clears every
 * check rather than inventing a ranking.
 *
 * EVERY REFUSAL IS SILENT HERE, and that is right: the tick still reports
 * `all-legs-stale`, which is true and is the sentence the owner needs. A second
 * sentence explaining that a fallback the owner never asked about also declined
 * would be noise on a screen that already says nothing happened.
 */
function pickCurveBuy(
  cfg: SteadyBasketConfig,
  snap: Snapshot,
  amountInRaw: bigint,
): { intent: TradeIntent; why: Why } | null {
  const curve = cfg.curve;
  if (!curve) return null;

  for (const [symbol, leg] of curve.legs) {
    const token = curve.tokens.get(symbol);
    if (!token) continue;
    if (snap.pausedTokens.has(token.toLowerCase())) continue;
    // Refused within the last hour, whatever refused it: the next coin instead.
    if (snap.refusedCoins?.has(token.toLowerCase())) continue;
    // THE CURVE VENUE'S GATE: a non-class curve trade needs both legs in the
    // signed grant, and the wall calls a miss `asset-allowlist`. `curveLegsNow`
    // already filters on the same list, so this is the same answer asked at
    // the point of the buy — the place a later change to that filter would
    // otherwise go unnoticed.
    if (entryGateFor(snap.entryGates, token, "curve")) continue;
    // NATIVE-QUOTED CURVES ARE UNREACHABLE: the adapter is non-payable and
    // every wall permission carries valueLimit 0. Same refusal proposals.ts
    // makes, for the same reason.
    if (/^0x0{40}$/i.test(leg.quoteToken)) continue;
    // Only a USDG-quoted curve is one hop from the agent's cash.
    if (leg.quoteToken.toLowerCase() !== cfg.usdg.toLowerCase()) continue;
    // A graduated curve has a pool now; buying it belongs on the swap path.
    if (curveGraduated(leg.reserves)) continue;

    // THE IMPACT CEILING, on the producer, because this is where the reserves
    // are. The executor holds only an intent, and reading them again would be a
    // second read of a market that has already moved.
    const impact = curveBuyImpactBps(leg.reserves, amountInRaw);
    if (impact !== null && impact > curve.maxImpactBps) continue;

    const quoted = curveBuyOut(leg.reserves, amountInRaw);
    if (quoted === null) continue;
    const minAmountOutRaw = curveMinOut(quoted, curve.slippageBps);
    // NO FLOOR, NO TRADE. Sizing it blind is how a fill lands at any price.
    if (minAmountOutRaw === null || minAmountOutRaw <= 0n) continue;

    return {
      intent: {
        kind: "curve-trade",
        target: leg.adapter,
        curve: leg.curve,
        assetIn: cfg.usdg,
        assetOut: token,
        amountInRaw,
        minAmountOutRaw,
        notionalUsdg: amountInRaw,
      },
      why: { code: "stale-fallback", symbol, usdgRaw: amountInRaw, legs: cfg.legs.length },
    };
  }
  return null;
}
