/**
 * The reads behind "can my agent buy this coin?": the owner's own permission
 * and settings, the agent's row and its reasons for being quiet, and the
 * market the dashboard already shares. can-buy.ts makes the sentence.
 *
 * One market read for all the coins asked about, and never a wait for it: the
 * coin index can take many seconds when nobody has asked for a while. What has
 * not answered by then counts as unread, and the read goes on for the next asker.
 *
 * A coin that could be put on the owner's list also gets what the list needs,
 * its ticker and decimals from its own contract. They are asked for while the
 * market is still answering, waited for two seconds at most, and when they do
 * not come no other coin loses its answer.
 *
 * What agents can buy a coin through is the coin finder's to say. Where there is
 * none, or it does not answer in time, nothing is known and nothing is said.
 *
 * Throws when the permission, the settings or the ledger could not be read,
 * and when the ledger says nothing at all: only the market may take its time.
 * Without the settings an owner's own coins are unknown, and "you haven't
 * allowed me" would be said about a coin they allowed.
 */
import { canBuy, putsOnList, type CanBuy, type WayIn } from "../can-buy";
import { waysInOf } from "../coins";
import { withReadDb } from "../ledger";
import type { OwnAgent } from "../own-agent";
import { perRouteLimiter } from "../route-guard";
import { identityIsKnown, identityOf, type TokenIdentity } from "../token-identity";
import { PART_MS, tooLate, whileItAnswers } from "../within";
import { readAgentRow } from "./agent-status";
import { judgeEligibility, modeOf } from "./eligibility";
import { impersonates, localTokenFacts, marketReaders, ownerTokens, readTokenFacts, stockOf, trustedTickers, type TokenFacts } from "./market-intel";
import { reasonsOf } from "./why-quiet";

const MARKET_WAIT_MS = 4_000;
const NAME_WAIT_MS = 2_000;
const WAY_WAIT_MS = 2_000;
const MAINNET = 4663;
/**
 * New coins read from the chain for one owner in a minute: two full questions.
 * The chain's reads are shared with every agent, so nobody can use them up by
 * asking about addresses. A coin that was read before costs nothing.
 */
const newNames = perRouteLimiter(40);

/** One answer per address, by the address in lower case. */
export async function readCanBuy(agent: OwnAgent, addresses: readonly string[], now: number): Promise<Record<string, CanBuy>> {
  const { grant, settings } = agent;
  if (!settings) throw new Error("the settings could not be read");
  const account = grant?.smartAccount ?? null;
  const chainId = grant?.chainId ?? MAINNET;
  const ownList = ownerTokens(settings.customTokens);
  const market = factsOf(addresses, chainId, ownList);
  // It may fail before anybody waits for it.
  market.catch(() => {});
  const looked = chainId === MAINNET ? waysInTime(addresses) : null;
  const own = await whileItAnswers(PART_MS, withReadDb(async (db) => ({
    // Energy holds back what the agent starts by itself, never an order its owner gives.
    reasons: await reasonsOf(db, agent, { energySpent: false, now }),
    row: db && account ? await readAgentRow(db, account) : null,
  }), "spot"), tooLate);
  const signed = {
    account, chainId: grant?.chainId ?? null, expiresAt: grant?.expiresAt ?? null,
    features: grant?.grantFeatures ?? [], grantTokens: (grant?.grantTokens ?? []).map((t) => t.toLowerCase()),
  };
  const ways = await looked;
  const judge = (f: TokenFacts, nameIsTaken = false): CanBuy => {
    const view = judgeEligibility({
      address: f.address, agent: signed, settings, facts: f, mode: modeOf(own.row?.mode), liveBlocker: own.row?.live_blocker ?? null, now,
    });
    if (nameIsTaken) view.flags.push("impersonates_trusted_ticker");
    return canBuy(view, own.reasons, f.row, agent.poolFloorUsdg, ways?.get(f.address));
  };

  // Whether a coin is on the list needs no market, so its name is asked for before the market has answered.
  // The names are read on the main network, so an agent elsewhere gets none.
  const nameless = chainId === MAINNET ? addresses.filter((a) => putsOnList(judge(localTokenFacts(a, ownList)).fix)) : [];
  const names = new Map(nameless.map((a) => [a, nameOf(a, agent.asker)]));
  const taken = trustedTickers(ownList);
  const answers = (await market).map(async (f): Promise<[string, CanBuy]> => {
    const answer = judge(f);
    if (!putsOnList(answer.fix)) return [f.address, answer];
    const token = (await names.get(f.address)) ?? null;
    // The coin index may not have known it, and the coin's own contract says it: this name is another coin's.
    if (token && impersonates(f.address, token.symbol, taken)) return [f.address, judge(f, true)];
    return [f.address, { ...answer, token }];
  });
  return Object.fromEntries(await Promise.all(answers));
}

/** What agents can buy each coin through, as far as that is known in time. */
export const waysInTime = (addresses: readonly string[]): Promise<Map<string, WayIn | null>> =>
  inTime(waysInOf(addresses), WAY_WAIT_MS).catch(() => new Map<string, WayIn | null>());

/** What the coin calls itself. Null: it did not answer in time or not at all, or this owner asked for too many new ones. */
async function nameOf(address: string, asker: string): Promise<TokenIdentity | null> {
  if (!identityIsKnown(address) && !newNames(asker).ok) return null;
  return inTime(identityOf(address as `0x${string}`), NAME_WAIT_MS).catch(() => null);
}

/** Every market read here is about mainnet, so for an agent elsewhere only names and lists are used. */
async function factsOf(addresses: readonly string[], chainId: number, customTokens: ReturnType<typeof ownerTokens>): Promise<TokenFacts[]> {
  if (chainId !== MAINNET) return addresses.map((a) => localTokenFacts(a, customTokens));
  const shared = marketReaders();
  const pools = inTime(shared.pools(), MARKET_WAIT_MS);
  const stocks = addresses.some(stockOf) ? inTime(shared.stocks(), MARKET_WAIT_MS) : null;
  const readers = { ...shared, pools: () => pools, stocks: () => stocks ?? shared.stocks() };
  return Promise.all(addresses.map((a) => readTokenFacts(a, { readers, customTokens, stockMarket: true })));
}

function inTime<T>(read: Promise<T>, waitMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, refuse) => {
    timer = setTimeout(() => refuse(new Error("it did not answer in time")), waitMs);
  });
  const answer = Promise.race([read, late]).finally(() => clearTimeout(timer));
  // It may fail before anybody waits for it.
  answer.catch(() => {});
  return answer;
}
