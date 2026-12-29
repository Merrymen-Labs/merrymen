/**
 * MONEY GOES HOME WITHOUT ETH: the house pays the network fee of a withdrawal, and the SERVER decides that, never the
 * browser. The browser says only what is to be sent. Everything that somebody else's money hangs on is put in here.
 *
 * THE ORDER, because each step is under the next one's signature:
 *   1. the call, the account's next nonce and how the account is made, all worked out here from the owner we know;
 *   2. the price of gas, and the sponsor's stand-in data, so that the estimate is one of a sponsored operation;
 *   3. the gas numbers, held against our own ceiling and counted against the day, at the most they can cost;
 *   4. the sponsor's signature, over all of the above;
 *   5. in the browser, the owner's, over all of that and the sponsor's data too. Nobody can change a byte afterwards.
 *
 * AN ANSWER THAT GOT LOST COSTS NOTHING: whoever asks for the same call once more, at the same nonce, gets the operation
 * the sponsor signed the first time. Nothing is asked and nothing is counted again.
 *
 * NOTHING HERE CAN BE USED FOR ANYTHING ELSE. The sponsor signed this one operation. Its nonce is taken by the chain once,
 * so however often it is sent it runs once, and a second one made for the same nonce cannot run beside it.
 *
 * OFF WITHOUT A POLICY OF ITS OWN: the sponsor's own policy is the last limit on what is spent, so there is no paying
 * without one, and it is not the one that pays for trades.
 */
import { createPublicClient, http, keccak256, type Hex } from "viem";
import { createBundlerClient, formatUserOperationRequest, getUserOperationHash, type GetPaymasterStubDataParameters, type GetPaymasterDataParameters } from "viem/account-abstraction";
import { chainForId, ENTRYPOINT } from "@merrymen/core";
import { getGrantStore } from "@merrymen/grant-store";
import { getIdentityStore } from "@merrymen/identity-store";
import { sweepList } from "@merrymen/recover";
import { userOpGasConfig } from "../../../worker/src/gas";
import { createSponsor, SponsorRefused } from "../../../worker/src/paymaster";
import { webChainRead, webRpcFor } from "./chain-read";
import { viewAccountOf } from "./derive-account";
import { holderWalletFor } from "./holder-wallet";
import { readLastAccount } from "./last-account";
import { sponsoredShape } from "./sponsored-withdrawal-shape";
import { feeRoomLeft, paidFor, paidOp, rememberPaid, takeFee, type FeeLimits, type FeeRoom } from "./sponsored-withdrawal-store";

/** What one operation, one account (and one login) and everybody may cost in a day, in gwei: 0.0003, 0.0006 and 0.01 ETH, counted at the most an operation can cost. */
export const FEE_MOST_ONE = 300_000;
export const FEE_LIMITS: FeeLimits = { account: { ops: 3, gwei: 600_000 }, everyone: { ops: 200, gwei: 10_000_000 } };
/** The sponsor's signature is good for about this long, and nobody needs longer to sign. */
const GOOD_FOR_MS = 10 * 60_000;
/** One that was signed before is handed out again only while there is this much time left to sign it. */
const TIME_TO_SIGN_MS = 2 * 60_000;

/** Nobody pays, and why. Nothing was signed by anybody. */
export class NotPaid extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

/** The agent account we hold for this login: the one of its permission, or after a stop the one it had last. Null: we know of none. */
async function knownAccount(tenant: `0x${string}`): Promise<{ smartAccount: string; chainId: number; owner: string } | null> {
  return (await getGrantStore("spot").get(tenant)) ?? readLastAccount(tenant);
}

/**
 * The owner's own wallets, and only ones they can send on from: one they proved with a signature, and the one they sign
 * in with where that is a wallet of theirs. NOT the one Privy keeps behind an X or email sign-in: nothing in this app
 * sends coins out of that one, so money sent there would be stuck one step further on. What cannot be read throws.
 */
async function ownWallets(tenant: `0x${string}`): Promise<string[]> {
  const [identity, linked] = await Promise.all([getIdentityStore().get(tenant), holderWalletFor(tenant)]);
  return [...new Set([...(identity?.social ? [] : [tenant]), ...(linked?.source === "linked" ? [linked.address] : [])].map((a) => a.toLowerCase()))];
}

/** Why nobody pays. "account": it is not the account of this sign-in. "wallet": no wallet of theirs is known. "today": as often as it is in one day. */
export type WhyNot = "account" | "wallet" | "today";
/** Whether a withdrawal of this login's account is paid for today, and to which addresses. */
export async function paidWallets(tenant: `0x${string}`, account: string, chainId: number): Promise<{ pays: true; to: string[] } | { pays: false; why: WhyNot }> {
  const known = await knownAccount(tenant);
  if (!known || known.chainId !== chainId || known.smartAccount.toLowerCase() !== account.toLowerCase()) return { pays: false, why: "account" };
  const to = await ownWallets(tenant);
  if (!to.length) return { pays: false, why: "wallet" };
  return (await feeRoomLeft(account, tenant, FEE_LIMITS)) ? { pays: true, to } : { pays: false, why: "today" };
}

interface Ask { tenant: `0x${string}`; /** From the ticket: whoever asks signed with the key of this account. */ account: `0x${string}`; chainId: number; callData: Hex; policy: string; url: string }
/** What is being put together right now. A double click is one question with two listeners. */
const underWay = new Map<string, Promise<object>>();
/** The whole operation, paid for and not signed by its owner yet. Throws NotPaid. */
export function payWithdrawal(ask: Ask): Promise<object> {
  const key = [ask.tenant, ask.account, ask.chainId, ask.callData].join(" ").toLowerCase(), now = underWay.get(key) ?? arrange(ask).finally(() => underWay.delete(key));
  underWay.set(key, now);
  return now;
}

async function arrange(ask: Ask): Promise<object> {
  const { tenant, chainId, callData, url } = ask, mine = ask.account.toLowerCase(), known = await knownAccount(tenant);
  if (!known || known.chainId !== chainId || known.smartAccount.toLowerCase() !== mine) throw new NotPaid(403, "that is not the account of this sign-in");
  const shape = await sponsoredShape(callData, { to: new Set(await ownWallets(tenant)), coins: new Set(sweepList(chainId).map((t) => t.address.toLowerCase())) });
  if (!shape.ok) throw new NotPaid(403, `the fee is only paid for money that goes home: ${shape.why}`);

  const account = await viewAccountOf(known.owner as Hex, chainId, "spot");
  if (account.address.toLowerCase() !== mine) throw new NotPaid(503, "the account could not be worked out just now");
  const chain = chainForId(chainId), entryPointAddress = ENTRYPOINT.v07 as Hex, bundlerClient = createBundlerClient({ chain, transport: http(url, { timeout: 20_000, retryCount: 1 }) });
  // Key nought is the owner's own, the one every withdrawal uses: two of them can never both be waiting.
  const [nonce, { factory, factoryData }] = await Promise.all([account.getNonce({ key: 0n }), account.getFactoryArgs()]);
  // The account may have been made in the meantime, by a trade: then an operation that makes it cannot run any more.
  const same = `${nonce} ${keccak256(callData)}`, before = await paidFor(mine, same, Date.now() + TIME_TO_SIGN_MS);
  if (before && "factory" in before === !!factory) return before;
  const fees = await userOpGasConfig(createPublicClient({ chain, transport: webChainRead(webRpcFor(chainId)) }), url).estimateFeesPerGas({ bundlerClient });
  const op = { sender: account.address, nonce, ...(factory && factoryData ? { factory, factoryData } : {}), callData, ...fees };
  const signature = await account.getStubSignature(op as never), sponsor = createSponsor({ url, policyId: ask.policy }), about = { chainId, entryPointAddress, context: sponsor.paymasterContext };

  const { paymaster, paymasterData, ...stub } = (await sponsor.paymaster.getPaymasterStubData({ ...op, signature, ...about } as unknown as GetPaymasterStubDataParameters)) as Paying;
  // Asked with nothing in them, as the SDK does. The sponsor's own two numbers, where it names them, go before the estimate's.
  const none = { callGasLimit: 0n, verificationGasLimit: 0n, preVerificationGas: 0n, paymasterVerificationGasLimit: 0n, paymasterPostOpGasLimit: 0n };
  const { callGasLimit, verificationGasLimit, preVerificationGas, ...seen } = await bundlerClient.estimateUserOperationGas({ ...op, signature, ...none, paymaster, paymasterData, entryPointAddress } as never);
  const paymasterVerificationGasLimit = stub.paymasterVerificationGasLimit ?? seen.paymasterVerificationGasLimit ?? 0n, paymasterPostOpGasLimit = stub.paymasterPostOpGasLimit ?? seen.paymasterPostOpGasLimit ?? 0n, theirs = { paymasterVerificationGasLimit, paymasterPostOpGasLimit };
  const gas = { callGasLimit, verificationGasLimit, preVerificationGas }, most = (callGasLimit + verificationGasLimit + preVerificationGas + paymasterVerificationGasLimit + paymasterPostOpGasLimit) * fees.maxFeePerGas;
  const gwei = Number((most + 999_999_999n) / 1_000_000_000n);
  if (gwei < 1 || gwei > FEE_MOST_ONE) throw new NotPaid(503, "the network costs too much just now");

  const turn = await takeFee(mine, tenant, gwei, FEE_LIMITS);
  if (!turn.ok) {
    if (turn.full === "everyone") console.error("[withdraw-fee] EVERYBODY'S DAY IS FULL: no withdrawal is paid for until midnight UTC");
    throw new NotPaid(429, turn.full === "account" ? "the fee was paid for this account as often as it is in one day" : "today's fees are used up");
  }
  let whole;
  try {
    const last = (await sponsor.paymaster.getPaymasterData({ ...op, signature, ...gas, paymaster, paymasterData, ...theirs, ...about } as unknown as GetPaymasterDataParameters)) as Paying;
    // The number that was counted is the number that is signed.
    if ((last.paymasterVerificationGasLimit ?? paymasterVerificationGasLimit) !== paymasterVerificationGasLimit || (last.paymasterPostOpGasLimit ?? paymasterPostOpGasLimit) !== paymasterPostOpGasLimit) throw new NotPaid(503, "the sponsor changed what it asks for");
    if (!/^0x[0-9a-f]{40}$/i.test(last.paymaster ?? "") || /^0x0{40}$/.test(last.paymaster!) || !/^0x([0-9a-f]{2})+$/i.test(last.paymasterData ?? "")) throw new NotPaid(503, "the sponsor gave no signature");
    whole = { ...op, ...gas, paymaster: last.paymaster!, paymasterData: last.paymasterData!, ...theirs };
  } catch (e) {
    // Whatever it may have signed got no further than this line, so nobody can send it and nobody pays for it.
    await turn.giveBack().catch(() => console.warn("[withdraw-fee] a turn that was not used stays counted"));
    throw e;
  }
  const out = formatUserOperationRequest(whole as never) as object;
  await rememberPaid({ hash: hashOf(whole, chainId), account: mine, ask: same, op: out, until: Date.now() + GOOD_FOR_MS });
  tell(mine, gwei, turn.all);
  return out;
}

/** One line for whoever pays the bill, and a warning once a day when half of it is gone. */
function tell(account: string, gwei: number, all: FeeRoom): void {
  const most = FEE_LIMITS.everyone, half = (r: FeeRoom) => r.ops * 2 >= most.ops || r.gwei * 2 >= most.gwei, today = `${all.ops} of ${most.ops} operations and ${all.gwei} of ${most.gwei} gwei today`;
  console.log(`[withdraw-fee] signed for ${shortly(account)}, ${gwei} gwei at most; everybody: ${today}`);
  if (half(all) && !half({ ops: all.ops - 1, gwei: all.gwei - gwei })) console.warn(`[withdraw-fee] HALF OF EVERYBODY'S DAY IS GONE: ${today}`);
}
export const shortly = (account: string): string => `${account.slice(0, 6)}…${account.slice(-4)}`;
interface Paying { paymaster?: Hex; paymasterData?: Hex; paymasterVerificationGasLimit?: bigint; paymasterPostOpGasLimit?: bigint }

const hashOf = (userOperation: object, chainId: number): Hex => getUserOperationHash({ userOperation: userOperation as never, chainId, entryPointAddress: ENTRYPOINT.v07 as Hex, entryPointVersion: "0.7" });

const HEX = ["callData", "factory", "factoryData", "paymaster", "paymasterData", "sender", "signature"], NUMBERS = ["nonce", "callGasLimit", "verificationGasLimit", "preVerificationGas", "maxFeePerGas", "maxPriorityFeePerGas", "paymasterVerificationGasLimit", "paymasterPostOpGasLimit"];

/**
 * Is this signed operation one the house promised to pay for, to the byte? Worked out from what would be forwarded, and
 * an operation with a field that its hash does not hold is not one of them.
 */
export async function promised(op: Record<string, unknown>, account: string, chainId: number): Promise<{ hash: Hex; sent: boolean } | null> {
  const read: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(op)) {
    if (typeof v !== "string" || !/^0x[0-9a-f]*$/i.test(v)) return null;
    if (HEX.includes(k)) read[k] = v;
    else if (NUMBERS.includes(k) && v.length > 2) read[k] = BigInt(v);
    else return null;
  }
  if (["sender", "callData", "signature", "paymaster", "paymasterData", ...NUMBERS].some((k) => read[k] === undefined) || !read.factory !== !read.factoryData) return null;
  let hash: Hex;
  try { hash = hashOf(read, chainId); } catch { return null; }
  const known = await paidOp(hash, account);
  return known ? { hash, sent: known === "sent" } : null;
}

/** For a person, without the machinery. The sponsor's own words can name its address and key, so they stay in the log. */
export const whyNotPaid = (e: unknown): { status: number; error: string } =>
  e instanceof NotPaid ? { status: e.status, error: e.message } : { status: 503, error: e instanceof SponsorRefused ? "the sponsor would not pay this time" : "the fee could not be arranged just now" };
