/**
 * THE FOUR QUESTIONS ABOUT A SOLANA COIN. Who can make more of it, stop it or
 * tax it stands in the coin itself, and one question to the chain reads a
 * hundred. The pool's lock is read out of the pool's own account, for the four
 * kinds of pool whose layout was checked on real ones. Whether it can be sold is
 * asked of Jupiter: ten dollars there, and the same coins back.
 */
import { getAddressEncoder, getProgramDerivedAddress, type Address } from "@solana/kit";
import type { CoinAnswer, CoinFactName } from "../../../packages/core/src/coins";
import { base58Decode, base58Encode, canonicalId, CHAINS, TOKEN_2022_PROGRAM } from "../../../packages/core/src/ids";
import * as A from "./ask";
import { Refused } from "./rpc";
import type { CoinToCheck, Said } from "./safety";
import { COMES_BACK, LOCKED } from "./safety-robinhood";

const TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", ATA_PROGRAM = "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL", USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
/** Raydium keeps the locked shares of its newer pools here. */
const RAYDIUM_LOCK = "3f7GcQFG397GAaEnv51zR6tsTVihYRydnydDD1cXekxH";
type Verdict = [CoinAnswer, string];

async function accounts(rpc: A.Service, url: string, ids: readonly string[], how: Record<string, unknown>): Promise<any[]> {
  if (!ids.length) return [];
  const a = await rpc.post(url, { jsonrpc: "2.0", id: 1, method: "getMultipleAccounts", params: [ids, how] }), got = (a.body as any)?.result?.value;
  if (!Array.isArray(got) || got.length !== ids.length) throw new Refused(`Solana answered ${a.status} without the accounts`);
  return got;
}

/** What may stand on a coin without giving anybody a hold over who has it. Everything else makes the answer "not known". */
const HARMLESS = new Set(["metadataPointer", "tokenMetadata", "groupPointer", "tokenGroup", "groupMemberPointer", "tokenGroupMember", "mintCloseAuthority", "interestBearingConfig", "scaledUiAmountConfig", "confidentialTransferMint"]);
export function mintSays(account: any): { mint: Verdict; stop: Verdict } | null {
  const i = account?.data?.parsed?.info;
  if (account?.data?.parsed?.type !== "mint" || !i || !("mintAuthority" in i) || !("freezeAuthority" in i) || (account.owner !== TOKEN_PROGRAM && account.owner !== TOKEN_2022_PROGRAM)) return null;
  const list: { extension: string; state: any }[] = Array.isArray(i.extensions) ? i.extensions : [], of = (name: string) => list.find((e) => e.extension === name)?.state, strange = list.find((e) => !HARMLESS.has(e.extension) && !["transferHook", "permanentDelegate", "defaultAccountState", "pausableConfig", "transferFeeConfig"].includes(e.extension));
  const fee = of("transferFeeConfig"), cut = Math.max(Number(fee?.newerTransferFee?.transferFeeBasisPoints ?? 0), Number(fee?.olderTransferFee?.transferFeeBasisPoints ?? 0)), hook = of("transferHook");
  const held = i.freezeAuthority ? "it can be frozen" : of("permanentDelegate")?.delegate ? "somebody can take it out of any wallet" : hook && (hook.programId || hook.authority) ? "another program decides each move" : of("pausableConfig")?.authority || of("pausableConfig")?.paused ? "all moves can be paused"
    : of("defaultAccountState")?.accountState === "frozen" ? "a new wallet begins frozen" : cut > 0 ? `${cut / 100}% is taken of each move` : fee?.transferFeeConfigAuthority ? "a fee on each move can be set" : null;
  const other: Verdict | null = strange ? ["unknown", `it carries ${String(strange.extension).slice(0, 40)}`] : null;
  return { mint: i.mintAuthority ? ["yes", "somebody holds the right to make more"] : other ?? ["no", "nobody can make more"], stop: held ? ["yes", held] : other ?? ["no", "nobody can freeze or tax it"] };
}

const key = (b: Buffer, at: number) => base58Encode(b.subarray(at, at + 32)), u128 = (b: Buffer, at: number) => b.readBigUInt64LE(at) + (b.readBigUInt64LE(at + 8) << 64n);
/** Where a pool keeps the coin that stands for a share of it, and how many of those there ever were. */
const SHARES: Record<string, { mint: number; supply: number; locker?: true }> = {
  pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA: { mint: 107, supply: 203 }, CPMMoo8L3F4NbTegBCKVNunggL7H1ZpdTHKxQB5qKP1C: { mint: 136, supply: 333, locker: true }, "675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8": { mint: 464, supply: 720 },
};
const METEORA = "cpamdpZCGKUy5JxQXB4dcpGPiikHawvSWAd6mEn1sGG", READ_BYTES = 760;
export interface PoolSays { share?: number; shares?: { mint: string; made: bigint; locker: boolean } }
export function poolSays(account: any, coin: string): PoolSays | null {
  const raw = account?.data?.[0], at = SHARES[account?.owner as string];
  if (typeof raw !== "string") return null;
  const b = Buffer.from(raw, "base64"), its = base58Decode(coin);
  if (!its || !b.includes(Buffer.from(its))) return {};
  if (at && b.length >= at.supply + 8 && b.length >= at.mint + 32) return { shares: { mint: key(b, at.mint), made: b.readBigUInt64LE(at.supply), locker: at.locker === true } };
  // Meteora writes into the pool itself how much of it can never leave.
  if (account.owner === METEORA && b.length >= 568) { const all = u128(b, 360); return all > 0n ? { share: Number((u128(b, 552) * 10_000n) / all) / 10_000 } : {}; }
  return {};
}
const ata = async (owner: string, mint: string) => { const e = getAddressEncoder(); return (await getProgramDerivedAddress({ programAddress: ATA_PROGRAM as Address, seeds: [owner, TOKEN_PROGRAM, mint].map((x) => e.encode(x as Address)) }))[0] as string; };
const NO_LOCK: Verdict = ["unknown", "no lock that we know"];

/** Mint, stop and lock, for up to a hundred coins. */
export async function checkSolana(rpc: A.Service, url: string, coins: readonly CoinToCheck[]): Promise<Said[]> {
  const out: Said[] = [], add = (id: number, fact: CoinFactName, v: Verdict, source: string) => out.push({ coinId: id, fact, answer: v[0], value: v[1], source });
  const mints = await accounts(rpc, url, coins.map((c) => c.address), { encoding: "jsonParsed" });
  coins.forEach((c, i) => { const m = mintSays(mints[i]); if (m) { add(c.id, "mint", m.mint, "the coin itself"); add(c.id, "stop", m.stop, "the coin itself"); } });
  try {
    const withPool = coins.filter((c) => canonicalId(CHAINS.solana, "account", c.pool?.address)), pools = await accounts(rpc, url, withPool.map((c) => c.pool!.address), { encoding: "base64", dataSlice: { offset: 0, length: READ_BYTES } });
    const says = withPool.map((c, i) => ({ c, p: poolSays(pools[i], c.address) })), shares = says.flatMap(({ c, p }) => (p?.shares && p.shares.made > 0n ? [{ c, ...p.shares }] : []));
    for (const { c, p } of says) if (p && !p.shares) add(c.id, "lock", p.share === undefined ? NO_LOCK : [p.share >= LOCKED ? "yes" : "no", `${Math.floor(p.share * 100)}% locked for good`], "its pool");
    for (let i = 0; i < shares.length; i += 50) {
      const part = shares.slice(i, i + 50), got = await accounts(rpc, url, [...part.map((s) => s.mint), ...(await Promise.all(part.map((s) => ata(RAYDIUM_LOCK, s.mint))))], { encoding: "jsonParsed" });
      part.forEach((s, j) => {
        const supply = got[j]?.data?.parsed?.info?.supply, kept = s.locker ? got[part.length + j]?.data?.parsed?.info?.tokenAmount?.amount ?? "0" : "0";
        if (typeof supply !== "string" || typeof kept !== "string") return;
        const free = Number(BigInt(supply) - BigInt(kept)) / Number(s.made), locked = Math.min(1, Math.max(0, 1 - free));
        // Shares in wallets may lie in a lock we do not know: that is no "no".
        add(s.c.id, "lock", locked >= LOCKED ? ["yes", `${Math.floor(locked * 100)}% ${BigInt(kept) > 0n ? "locked" : "burnt"}`] : NO_LOCK, "its pool");
      });
    }
  } catch (e) { if (!(e instanceof Refused)) throw e; }
  return out;
}

/** Ten dollars there and back. Null: Jupiter said nothing. */
export async function trySale(jupiter: A.Service, coin: string): Promise<Verdict | null> {
  const ask = async (from: string, to: string, amount: string) => {
    const a = await jupiter.get(`${A.JUPITER}/swap/v1/quote?inputMint=${from}&outputMint=${to}&amount=${amount}&slippageBps=100`), o = a.body as any;
    if (a.status === 200 && /^[1-9]\d*$/.test(String(o?.outAmount))) return String(o.outAmount);
    return a.status === 400 && /^(?:COULD_NOT_FIND_ANY_ROUTE|NO_ROUTES_FOUND|TOKEN_NOT_TRADABLE)$/.test(String(o?.errorCode)) ? "none" : null;
  };
  const got = await ask(USDC, coin, "10000000");
  if (got === null) return null;
  if (got === "none") return ["unknown", "Jupiter knows no way to buy it"];
  const back = await ask(coin, USDC, got);
  if (back === null) return null;
  if (back === "none") return ["no", "Jupiter knows no way to sell it"];
  const share = Number(back) / 10_000_000;
  return [share >= COMES_BACK ? "yes" : "no", `${Math.floor(share * 100)}% would come back`];
}
