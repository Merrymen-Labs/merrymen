/**
 * WHICH COIN EACH WAY BUYS at a look, and which others it could have bought instead. The coin-flippers choose among
 * those (gate.ts). Pure: the same looks always give the same purchase.
 */
import { shouldEnter, TRENCHER_FAST } from "../strategies/trencher";
import { cheapestFirst, thriftRefusal } from "../thrift";
import { flip } from "./gate";
import { expects, signsOf, type Trees } from "./learner";
import { ageSec, bought, depthOf, priceOf, type Coin, type History, type Look } from "./market";
import { GROWN, LOOK_SEC, timeOf, type Rule } from "./rules";

const HOUR = 3_600, DAY = 86_400;
/** How many long looks the learning program looks back: three days. */
export const MOMENTS = 361;

export interface Scene { look: Look; coins: readonly Coin[]; history: History; trees: Trees }
export interface Pick { coin: Coin; /** Every coin that could have been bought at this look, this one among them. */ could: Coin[] }

const num = (rule: Rule, name: string): number => Number(rule.numbers[name]);
function best<T>(all: readonly T[], worth: (x: T) => number): T | null {
  let top: T | null = null, most = Number.NEGATIVE_INFINITY;
  for (const x of all) { const w = worth(x); if (w > most) { top = x; most = w; } }
  return top;
}

/** The grown-up coins of a look (rules.ts). */
export function grown({ look, coins, history }: Scene): Coin[] {
  return coins.filter((c) => {
    if (c.born === null || ageSec(c, look.n) < GROWN.minAgeSec || depthOf(look, c) < GROWN.minDepth) return false;
    const m = history.moments(c, look.n, 6);
    return !!m[5] && !!m[4] && !!m[0] && history.soldLately(c, look.n, GROWN.soldSec);
  });
}

/** What the Trencher would know of a coin, from the chain alone. */
function asTheTrencherSees(c: Coin, { look, history }: Scene) {
  const { n } = look, price = priceOf(look, c) ?? 0, hour = history.traded(c, n, HOUR), day = history.traded(c, n, DAY), now = history.traded(c, n, 2 * LOOK_SEC);
  const was = history.at(n - HOUR / LOOK_SEC), before = was && priceOf(was, c), moved = before ? Math.min(1, Math.abs(price / before - 1)) : 0;
  return {
    c, poolFee: c.fee, liquidityUsd: depthOf(look, c), ageSec: ageSec(c, n), fdv: c.supply === null ? Number.NaN : c.supply * price,
    hour: hour.buys + hour.sells, day: day.buys + day.sells, bothWays: day.buys > 0 && day.sells > 0, now: now.buys + now.sells, heat: (hour.buys + hour.sells) * (1 + moved),
  };
}
/** The coins that pass the Trencher's own checks: its list (volume, both directions, traded just now) and its entry rule. */
function forTheTrencher(rule: Rule, scene: Scene) {
  const cfg = { ...TRENCHER_FAST, minLiquidityUsd: num(rule, "minDepth"), minFdvUsd: num(rule, "minFdv"), minAgeSec: num(rule, "minAgeSec") };
  return scene.coins.filter((c) => scene.look.seen.has(c.id)).map((c) => asTheTrencherSees(c, scene)).filter((x) =>
    (x.day >= num(rule, "dayVolume") || x.hour >= num(rule, "hourVolume")) && x.bothWays && x.now > 0 &&
    shouldEnter({ symbol: "", token: x.c.token as `0x${string}`, decimals: 18, priceable: true, price8: 1n, liquidityUsd: x.liquidityUsd, fdvUsd: x.fdv, ageSec: x.ageSec }, cfg, timeOf(scene.look.n)).enter);
}

/** `held`: tokens this way holds now, which it does not buy twice. `lately`: its purchases of the last 24 hours. */
export function pick(rule: Rule, scene: Scene, held: ReadonlySet<string>, lately: number): Pick | null {
  const { look, history, trees } = scene, { n } = look, old = grown(scene), take = (coin: Coin | undefined | null, could: Coin[]): Pick | null =>
    coin && bought(look, coin, rule.stake) > 0 ? { coin, could: could.filter((c) => bought(look, c, rule.stake) > 0) } : null;

  if (rule.key === "trencher" || rule.key === "trencher-thrift") {
    const all = forTheTrencher(rule, scene), could = [...new Set([...all.map((x) => x.c), ...old])], free = all.filter((x) => !held.has(x.c.token));
    if (rule.key === "trencher") return take(best(free, (x) => x.heat)?.c, could);
    const rules = { maxPoolFee: num(rule, "maxPoolFee"), overPoolFee: num(rule, "overPoolFee"), minAgeSec: num(rule, "thriftAgeSec"), maxNetworkBps: num(rule, "networkAtMost") * 10_000, maxBuys: rule.inADay };
    const day = { bought: lately, networkUsdg: look.gas * 1e6, purchaseUsdg: rule.stake * 1e6 };
    // Its name was asked when it came onto the list.
    const called = { symbol: "", name: "" };
    return take(cheapestFirst(free, rule.stake).find((x) => thriftRefusal({ ...day, coin: { poolFee: x.poolFee, ageSec: x.ageSec, called } }, rules) === null)?.c, could);
  }

  if ((2 * look.gas) / rule.stake > num(rule, "networkAtMost")) return null;
  const free = old.filter((c) => !held.has(c.token));
  if (rule.key === "coin-flip") {
    const seed = num(rule, "seed"), now = flip(seed, 2 * n) * num(rule, "oneIn") < 1;
    return now ? take(free[Math.floor(flip(seed, 2 * n + 1) * free.length)], old) : null;
  }
  // The other two buy only what somebody traded within the last hour: a price that nobody paid has not moved.
  const last = MOMENTS - 1, lively = free.map((c) => ({ c, m: history.moments(c, n, MOMENTS) })).filter(({ m }) => [1, 2, 3, 4, 5].some((k) => m[last - k] && m[last - k]!.own !== m[last]!.own));
  if (rule.key === "sharp-fall") {
    const fell = lively.map(({ c, m }) => ({ c, hour: m[last]!.price / m[last - 5]!.price - 1, now: m[last]!.price / m[last - 1]!.price - 1 }));
    return take(best(fell.filter((x) => x.hour < -num(rule, "fellInAnHour") && x.now < -num(rule, "fellJustNow")), (x) => -x.hour)?.c, old);
  }
  const ether = (back: number) => { const was = history.at(n - back)?.ether; return was ? look.ether / was - 1 : Number.NaN; };
  const about = { etherHour: ether(HOUR / LOOK_SEC), etherDay: ether(DAY / LOOK_SEC), hourUtc: (timeOf(n) % DAY) / HOUR };
  const asked = lively.filter(({ m }) => m[last - num(rule, "knownLooks")]).map(({ c, m }) => ({ c, says: expects(trees, signsOf(m, { ...about, ageHours: ageSec(c, n) / HOUR, fee: c.fee })) }));
  return take(best(asked.filter((x) => x.says >= num(rule, "bar")), (x) => x.says)?.c, old);
}
