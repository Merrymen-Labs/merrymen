/**
 * WHAT "PATIENT" HAS TO REMEMBER between two rounds: where each of the 600 stands at an hour that is over, and the prices of
 * the nine months before it. It began as seed.json.br, made once from all prices since 2017 with the study's own engine; from
 * then on it goes on hour by hour. It is no part of the proof, so it may be written over. About four megabytes.
 */
import { readFileSync } from "node:fs";
import { brotliDecompressSync, gunzipSync, gzipSync } from "node:zlib";
import { RULES, sha } from "./rules";
import { cut, FUNDS, grownCoin, grownSix, makeTape, SHORT, WINDOW, type CoinMemory, type News, type SixMemory } from "./tape";
import { draws, fundsAfter, Walker, type Funds, type Way } from "./ways";

const P = RULES.patient;
export interface Memory { hour: number; coins: CoinMemory[]; six: SixMemory[]; funds: Funds; ways: Way[] }

/** Of the long lists of daily results eight digits are kept: they are only ever taken away again from sums that are whole. Not brotli, as the seed: it takes half a gigabyte for a moment. */
export function pack(m: Memory): Buffer {
  const short = (key: string, x: unknown) => (key === "list" ? (x as number[]).map((r) => Number(r.toPrecision(8))) : x);
  return gzipSync(JSON.stringify(m, short));
}
export const unpack = (file: Uint8Array): Memory => JSON.parse(gunzipSync(file).toString()) as Memory;
export function seed(): Memory {
  const file = readFileSync(new URL("./seed.json.br", import.meta.url));
  if (sha(file) !== P.seed) throw new Error("seed.json.br is not the file the rules name");
  return JSON.parse(brotliDecompressSync(file).toString()) as Memory;
}

/** What the average holds in a market, a share of the money, and whether the venue trades it. */
export type Wanted = Record<string, { w: number; on: boolean }>;
export const emptyNews = (): News => ({ candles: new Map(), funding: new Map(), spot: new Map() });
const DRAWS = draws();

/**
 * What the 600 hold at the round's hour: what they wanted with the prices of the hour before, as in the study. With `whole`
 * the hours that are over are remembered; while a price is missing nothing is, and next time they are gone through again
 * with the price that has come meanwhile.
 */
export async function want(m: Memory, news: readonly News[], hour: number, whole: boolean, rest: () => Promise<void> = async () => {}): Promise<{ wanted: Wanted; memory: Memory }> {
  if (m.hour > hour - 1) throw new Error("the 600 are further than that hour already");
  const C = P.coins.length, over = hour - 1;
  const coins = m.coins.map((c, j) => grownCoin(c, news[j]!, m.hour, over)), six = m.six.map((s, z) => grownSix(s, news[C + z]!, m.hour, over));
  const t = makeTape(coins, six, hour), funds: Funds[] = [m.funds], sum = new Float64Array(t.J), ways: Way[] = [];
  for (let h = m.hour + 1; h <= over; h++) funds.push(fundsAfter(t, funds.at(-1)!, h));
  for (const [q, v] of DRAWS.entries()) {
    const way = new Walker(t, v, structuredClone(m.ways[q]!));
    for (let h = m.hour + 1; h <= over; h++) { way.trade(h); way.decide(h, funds[h - m.hour]!); way.decideE(h); }
    if (whole) ways.push(structuredClone(way.z));
    way.trade(hour);
    way.held(sum);
    if (q % 20 === 0) await rest();
  }
  const wanted: Wanted = {}, o = t.at(hour);
  [...P.coins.map((c) => c[1]), ...P.six.map((c) => c[0])].forEach((name, j) => { if (sum[j] || t.on[o + j]) wanted[name] = { w: sum[j]! / DRAWS.length, on: t.on[o + j] === 1 }; });
  if (!whole) return { wanted, memory: m };
  const days = WINDOW / 24 + 1;
  return {
    wanted,
    memory: {
      hour: over, funds: funds.at(-1)!, ways,
      coins: coins.map((c) => ({ ...c, high: cut(c.high, WINDOW), low: cut(c.low, WINDOW), close: cut(c.close, WINDOW), own: c.own.filter((h) => h > over - WINDOW), funding: cut(c.funding, FUNDS), since: c.since + Math.max(0, c.dollars.length - days), dollars: cut(c.dollars, days) })),
      six: six.map((s) => ({ ...s, close: cut(s.close, SHORT), funding: cut(s.funding, SHORT) })),
    },
  };
}
