/**
 * The reads behind "can my agent buy this coin?": the owner's own permission
 * and settings, the agent's row and its reasons for being quiet, and the
 * market the dashboard already shares. can-buy.ts makes the sentence.
 *
 * One market read for all the coins asked about, and never a wait for it: the
 * coin index can take many seconds when nobody has asked for a while. What has
 * not answered by then counts as unread, and the read goes on for the next asker.
 *
 * Throws when the permission, the settings or the ledger could not be read.
 * Without the settings an owner's own coins are unknown, and "you haven't
 * allowed me" would be said about a coin they allowed.
 */
import { canBuy, type CanBuy } from "../can-buy";
import { withReadDb } from "../ledger";
import type { OwnAgent } from "../own-agent";
import { readAgentRow } from "./agent-status";
import { judgeEligibility, modeOf } from "./eligibility";
import { localTokenFacts, marketReaders, ownerTokens, readTokenFacts, stockOf, type TokenFacts } from "./market-intel";
import { reasonsOf } from "./why-quiet";

const MARKET_WAIT_MS = 4_000;
const MAINNET = 4663;

/** One answer per address, by the address in lower case. */
export async function readCanBuy(agent: OwnAgent, addresses: readonly string[], now: number): Promise<Record<string, CanBuy>> {
  const { grant, settings } = agent;
  if (!settings) throw new Error("the settings could not be read");
  const account = grant?.smartAccount ?? null;
  const [facts, own] = await Promise.all([
    factsOf(addresses, grant?.chainId ?? MAINNET, ownerTokens(settings.customTokens)),
    withReadDb(async (db) => ({
      // Energy holds back what the agent starts by itself, never an order its owner gives.
      reasons: await reasonsOf(db, agent, { energySpent: false, now }),
      row: db && account ? await readAgentRow(db, account) : null,
    }), "spot"),
  ]);
  const signed = {
    account, chainId: grant?.chainId ?? null, expiresAt: grant?.expiresAt ?? null,
    features: grant?.grantFeatures ?? [], grantTokens: (grant?.grantTokens ?? []).map((t) => t.toLowerCase()),
  };
  return Object.fromEntries(facts.map((f) => {
    const view = judgeEligibility({ address: f.address, agent: signed, settings, facts: f, mode: modeOf(own.row?.mode), liveBlocker: own.row?.live_blocker ?? null, now });
    return [f.address, canBuy(view, own.reasons, f.row, agent.poolFloorUsdg)];
  }));
}

/** Every market read here is about mainnet, so for an agent elsewhere only names and lists are used. */
async function factsOf(addresses: readonly string[], chainId: number, customTokens: ReturnType<typeof ownerTokens>): Promise<TokenFacts[]> {
  if (chainId !== MAINNET) return addresses.map((a) => localTokenFacts(a, customTokens));
  const shared = marketReaders();
  const pools = inTime(shared.pools());
  const stocks = addresses.some(stockOf) ? inTime(shared.stocks()) : null;
  const readers = { ...shared, pools: () => pools, stocks: () => stocks ?? shared.stocks() };
  return Promise.all(addresses.map((a) => readTokenFacts(a, { readers, customTokens, stockMarket: true })));
}

function inTime<T>(read: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, refuse) => {
    timer = setTimeout(() => refuse(new Error("the market did not answer in time")), MARKET_WAIT_MS);
  });
  const answer = Promise.race([read, late]).finally(() => clearTimeout(timer));
  // It may fail before anybody waits for it.
  answer.catch(() => {});
  return answer;
}
