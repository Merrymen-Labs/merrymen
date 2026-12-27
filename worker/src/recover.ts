/**
 * Fund recovery — sweep an agent's smart account back to a wallet you control,
 * signed by the OWNER key (the account's sudo validator), NOT the session key.
 *
 * Why this exists: the address you funded is an ERC-4337 (ZeroDev Kernel) smart
 * account — a counterfactual contract, not a plain EOA. Its owner private key
 * derives a DIFFERENT address, so importing that key into MetaMask shows an
 * empty wallet while the funds sit in the smart account. And after a kill switch
 * the session key is gone. The one thing that always works: rebuild the account
 * from the owner key as the sudo signer and have IT move the money out.
 *
 * The sudo validator has no session-key policies attached, so recovery is not
 * bound by the per-trade / daily caps — it can move the whole balance in one op.
 * The account pays its own gas from its native ETH. A caller can bring somebody
 * who pays for the last step instead (`sponsor`): that one is asked first. When the
 * answer is no the caller is told so, and whether the account's own ETH can pay. Nothing here transmits the key: it signs one UserOp
 * locally and only the signed op reaches the bundler.
 */

import { classSweepCandidates, findClassVaults, planClassSweep, readClassHoldings } from "./class-recovery";
import { readNewCoinVault, type NewCoinVaultAt } from "./new-coin-vault-recovery";
import { readClassLog } from "./venues/class-log";
import {
  BaseError,
  createPublicClient,
  encodeFunctionData,
  erc20Abi,
  formatUnits,
  http,
  parseAbi,
  type Address,
  type Chain,
  type Hex,
  type PublicClient,
} from "viem";
import { privateKeyToAccount, toAccount } from "viem/accounts";
import type { LocalAccount } from "viem";
import { createKernelAccount, createKernelAccountClient } from "@zerodev/sdk";
import { KERNEL_V3_3, getEntryPoint } from "@zerodev/sdk/constants";
import { signerToEcdsaValidator } from "@zerodev/ecdsa-validator";
import { accountIndexForPurpose, type GrantPurpose, assertDerivedAccount } from "../../packages/core/src/index";
import {
  CASH,
  MERRYMEN_TOKEN,
  MORPHO,
  STOCK_TOKENS,
  TRENCHER_VAULT_ABI,
  USDG_DECIMALS,
  energyReserveTokens,
  isValidCustomToken,
  shortAddress,
} from "../../packages/core/src/index";
import { userOpGasConfig } from "./gas";
import { errorText } from "./redact-urls";

/** Shares are an ERC-4626 position: priced, never counted. Same reads snapshot.ts uses. */
const VAULT_READS = parseAbi(["function convertToAssets(uint256 shares) view returns (uint256)"]);

/** The vault's unconditional exit. No recipient, no amount: one destination, fixed at construction. */
const CLASS_VAULT_SWEEP = parseAbi(["function sweep(address token) returns (uint256)"]);

/**
 * The vault owner, read to prove the account can actually sweep it.
 *
 * A PonsClassVault is owned by the SMART ACCOUNT, not by the human — measured
 * on chain, and it is why recovery must arrive as a UserOp. Checking it before
 * signing turns a NotOwner() revert into a refusal that costs nothing.
 */
const CLASS_VAULT_OWNER = parseAbi(["function owner() view returns (address)"]);

/** What the vault for new coins writes down when it gives a coin back to the account (contracts, TrencherVault.recover). */
const RECOVERED = parseAbi(["event Recovered(address indexed token, uint256 amount)"])[0];
/** So many blocks are read in one question, about 12 days: as much as the public address answers at once. */
const GAVE_BACK_BLOCKS = 10_000_000n;
/** And so many questions are asked, about 110 days: a coin does not lose its name again because its owner came back late. */
const GAVE_BACK_QUESTIONS = 9n;
const GAVE_BACK = "what the vault for new coins gave back";

/**
 * How far back recovery reads a vault's history. ~7 days at 0.101 s/block.
 *
 * Bounded because an owner running this is waiting at a prompt. A holding older
 * than the window is NOT lost — it is simply absent from the enumeration, which
 * is why `classNote` says the list may be short rather than implying it is
 * complete.
 */
const CLASS_RECOVERY_LOOKBACK = 6_000_000n;

/** How many tokens one operation moves. A longer one runs out of gas and moves nothing at all. */
const MOST_LEGS = 60;
/** And how many a vault gives back at once: each is a call into the vault and one into the token. */
const MOST_BACK = 20;
const NO_DECIMALS = "held, but the token would not state its decimals, so this is its raw count. It sweeps regardless.";

export interface TokenBalance {
  symbol: string;
  address: Address;
  raw: bigint;
  decimals: number;
  /**
   * Human-readable amount, for display only. "unknown" when the holding is
   * real but not expressible — see the vault leg, where the share count is
   * meaningless and the USDG value could not be read. "<n> raw units" when the
   * count is exact but the token will not state its decimals.
   */
  amount: string;
  /** Extra context for the owner when the number needs it. */
  note?: string;
}

export interface RecoverPlan {
  smartAccount: Address;
  ownerAddress: Address;
  /** Every token the account holds with a non-zero balance. */
  balances: TokenBalance[];
  gasWei: bigint;
  /**
   * What the ETH leg WOULD move, and what would stay to pay for the move.
   *
   * A forecast, from the same `nativeSweep` the sweep itself uses — so the
   * confirmation can name the ETH instead of listing only the tokens. Zero
   * recoverable when the gas price could not be read, which also puts
   * "gas price" in `unreadable`: a disclosure must not promise ETH it cannot
   * price. The settled figures are `nativeSweptWei` on the result.
   */
  nativeRecoverableWei: bigint;
  nativeReserveWei: bigint;
  /**
   * What could not be READ — distinct from what is not held.
   *
   * A recovery that reports "this account is empty" because an RPC blinked is
   * how someone concludes their money is gone. Absence and ignorance are
   * different facts and this is where they are kept apart; `unreadable` being
   * non-empty means the plan is incomplete, not that the account is.
   */
  unreadable: string[];
  /**
   * What the CLASS VAULT holds, which the account itself does not.
   *
   * A separate field because it is a separate contract and a separate
   * operation: `sweep` moves a token from the vault to the account, and only
   * then can the ordinary transfer batch reach it. Reported here so an owner
   * can SEE it before deciding — `recover-cli` used to say "this account is
   * empty" about an owner whose whole book was class tokens.
   */
  classVault: Address | null;
  classHoldings: { token: Address; symbol: string; raw: bigint; amount: string; decimals: number }[];
  /**
   * Why the class list may be short. Null when it is complete.
   *
   * The class book is reconstructed from the vault's own ClassBuy logs, which
   * is the only source that works with no database and no worker — and a log
   * scan can be refused. An incomplete list must say so, for the same reason
   * `unreadable` exists.
   */
  classNote: string | null;
  /**
   * EVERY vault this account could have, because after v2 there are two.
   *
   * `classVault` above is still the PRIMARY one and every existing reader keeps
   * working through it — with one factory pinned there is exactly one candidate
   * and the two agree exactly, which is the state on this chain today.
   *
   * The second one is not hypothetical and the timing is the point. When an
   * owner re-signs onto a v2 factory their v1 vault stops being reachable by the
   * session key, so recovery becomes the only way left to whatever is still
   * sitting in it. A recovery that looks in one place reports "nothing found"
   * over a real balance.
   *
   * THE SWEEP TARGET TRAVELS WITH THE HOLDING. `sweep(token)` is a call ON a
   * vault, so a plural book needs a plural target — and the batch is atomic, so
   * two vaults cannot share one operation without a dead one taking the live one
   * down with it.
   */
  classVaults: {
    vault: Address;
    /** 1, 2, or null when the factory is in neither pinned table. Never guessed. */
    version: 1 | 2 | null;
    holdings: { token: Address; symbol: string; raw: bigint; amount: string; decimals: number }[];
    note: string | null;
  }[];
  /**
   * WHAT LIES IN THE VAULT FOR NEW COINS, when the caller said where to look
   * (`newCoinVault` of planRecovery); absent when nobody asked. It is a third
   * place, neither the account nor the class vault, and `recoverFunds` brings
   * it into the account first. `vault` is null when it could not be found out,
   * and `note` says what the list may be missing.
   */
  newCoinVault?: { vault: Address | null; holdings: TokenBalance[]; note: string | null; /** The coins there whose balance did not come back. */ unread?: Address[] } | null;
}

export interface RecoverResult extends RecoverPlan {
  /** null when there was nothing to sweep. */
  txHash: `0x${string}` | null;
  to: Address;
  /** Held, but left behind — with the reason. Never silent. */
  skipped: { symbol: string; reason: string }[];
  /**
   * Native ETH actually swept, in wei. Reported separately from `balances`
   * because it is not a token transfer and cannot be swept in full — the
   * account pays this very operation's gas out of the same balance, so a
   * reserve stays behind on purpose.
   */
  nativeSweptWei: bigint;
  /** What was deliberately left to cover gas, in wei. */
  nativeReservedWei: bigint;
}

/**
 * What EVERY agent can hold without the owner configuring anything.
 *
 * The vault leg is not optional and its absence was the worst of this: the
 * idle-cash sweep parks most of the float in Morpho on the FIRST tick, so an
 * agent doing exactly what it is designed to do holds almost nothing else — and
 * recovery reported it as an empty account.
 *
 * Vault shares are a plain transferable ERC-20, so they move with the same
 * transfer() as anything else and the owner redeems them at leisure. Their
 * decimals are deliberately NOT guessed at 18: nothing in this repo establishes
 * them, and snapshot.ts goes through convertToAssets precisely to avoid the
 * question. The amount an owner confirms a sweep against must not be a number
 * we made up, so the vault row is priced in USDG instead (see planRecovery).
 *
 * $MERRYMEN IS SWEPT TOO, BUT ONLY WHERE IT EXISTS — see `reserveRows`.
 */
interface SweepToken {
  symbol: string;
  address: Address;
  decimals: number;
  /**
   * True for an owner token known only by its ADDRESS, whose `decimals` is then
   * a placeholder. The transfer never reads it — it moves `raw` — but the amount
   * the owner confirms against does, so `planRecovery` reads the real figure on
   * chain rather than formatting at a number nothing established.
   */
  decimalsUnknown?: true;
}

const BUILTIN_SWEEPABLE: SweepToken[] = [
  { symbol: "USDG", address: CASH.USDG as Address, decimals: USDG_DECIMALS },
  ...STOCK_TOKENS.map((t) => ({ symbol: t.symbol, address: t.address as Address, decimals: 18 })),
  { symbol: "vault", address: MORPHO.steakhouseUsdgVault as Address, decimals: USDG_DECIMALS },
];

/**
 * The energy reserve's row(s) on THIS chain — none where it is not deployed.
 *
 * The reserve is the agent's energy: bought into the account on the owner's
 * say-so, and deliberately never watched, never a position and never on any
 * token list the owner configures — so without this row the one command that
 * exists to get money out would leave it behind. A sweep of it moves no USDG,
 * so no capital flow is written, which is right: the reserve left the trading
 * book when it was bought.
 *
 * PER CHAIN, FROM `energyReserveTokens`, never a mainnet constant everywhere.
 * An unconditional row on testnet read `absent` (the mainnet address has no
 * code there) and, worse, TOOK THE NAME: an owner whose own custom token was
 * their testnet "MERRYMEN" had it dropped from the sweep as a symbol collision,
 * and was told nothing was left while it sat in the account. The reserve IS
 * $MERRYMEN wherever it is listed, so its label and decimals are the token's.
 */
function reserveRows(chainId: number): SweepToken[] {
  return energyReserveTokens(chainId).map((address) => ({
    symbol: MERRYMEN_TOKEN.symbol,
    address: address as Address,
    decimals: MERRYMEN_TOKEN.decimals,
  }));
}

/**
 * The builtin set for this chain plus whatever the owner added themselves.
 *
 * Recovery is the escape hatch, and it swept a list frozen at ship time — so
 * the exact tokens an owner chose, and every quarantined scout position (an
 * owner-added ERC-20 by definition), were stranded by the one command that
 * exists to get money out. The wall has nothing to do with it: this path signs
 * with the sudo validator and can move any ERC-20 the account holds.
 *
 * AN ADDRESS IS A TOKEN; A SYMBOL IS A LABEL. Same address as a row already
 * here → the same token, already swept, so it is skipped. Same SYMBOL at a
 * different address → a different token, and it is swept: dropping it would
 * strand the owner's money on the one path that exists to rescue it, which is
 * what a builtin $MERRYMEN row did to every other token called MERRYMEN. What
 * symbol-dedupe was protecting still holds: no two rows carry the same label.
 * The first row keeps the bare symbol — builtins come first, so the curated
 * address always does — and a later one is labelled with its address, so the
 * confirmation never shows two identical-looking "AAPL" rows on the one screen
 * where the owner is agreeing to move real money.
 *
 * Shape is re-validated here rather than trusted, because a caller reads
 * settings.json off disk directly. That is also why the parameter is `unknown`
 * rather than CustomToken: isValidCustomToken is a type guard over unknown, and
 * demanding a typed value here would only push a cast onto callers holding data
 * they have not checked — which is how an unvalidated address reaches an atomic
 * sweep of someone's whole account.
 *
 * AN ADDRESS WITH NO NAME IS NOT MALFORMED. The browser and the phone recover
 * signed out, so the only token list they hold is the grant's `grantTokens` —
 * addresses, nothing else — and they pass each as `{ address, symbol: "" }`.
 * isValidCustomToken refuses an empty symbol, which is right for settings,
 * where a ticker is required; here it silently dropped every owner-added token
 * from those sweeps and left it in the account. So an address-only entry is
 * accepted, with its address checked exactly as strictly as any other.
 *
 * It is labelled BY ADDRESS, never by a symbol read off the token: a contract
 * chooses its own `symbol()`, so a name the owner never typed — "USDG", say —
 * would lend a stranger's token the look of a curated one on the screen where
 * they agree to move money. A short address cannot collide with a ticker (the
 * `…` is outside the ticker alphabet); if two share one, the later gets its
 * full address — the same last resort a named collision takes.
 *
 * `chainId` IS REQUIRED: a caller that forgot it would silently never sweep
 * the reserve on mainnet, or sweep a codeless one elsewhere.
 */
export function sweepList(chainId: number, extra: readonly unknown[] = []): SweepToken[] {
  const out = [...BUILTIN_SWEEPABLE, ...reserveRows(chainId)];
  const floor = out.length;
  const addresses = new Set(out.map((t) => t.address.toLowerCase()));
  const labels = new Set(out.map((t) => t.symbol.toUpperCase()));
  for (const t of extra) {
    const named = isValidCustomToken(t);
    if (!named && !isAddressOnly(t)) continue;
    const addr = t.address.toLowerCase();
    if (addresses.has(addr)) continue;
    // A shortened address can itself repeat; the full one cannot.
    const short = shortAddress(addr);
    const candidates = named ? [t.symbol, `${t.symbol} (${short})`, `${t.symbol} (${addr})`] : [short, addr];
    const symbol = candidates.find((c) => !labels.has(c.toUpperCase())) ?? candidates[candidates.length - 1]!;
    addresses.add(addr);
    labels.add(symbol.toUpperCase());
    out.push(
      named
        ? { symbol, address: t.address as Address, decimals: t.decimals }
        : { symbol, address: t.address, decimals: 18, decimalsUnknown: true },
    );
    // Every row costs a read. How many of them ONE operation carries is
    // another question, answered where it is built (MOST_LEGS).
    if (out.length >= floor + 200) break;
  }
  return out;
}

/** `{ address, symbol: "" }` (or no symbol at all), with a well-formed address. */
function isAddressOnly(t: unknown): t is { address: Address } {
  if (!t || typeof t !== "object") return false;
  const c = t as { symbol?: unknown; address?: unknown };
  return (
    (c.symbol === undefined || c.symbol === "") &&
    typeof c.address === "string" &&
    /^0x[0-9a-fA-F]{40}$/.test(c.address)
  );
}

export type BalanceOutcome =
  | { kind: "read"; raw: bigint }
  /** Nothing is deployed at that address here. An honest zero. */
  | { kind: "absent" }
  /** We could not find out. NOT a zero — see RecoverPlan.unreadable. */
  | { kind: "unreadable" };

/**
 * THREE OUTCOMES, NOT TWO, and the middle one is the whole point.
 *
 * The original code was `.catch(() => 0n)`, which made an RPC failure
 * indistinguishable from an empty wallet — and a recovery that says "this
 * account is empty" because the network blinked is how somebody concludes their
 * money is gone.
 *
 * But a plain two-way ok/failed split is just as wrong in the other direction.
 * recover-cli accepts chain 46630, where every address in the registry is an
 * undeployed MAINNET address, so every read fails — and a two-way split would
 * flag all twenty-seven as "could not be read, that is NOT a zero balance",
 * which is false, alarming, and unactionable about an account that really is
 * empty. So a failed read asks the chain whether anything is deployed there at
 * all.
 *
 * THE TRAP, and the reason this is injectable rather than inline: viem's
 * getCode returns `undefined` — not "0x" — for an address with no contract; it
 * normalises "0x" away. So writing the probe as `.catch(() => undefined)` makes
 * "nothing is deployed" and "the probe itself failed" the SAME VALUE, and the
 * three-way split silently collapses back into the two-way one. That is exactly
 * the bug this function was extracted to make testable, and recover.test.ts
 * covers all four paths.
 */
export async function classifyBalance(io: {
  balanceOf: () => Promise<bigint>;
  getCode: () => Promise<string | undefined>;
}): Promise<BalanceOutcome> {
  try {
    return { kind: "read", raw: await io.balanceOf() };
  } catch {
    const probe = await io.getCode().then(
      (code) => ({ reached: true as const, code }),
      () => ({ reached: false as const, code: undefined }),
    );
    if (!probe.reached) return { kind: "unreadable" }; // we could not even ask
    if (probe.code === undefined || probe.code === "0x") return { kind: "absent" };
    return { kind: "unreadable" }; // a contract IS there, but it would not answer
  }
}

/**
 * WHO AUTHORISES A RECOVERY — a signer, not a key.
 *
 * This module took a raw `ownerPrivateKey` because there was only one kind of
 * owner: a keypair generated in a browser or written to ~/.merrymen. A hosted
 * agent owned by a PRIVY EMBEDDED WALLET has no such key and never will — the
 * whole point of it — so those accounts were structurally unrecoverable by the
 * one path that exists to get money out. Measured 2026-09-12 on a funded
 * account holding 1,063,408.141815 DOGGOS.
 *
 * `web/src/lib/session.ts:199` already solved this for MINTING, with the same
 * shape and for the same reason; this is that seam reaching recovery.
 *
 * NOT AN EIP-1193 PROVIDER, and that is load-bearing rather than stylistic.
 * ZeroDev's `toSigner` resolves a provider's address with
 * `Promise.any([eth_requestAccounts, eth_accounts])` and takes [0] — whichever
 * RPC answers first. The owner address is the ONLY free variable in the Kernel
 * CREATE2 preimage, so that race would decide which account you derive, and on
 * a recovery path deriving the wrong account means signing a sweep of an empty
 * one while the real funds sit untouched. Privy's `toViemAccount({ wallet })`
 * returns a LocalAccount with a fixed address instead; `usePrivyOwner` already
 * does this and refuses rather than guessing.
 */
export type RecoveryOwner =
  /** A browser- or disk-held key. The existing CLI path. */
  | { kind: "private-key"; privateKey: `0x${string}` }
  /** A LocalAccount that signs without exposing a key — a Privy embedded wallet. */
  | { kind: "signer"; account: LocalAccount }
  /**
   * An ADDRESS ONLY, which can derive but never sign.
   *
   * This is what keeps the planner honest: reconstruction needs the owner's
   * address and nothing more, so a read-only caller can prove which account an
   * owner controls without holding anything capable of authorising a transfer.
   * `recoverFunds` refuses it before it touches a bundler.
   */
  | { kind: "address"; address: Address };

export const ownerFromPrivateKey = (privateKey: `0x${string}`): RecoveryOwner => ({
  kind: "private-key",
  privateKey,
});
export const ownerFromSigner = (account: LocalAccount): RecoveryOwner => ({ kind: "signer", account });
export const ownerFromAddress = (address: Address): RecoveryOwner => ({ kind: "address", address });

/**
 * The viem account the Kernel derivation reads its address from.
 *
 * For `address` the signing methods throw rather than returning something
 * plausible: derivation only ever reads `.address` (the validator's
 * `getEnableData` returns exactly that), so a stub is enough to reconstruct —
 * and anything that tries to SIGN with it must fail loudly rather than
 * silently produce a signature the owner never authorised.
 */
function ownerAccountOf(owner: RecoveryOwner): LocalAccount {
  if (owner.kind === "private-key") return privateKeyToAccount(owner.privateKey);
  if (owner.kind === "signer") return owner.account;
  const refuse = (): never => {
    throw new Error(
      "this recovery owner is address-only: it can reconstruct the account but cannot sign for it.",
    );
  };
  return toAccount({
    address: owner.address,
    signMessage: refuse,
    signTransaction: refuse,
    signTypedData: refuse,
  }) as LocalAccount;
}

/** The owner's address, for every kind — no signing capability required. */
export const ownerAddressOf = (owner: RecoveryOwner): Address =>
  owner.kind === "private-key"
    ? privateKeyToAccount(owner.privateKey).address
    : owner.kind === "signer"
      ? owner.account.address
      : owner.address;

/**
 * THE ONE PLACE THE KERNEL ACCOUNT IS RECONSTRUCTED.
 *
 * `planRecovery` and `recoverFunds` each built this independently with the same
 * three arguments. Identical today, and exactly the kind of duplication that
 * drifts: the plan would show one account's contents and the sweep would sign
 * for another, with nothing in between to notice. The address is a CREATE2
 * derivation whose preimage is (kernelVersion, entryPoint, validator, index,
 * owner address) — so a single differing argument silently produces a different,
 * empty account, and a recovery that "succeeds" having moved nothing.
 *
 * The purpose selects the same account index as wallet creation: Spot 0n,
 * Perps 1n. No address or factory override can redirect recovery.
 */
async function deriveKernelAccount(chain: Chain, rpcUrl: string | undefined, ownerAccount: LocalAccount, purpose: GrantPurpose) {
  const index = accountIndexForPurpose(purpose);
  const publicClient = createPublicClient({ chain, transport: http(rpcUrl) });
  const entryPoint = getEntryPoint("0.7");
  const ecdsaValidator = await signerToEcdsaValidator(publicClient, {
    signer: ownerAccount,
    entryPoint,
    kernelVersion: KERNEL_V3_3,
  });
  return createKernelAccount(publicClient, {
    entryPoint,
    kernelVersion: KERNEL_V3_3,
    plugins: { sudo: ecdsaValidator },
    index,
  });
}

/**
 * WHAT ONE ADDRESS HOLDS OF THESE, each amount in the token's own units. A balance
 * that could not be read is named in `unreadable` and is not a zero.
 *
 * Asked at the look, and asked again when the vaults have been emptied: that takes
 * minutes, and an agent that has not been stopped trades meanwhile.
 */
async function holdingsOf(publicClient: Pick<PublicClient, "readContract" | "getCode">, holder: Address, tokens: readonly SweepToken[], unreadable: string[]): Promise<TokenBalance[]> {
  // THREE OUTCOMES, NOT TWO. A read can succeed, or find no contract at that
  // address, or fail. Collapsing the last two into "unreadable" would be just
  // as wrong as the `.catch(() => 0n)` this replaces — recover-cli accepts
  // chain 46630, where every address in the registry is an undeployed mainnet
  // address, so a two-way split would flag all of them and tell the owner to
  // "rerun before you trust it" about an account that is genuinely empty.
  //
  // An EOA-style call to an address with no code returns 0x, which viem raises
  // as a zero-data error. So on failure, ask the chain whether anything is
  // deployed there: no code is an honest zero, code plus a failed read is an
  // honest unknown.
  const readBalance = async (address: Address, label: string): Promise<bigint | null> => {
    const outcome = await classifyBalance({
      balanceOf: () =>
        publicClient.readContract({
          address,
          abi: erc20Abi,
          functionName: "balanceOf",
          args: [holder],
        }) as Promise<bigint>,
      getCode: () => publicClient.getCode({ address }),
    });
    if (outcome.kind === "read") return outcome.raw;
    if (outcome.kind === "absent") return 0n;
    unreadable.push(label);
    return null;
  };

  const raws = await Promise.all(tokens.map((t) => readBalance(t.address, t.symbol)));

  const held = tokens
    .map((t, i) => ({ t, raw: raws[i] ?? null }))
    .filter((x): x is { t: (typeof tokens)[number]; raw: bigint } => x.raw !== null && x.raw > 0n);

  return Promise.all(
    held.map(async ({ t, raw }) => {
      if (t.decimalsUnknown) {
        // ITS OWN DECIMALS, asked of the token, for the same reason the vault
        // row below is priced: an address-only entry used to carry a guessed
        // 18, and a 9-decimal memecoin formatted at 18 is shown to the owner a
        // billion times smaller than what they are agreeing to move. Bounded as
        // isValidCustomToken bounds a typed-in figure; outside that, or no
        // answer, the amount is the exact raw count rather than a guess.
        //
        // NOT `unreadable`. That list says a BALANCE could not be read, so the
        // plan may be missing money — and the phone refuses to start a
        // withdrawal while it is non-empty. Here the balance was read and the
        // token sweeps; only its display unit is missing, and letting that veto
        // the whole withdrawal would strand everything else over a cosmetic gap.
        const decimals = await publicClient
          .readContract({ address: t.address, abi: erc20Abi, functionName: "decimals" })
          .then((d) => Number(d))
          .catch(() => null);
        if (decimals !== null && Number.isInteger(decimals) && decimals >= 0 && decimals <= 36) {
          return { symbol: t.symbol, address: t.address, raw, decimals, amount: formatUnits(raw, decimals) };
        }
        return {
          symbol: t.symbol,
          address: t.address,
          raw,
          decimals: t.decimals,
          amount: `${raw} raw units`,
          note: NO_DECIMALS,
        };
      }
      if (t.address.toLowerCase() !== (MORPHO.steakhouseUsdgVault as string).toLowerCase()) {
        return { symbol: t.symbol, address: t.address, raw, decimals: t.decimals, amount: formatUnits(raw, t.decimals) };
      }
      // The vault row is priced, not counted. A raw share figure formatted at a
      // decimals we invented would be a number the owner confirms a real sweep
      // against — so ask the vault what the shares are worth, and say plainly
      // when it will not tell us rather than printing something plausible.
      const assets = await publicClient
        .readContract({
          address: t.address,
          abi: VAULT_READS,
          functionName: "convertToAssets",
          args: [raw],
        })
        .then((v) => v as bigint)
        .catch(() => null);
      if (assets === null) unreadable.push("vault value");
      return {
        symbol: t.symbol,
        address: t.address,
        raw,
        decimals: t.decimals,
        amount: assets === null ? "unknown" : formatUnits(assets, USDG_DECIMALS),
        note:
          assets === null
            ? "Morpho vault shares — held, but the vault would not price them. They sweep regardless."
            : "Morpho vault shares, shown at their USDG value. The shares move; redeem them at your leisure.",
      };
    }),
  );
}

/**
 * Rebuild the smart account from the owner and read what it holds. Read-only
 * — no bundler, no signing. Use this to show the user what recovery will move
 * (and to verify the owner actually controls the expected account) before
 * they commit.
 *
 * SIGNER-INDEPENDENT: it reads the owner's ADDRESS and never asks it to sign,
 * so `ownerFromAddress` is a first-class way to call it.
 */
export async function planRecovery(opts: {
  purpose?: GrantPurpose;
  chain: Chain;
  owner: RecoveryOwner;
  rpcUrl?: string;
  /** If given, throw when the derived account doesn't match (wrong owner key). */
  expectedSmartAccount?: Address;
  /** Owner-added tokens from settings. Optional — the builtin set is the floor. */
  extraTokens?: readonly unknown[];
  /** Where to look for the vault for new coins: the one the permission names, or the factory to ask. */
  newCoinVault?: NewCoinVaultAt;
}): Promise<RecoverPlan> {
  const publicClient = createPublicClient({ chain: opts.chain, transport: http(opts.rpcUrl) });
  const ownerAccount = ownerAccountOf(opts.owner);
  const account = await deriveKernelAccount(opts.chain, opts.rpcUrl, ownerAccount, opts.purpose ?? "spot");

  // A sweep aimed at the zero address would be a signed transaction to nothing.
  assertDerivedAccount(account.address, "that owner does not derive an account");

  if (
    opts.expectedSmartAccount &&
    account.address.toLowerCase() !== opts.expectedSmartAccount.toLowerCase()
  ) {
    throw new Error(
      `this owner controls ${account.address}, not the expected ${opts.expectedSmartAccount}. ` +
        `Wrong owner, or the account was created with a different Kernel version.`,
    );
  }

  const tokens = sweepList(opts.chain.id, opts.extraTokens);
  const unreadable: string[] = [];

  const [gas, balances] = await Promise.all([
    publicClient
      .getBalance({ address: account.address })
      .then((v) => v as bigint)
      .catch(() => {
        // The gas leg gets the same discipline as the tokens. It is printed to
        // the owner, and a fabricated 0.000000 ETH is what convinces someone
        // their recovery cannot possibly work.
        unreadable.push("eth");
        return null;
      }),
    holdingsOf(publicClient, account.address, tokens, unreadable),
  ]);
  /**
   * COINS THAT A VAULT GAVE TO THE ACCOUNT, by its own word. A way out that broke
   * off after a vault's step leaves them in the account, where nobody's list
   * names them, and the vault has struck them off its own. So they are asked for
   * here, or they would stay behind without a word while the ETH leaves.
   */
  const passed: { address: Address }[] = [];

  // ── AND WHAT THE CLASS VAULT HOLDS ───────────────────────────────────────
  //
  // THE PART THAT HAD TO WORK WITH NOTHING RUNNING. The vault's contents are
  // enumerated from its own `ClassBuy` logs, not from `class_positions` — that
  // table lives in a child container's sqlite, and this path exists precisely
  // for the case where no worker, no orchestrator and no database are available
  // at all. An owner key and an RPC are the whole dependency list.
  //
  // Every failure here is reported and none of it stops the plan: a class vault
  // that cannot be read must not prevent an owner sweeping the USDG and ETH
  // they can see.
  let classVault: Address | null = null;
  let classHoldings: RecoverPlan["classHoldings"] = [];
  let classNote: string | null = null;
  const classVaults: RecoverPlan["classVaults"] = [];
  try {
    const lookup = await findClassVaults({
      client: publicClient,
      chainId: opts.chain.id,
      smartAccount: account.address,
      // NO GRANT. Recovery may run from a pasted key with nothing else, so the
      // vaults are derived from the factory constants — which is exactly why
      // those constants are a deploy fact and not a setting.
      grant: null,
    });
    for (const u of lookup.unreadable) {
      // NAMED PER FACTORY. "class vault" as one label cannot say which of two
      // could not be asked, and an owner reading it would not know whether the
      // empty list they are looking at covers one vault or none.
      unreadable.push(`class vault factory ${u.factory}`);
      // This failure was returned by findClassVaults, so it never reaches the
      // catch below. The note also leaves through the recovery route's JSON.
      classNote = `the class vault factory at ${u.factory} could not be read (${errorText(u.why)}), so this list may be short`;
    }
    for (const candidate of lookup.candidates) {
      const head = await publicClient.getBlockNumber();
      const from = head > CLASS_RECOVERY_LOOKBACK ? head - CLASS_RECOVERY_LOOKBACK : 0n;
      const scan = await readClassLog(publicClient, candidate.vault, from, head);
      passed.push(...scan.events.filter((e) => e.kind === "swept").map((e) => ({ address: e.token as Address })));
      /**
       * TWO SOURCES, BECAUSE THE LOGS CANNOT NAME THE QUOTE ASSET.
       *
       * `ClassBuy`/`ClassSell`/`Swept` carry the CLASS token in `token` and the
       * quote only as an amount — the quote asset's address appears in no event
       * this contract emits. So a vault holding stranded USDG enumerated from
       * logs alone reads as holding nothing but its class tokens, and the sweep
       * that follows moves nothing but those.
       *
       * That is not hypothetical. Shogun's vault holds 1,063,408.141815 DOGGOS
       * and 5.785344 USDG; the DOGGOS came from a ClassBuy and the USDG from a
       * refund leg that did not land, so only the first was ever disclosed. An
       * owner confirming that plan is told about one of the two assets they are
       * being asked to recover.
       *
       * The registry list is the same one the ACCOUNT sweep already enumerates,
       * which is the right answer twice over: it certainly contains the quote
       * asset, and "the assets we check on the account" is a rule that stays
       * true as the registry changes rather than a hard-coded USDG address that
       * would go stale on the next chain.
       *
       * Costs one balanceOf per registry token against the vault. An owner is
       * waiting at a prompt, but they are waiting to be told the truth about
       * what they own, and `readClassHoldings` already degrades a failed read to
       * `partial` rather than dropping the token.
       */
      const candidates = classSweepCandidates(
        scan.events.map((e) => e.token),
        tokens,
      );
      const contents = await readClassHoldings({
        client: publicClient,
        vault: candidate.vault,
        candidates,
      });
      const holdings = contents.holdings.map((h) => ({
        token: h.token,
        symbol: h.symbol,
        raw: h.raw,
        decimals: h.decimals,
        /**
         * THE TOKEN'S OWN DECIMALS, not the launchpad's.
         *
         * This hard-coded 18, which was right while a vault could only hold Pons
         * launch tokens and became wrong the moment the enumeration also asked
         * about the quote asset. USDG is 6dp, so a real 5.785344 USDG was shown
         * to an owner as 0.000000000005785344 USDG — the correct money,
         * misstated by twelve orders of magnitude, on the screen where they
         * decide whether to sign.
         *
         * The old comment was right that the sweep never uses this number —
         * `sweep(token)` takes no amount and moves the whole balance. That is
         * precisely what made it dangerous: a disclosure defect with no
         * execution symptom, which nothing downstream could have caught.
         */
        amount: formatUnits(h.raw, h.decimals),
      }));
      let note: string | null = null;
      if (scan.failed) {
        note =
          "the vault's history could not be read in full, so this list may be short — there may be more in the vault than it shows";
      } else if (scan.unreadable > 0) {
        // A log this build cannot decode is not an absent log. A v2 vault read
        // by a v1-era build looks exactly like a vault that never traded.
        note =
          `${scan.unreadable} of this vault's own log entries could not be decoded by this build, so its ` +
          `history is incomplete — update before trusting this list`;
      } else if (contents.kind === "partial") {
        note = contents.why;
      }
      classVaults.push({ vault: candidate.vault, version: candidate.version, holdings, note });
    }

    /**
     * THE PRIMARY VAULT, for every reader that still asks for one address.
     *
     * The first candidate that actually HOLDS something, else the first at all.
     * With one factory pinned there is one candidate and this is exactly the old
     * behaviour — which is the state on this chain today, so nothing changes
     * until a second factory is deployed.
     *
     * "Holds something" rather than "is first" because the singular field is a
     * disclosure, and a disclosure that names an empty vault while a full one
     * goes unmentioned is the failure this plurality exists to remove.
     */
    const primary = classVaults.find((v) => v.holdings.length > 0) ?? classVaults[0] ?? null;
    if (primary) {
      classVault = primary.vault;
      classHoldings = primary.holdings;
      classNote = primary.note ?? classNote;
    }
  } catch (e) {
    classNote = `could not check the class vault: ${errorText(e)}`;
    unreadable.push("class vault");
  }

  // ── AND WHAT LIES IN THE VAULT FOR NEW COINS ─────────────────────────────
  let newCoinVault: RecoverPlan["newCoinVault"];
  if (opts.newCoinVault) {
    const found = await readNewCoinVault(publicClient, account.address, opts.newCoinVault);
    if (found.kind === "none") newCoinVault = null;
    else if (found.kind === "unread") {
      newCoinVault = { vault: null, holdings: [], note: found.why };
      unreadable.push("the vault for new coins");
    } else {
      for (const { symbol } of found.unread) unreadable.push(`${symbol} in the vault for new coins`);
      newCoinVault = {
        vault: found.vault,
        note: found.unread.length > 0 ? `could not read ${found.unread.map((c) => c.symbol).join(", ")} there, so this list may be short` : null,
        unread: found.unread.map((c) => c.token),
        holdings: found.coins.map((c) => ({
          symbol: c.symbol,
          address: c.token,
          raw: c.raw,
          decimals: c.decimals ?? 18,
          amount: c.decimals === null ? `${c.raw} raw units` : formatUnits(c.raw, c.decimals),
          ...(c.decimals === null ? { note: NO_DECIMALS } : {}),
        })),
      };
      const { vault } = found, head = await publicClient.getBlockNumber().catch(() => null), gave: ({ address: Address }[] | null)[] = head === null ? [null] : [];
      for (let to = head ?? -1n, asked = 0n; to >= 0n && asked < GAVE_BACK_QUESTIONS; to -= GAVE_BACK_BLOCKS, asked++) {
        gave.push(await publicClient.getLogs({ address: vault, event: RECOVERED, fromBlock: to < GAVE_BACK_BLOCKS ? 0n : to - GAVE_BACK_BLOCKS + 1n, toBlock: to })
          .then((logs) => logs.flatMap((l) => (l.args.token ? [{ address: l.args.token }] : [])), () => null));
        // An address that refuses one question of this width refuses them all.
        if (gave.at(-1) === null) break;
      }
      passed.push(...gave.flatMap((l) => l ?? []));
      if (gave.includes(null)) unreadable.push(GAVE_BACK);
    }
  }
  balances.push(...(await holdingsOf(publicClient, account.address, sweepList(opts.chain.id, [...(opts.extraTokens ?? []), ...passed]).slice(tokens.length), unreadable)));

  // ── HOW MUCH NATIVE ETH WOULD ACTUALLY LEAVE ────────────────────────────
  //
  // Forecast here so the CONFIRMATION can state it. The ETH leg moves on every
  // recovery — `recoverFunds` appends a bare value call — and a disclosure that
  // lists the tokens but not the ETH understates what the owner is agreeing to.
  //
  // THE SAME FUNCTION THE SWEEP USES, deliberately: `nativeSweep` is called
  // here and again at execution, so the number shown and the number sent come
  // from one rule rather than two that can drift. They are not guaranteed
  // IDENTICAL — the gas price is read twice and moves in between — which is
  // exactly why the wording is "approximately" and why this is named
  // `recoverable` rather than `swept`. `nativeSweptWei` on the RESULT is the
  // settled fact; these two are the estimate.
  //
  // A failed gas read forecasts ZERO recoverable rather than the whole balance:
  // over-promising on an exit is the direction that turns into a complaint.
  let nativeRecoverableWei = 0n;
  let nativeReserveWei = gas ?? 0n;
  try {
    const split = nativeSweep(gas ?? 0n, await publicClient.getGasPrice(), balances.length);
    nativeRecoverableWei = split.sweep;
    nativeReserveWei = split.reserve;
  } catch {
    unreadable.push("gas price");
  }

  return {
    smartAccount: account.address,
    ownerAddress: ownerAccount.address,
    balances,
    gasWei: gas ?? 0n,
    nativeRecoverableWei,
    nativeReserveWei,
    unreadable,
    classVault,
    classHoldings,
    classNote,
    classVaults,
    ...(newCoinVault === undefined ? {} : { newCoinVault }),
  };
}

/**
 * Sweep every non-zero token balance AND the account's native ETH to `to` in a
 * single owner-signed UserOp (the account deploys itself on this same op if it
 * never traded). Requires a bundler — a counterfactual smart account cannot
 * move funds any other way.
 *
 * ETH USED TO BE ABANDONED HERE, on the reasoning that it only pays for this
 * op's gas and the remainder is dust. That holds on testnet and is wrong the
 * moment anyone funds a real account: gas money on mainnet is money, and an
 * account funded with ETH and no tokens hit the empty-balances branch below and
 * was told "nothing to recover" while its whole balance sat there. Someone
 * following the fund instructions — which ask for ETH for gas — could be told
 * their funded account was empty.
 *
 * So the ETH goes too, minus a reserve for this operation's own gas. The reserve
 * is deliberately generous: reserving too much leaves a little behind, while
 * reserving too little makes the op unaffordable and moves NOTHING, tokens
 * included. One of those is a rounding error and the other strands the sweep,
 * so the bias is not a close call.
 */
/**
 * How much native ETH can leave, and how much must stay to pay for the move.
 *
 * Pure, because this is the arithmetic that decides whether the sweep happens at
 * all. Reserve too little and the operation cannot be paid for, so NOTHING
 * moves — the tokens included — and the account is left exactly as stuck as
 * before. Reserve too much and a few cents stay behind. Those are not
 * comparable failures, so the buffer is deliberately fat: a gas limit well above
 * what a handful of transfers costs, doubled.
 *
 * Returns a zero sweep when the balance does not clear the reserve, which is the
 * ordinary case for an account holding only gas money.
 */
export function nativeSweep(heldWei: bigint, gasPriceWei: bigint, tokens = 0): { sweep: bigint; reserve: bigint } {
  // The guess holds a handful of transfers. A longer list costs more to move.
  const GAS_LIMIT_GUESS = 900_000n + 70_000n * BigInt(Math.max(0, tokens - 8));
  const reserve = gasPriceWei * GAS_LIMIT_GUESS * 2n;
  if (heldWei <= reserve) return { sweep: 0n, reserve: heldWei };
  return { sweep: heldWei - reserve, reserve };
}

/** An operation somebody else pays for, as it goes over the wire, with every number in it but the owner's signature. */
export type SponsoredOp = Partial<Record<"factory" | "factoryData", Hex>> &
  Record<"sender" | "nonce" | "callData" | "callGasLimit" | "verificationGasLimit" | "preVerificationGas" | "maxFeePerGas" | "maxPriorityFeePerGas" | "paymaster" | "paymasterData" | "paymasterVerificationGasLimit" | "paymasterPostOpGasLimit", Hex>;
/** What nobody pays for, and the account cannot pay for either. Another look brings it once there is ETH. */
const NEEDS_ETH = "there is not enough ETH in your account to pay for bringing it. Send a little ETH there first, then take money out once more for it.";
/** The same where nobody could read how much ETH there is. */
const ETH_UNREAD = "nobody could read whether there is ETH in your account to pay for bringing it. Take money out once more for it.";

/** The chain carried a step out as a refusal: nothing moved. */
class TurnedBack extends Error {}
/** A step was sent and nobody has said what became of it. The next one would only take its place in the line, so none follows. */
class Unheard extends Error {}

export async function recoverFunds(opts: {
  purpose?: GrantPurpose;
  chain: Chain;
  owner: RecoveryOwner;
  bundlerUrl: string;
  rpcUrl?: string;
  to: Address;
  expectedSmartAccount?: Address;
  extraTokens?: readonly unknown[];
  /**
   * THE CLASS RECOVERY THE OWNER ACTUALLY APPROVED.
   *
   * Recovery re-plans internally, so without this the text on the confirmation
   * and the operation that runs are derived from two different reads. Measured
   * 2026-09-13: an owner approved a sweep naming 1,063,408.141815 DOGGOS, the
   * re-plan enumerated no class holdings, the vault leg was quietly skipped and
   * the account sweep went ahead — 20 USDG and the ETH left, the DOGGOS did
   * not, and the operation reported success.
   *
   * Passing this pins WHAT was approved. It is not trusted as a BALANCE: the
   * amount comes from a fresh `balanceOf(vault)` immediately before signing.
   * What it pins is the vault, the token and the destination — identity, not
   * quantity.
   */
  approvedClass?: {
    vault: Address;
    tokens: readonly Address[];
    destination: Address;
  };
  /**
   * A DISCLOSED CLASS SWEEP THAT CANNOT RUN IS FATAL, not a skipped line item.
   *
   * Default false, which preserves the existing best-effort contract for the
   * CLI and for any caller that approved no class leg: a vault that will not
   * give up its tokens must not strand the USDG and ETH an owner can see.
   *
   * True for a browser-confirmed class plan, where the opposite is required —
   * if the thing the owner was shown cannot happen, nothing should happen,
   * because the alternative is an operation that succeeds while quietly
   * omitting the largest holding in it.
   */
  requireApprovedClassSweep?: boolean;
  /**
   * Where to look for the vault for new coins (as in planRecovery). What lies
   * there is brought into the account before the transfers. A coin that cannot
   * be is left where it is and named in `skipped`; it stops nothing else.
   *
   * `shown`: the tokens its owner was shown there. When nobody can say any more
   * whether one of them is there, the ETH stays with it, because fetching it is
   * paid with that ETH. Left out, or empty: the owner was shown none.
   */
  newCoinVault?: NewCoinVaultAt & { shown?: readonly string[] };
  /**
   * WHAT ITS OWNER WAS SHOWN IN THE ACCOUNT, by the name it had there. Everything
   * is read again before it is sent. One of these that cannot be read then is
   * named in `skipped`, and the ETH stays with it: fetching it is paid with that.
   * A dead coin that nobody was shown holds nothing back.
   */
  shown?: readonly string[];
  /**
   * SOMEBODY ELSE PAYS THE FEE OF THE LAST STEP. Given the call, answers the
   * whole operation with the fee paid for; throws when nobody will. It is held
   * against this account and this call before it is signed. Left out: the
   * account pays, as it always did.
   */
  sponsor?: (callData: Hex) => Promise<SponsoredOp>;
  /** How long a step that was sent is waited for, milliseconds. */
  waitMs?: number;
}): Promise<RecoverResult> {
  // REFUSED BEFORE ANYTHING ELSE. An address-only owner can reconstruct the
  // account but cannot authorise a transfer, and finding that out at signing
  // time would mean having already read balances, priced gas and built calls
  // against money it was never entitled to move.
  if (opts.owner.kind === "address") {
    throw new Error(
      "recovery needs an owner that can sign: this one is address-only, which can reconstruct " +
        "the account but not authorise moving anything out of it.",
    );
  }
  const plan = await planRecovery({
    purpose: opts.purpose,
    chain: opts.chain,
    owner: opts.owner,
    rpcUrl: opts.rpcUrl,
    expectedSmartAccount: opts.expectedSmartAccount,
    extraTokens: opts.extraTokens,
    newCoinVault: opts.newCoinVault,
  });

  const publicClient = createPublicClient({ chain: opts.chain, transport: http(opts.rpcUrl) });

  // ── how much native ETH can leave ────────────────────────────────────────
  // The account pays for this operation out of the same balance it is sending,
  // so a reserve has to stay. Size it from the live gas price against a gas
  // limit comfortably above what a handful of transfers costs, then double it.
  // If the estimate is short the op simply cannot be paid for and NOTHING
  // moves — tokens included — so the buffer is protecting the whole sweep, not
  // just the ETH leg.
  let { sweep: nativeSweptWei, reserve: nativeReservedWei } = { sweep: 0n, reserve: plan.gasWei };
  try {
    ({ sweep: nativeSweptWei, reserve: nativeReservedWei } = nativeSweep(
      plan.gasWei,
      await publicClient.getGasPrice(),
      plan.balances.length,
    ));
  } catch {
    // Couldn't price gas — take nothing rather than risk making the op
    // unaffordable. The tokens still move, which is the larger sum.
  }

  // "NOTHING TO RECOVER" MUST NOT BE SAID OVER A FULL VAULT.
  //
  // This read `plan.balances.length === 0 && nativeSweptWei === 0n`, and the
  // class vault is not in `balances` — it is a different contract holding
  // tokens the ACCOUNT does not. So an owner whose entire book was class
  // positions was told their account was empty by the one command that exists
  // to get money out.
  const newCoins = plan.newCoinVault?.vault ? plan.newCoinVault : null;
  // SHOWN, AND NOW NOBODY CAN SAY whether it is there. A vault that was read a
  // moment ago does not cease to be, so "there is none" is no answer either.
  const unheard = (opts.newCoinVault?.shown ?? []).filter((t) => !newCoins || newCoins.unread?.some((u) => u.toLowerCase() === t.toLowerCase()));
  if (unheard.length > 0 && plan.newCoinVault === null) plan.unreadable.push("the vault for new coins");
  // A coin that is on no list was found in a vault's past. Not finding it now is no answer either: a part of that past may
  // not have been read. One that is on the list was asked for, and when it is not there it has gone.
  const listed = new Set(sweepList(opts.chain.id, opts.extraTokens).map((t) => t.symbol));
  const unread = [...new Set(opts.shown)].filter((name) => plan.unreadable.includes(name) || (!listed.has(name) && !plan.balances.some((b) => b.symbol === name)));
  const skipped: { symbol: string; reason: string }[] = unread.map((symbol) => ({ symbol, reason: "its balance could not be read when the rest was sent, so it is still in your account. Take money out once more for it." }));
  if (plan.balances.length === 0 && nativeSweptWei === 0n && plan.classHoldings.length === 0 && !newCoins?.holdings.length) {
    return { ...plan, txHash: null, to: opts.to, skipped, nativeSweptWei: 0n, nativeReservedWei };
  }
  const ownerAccount = ownerAccountOf(opts.owner);
  const account = await deriveKernelAccount(opts.chain, opts.rpcUrl, ownerAccount, opts.purpose ?? "spot");
  assertDerivedAccount(account.address, "that owner does not derive an account");
  // DERIVED TWICE, CHECKED TWICE. `planRecovery` already compared this against
  // `expectedSmartAccount`, but that was a different derivation a moment
  // earlier; re-asserting here means the account about to be SIGNED FOR is the
  // one the owner was shown, not merely one that matched once.
  if (
    opts.expectedSmartAccount &&
    account.address.toLowerCase() !== opts.expectedSmartAccount.toLowerCase()
  ) {
    throw new Error(
      `this owner controls ${account.address}, not the expected ${opts.expectedSmartAccount}. ` +
        "Refusing to sign a recovery for a different account.",
    );
  }
  const client = createKernelAccountClient({
    account,
    chain: opts.chain,
    bundlerTransport: http(opts.bundlerUrl),
    // See worker/src/gas.ts — required so recovery works with a Pimlico bundler.
    userOperation: userOpGasConfig(publicClient, opts.bundlerUrl),
  });

  // ONE BAD TOKEN MUST NOT STRAND THE REST. The sweep is a single atomic
  // UserOp, so a token that reverts on transfer — a blacklist, a paused
  // contract, a hostile scout buy — takes the whole recovery down with it and
  // there is no partial success to fall back on. So each leg is simulated
  // first, and the ones that cannot move are reported rather than allowed to
  // veto everything else.
  //
  // TWO THINGS THIS DELIBERATELY DOES NOT DO.
  //
  // It does not simulate through viem's `erc20Abi`, whose `transfer` declares a
  // bool return. Plenty of real ERC-20s return nothing at all (the USDT shape),
  // and viem raises a zero-data error for those — which would classify exactly
  // the odd, owner-added memecoins this fix exists to rescue as "reverting" and
  // strand them permanently. The no-output signature accepts both shapes.
  //
  // And it FAILS OPEN: if the simulation itself cannot run — an RPC error, a
  // timeout — the token is swept anyway. On the escape hatch, attempting a move
  // that might fail is strictly better than silently leaving money behind
  // because a network call flaked.
  const TRANSFER_ANY_RETURN = parseAbi(["function transfer(address,uint256)"]);
  const heldBy = (token: Address, who: Address): Promise<bigint | null> =>
    publicClient.readContract({ address: token, abi: erc20Abi, functionName: "balanceOf", args: [who] }).then((v) => v as bigint, () => null);
  const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
  /** Something is left that another try can bring, and that try is paid with this ETH: it stays. */
  let keepGas = unheard.length > 0;
  /** How many steps went before the last one. */
  let steps = 0;
  /** What was seen to arrive out of a vault, by coin. */
  const arrived = new Map<string, bigint>();

  /**
   * What became of an operation that was sent, null when nobody could say in
   * time. A question that went wrong says nothing about the operation, so it is
   * asked again.
   */
  const heardOf = async (hash: Hex) => {
    for (const until = Date.now() + (opts.waitMs ?? 120_000); Date.now() < until; await pause(1_000)) {
      const receipt = await client.waitForUserOperationReceipt({ hash, timeout: Math.max(1, until - Date.now()) }).catch(() => null);
      if (receipt) return receipt;
    }
    return null;
  };

  /**
   * WHICH OF THEM TURN A WHOLE OPERATION BACK. A coin can let itself be moved
   * when it is asked alone and refuse in company, and then nothing here would
   * ever leave with it. The bundler is asked, and the list is halved until it is
   * found: nothing is sent and nothing paid. A question that fails for any other
   * reason names none.
   */
  const refusing = async (rows: readonly TokenBalance[], leg: (row: TokenBalance) => { to: Address; value: bigint; data: Hex }): Promise<TokenBalance[]> => {
    if (rows.length === 0) return [];
    const turned = await client.estimateUserOperationGas({ callData: await account.encodeCalls(rows.map(leg)) }).then(
      () => false,
      (e: unknown) => e instanceof BaseError && e.walk((x) => (x as Error).name === "ExecutionRevertedError") !== null,
    );
    if (!turned) return [];
    if (rows.length === 1) return [...rows];
    const half = rows.length >> 1;
    return [...(await refusing(rows.slice(0, half), leg)), ...(await refusing(rows.slice(half), leg))];
  };

  /**
   * A VAULT GIVES BACK TO THE ACCOUNT, in one operation. Throws when it did not
   * happen, with why.
   *
   * SENT IS NOT DONE, AND NOT HEARD OF IS NEITHER. The receipt says whether the
   * chain carried it out. When none comes, the vault is asked instead: what it
   * no longer holds has arrived. It is asked a few times either way, because the
   * address that answers can be some blocks behind the one that carried it out.
   */
  const giveBack = async (vault: Address, coins: readonly { token: Address }[], data: (token: Address) => Hex): Promise<void> => {
    const sent = await client.sendUserOperation({ calls: coins.map((c) => ({ to: vault, value: 0n, data: data(c.token) })) });
    steps++;
    const receipt = await heardOf(sent);
    if (receipt && !receipt.success) throw new TurnedBack(`the chain turned it back, operation ${sent}`);
    for (let asked = 0; asked < 8; asked++) {
      if ((await Promise.all(coins.map((c) => heldBy(c.token, vault)))).every((raw) => raw === 0n)) return;
      await pause(500);
    }
    if (!receipt) throw new Unheard(`a first step was sent, operation ${sent}, and no answer has come yet. Nothing has left your account and nothing else was sent. Open recovery again in a few minutes.`);
  };
  /** ONE ROW PER TOKEN, with all of it the account holds now: two would ask for more than there is, and the batch is atomic. */
  const takeIn = async (coin: { address: Address; symbol: string; decimals: number; note?: string }, note: string): Promise<void> => {
    const raw = await heldBy(coin.address, account.address);
    if (!raw) {
      keepGas = true;
      skipped.push({ symbol: coin.symbol, reason: "it has left the vault, but your account does not show it yet. Take money out once more for it." });
      return;
    }
    arrived.set(coin.address.toLowerCase(), raw);
    const at = plan.balances.findIndex((b) => b.address.toLowerCase() === coin.address.toLowerCase());
    const { symbol, decimals, note: said } = plan.balances[at] ?? coin, unsure = said === NO_DECIMALS;
    const row: TokenBalance = { symbol, address: coin.address, raw, decimals, amount: unsure ? `${raw} raw units` : formatUnits(raw, decimals), note: unsure ? NO_DECIMALS : note };
    if (at < 0) plan.balances.push(row);
    else plan.balances[at] = row;
  };

  // ── OP 1: EMPTY THE CLASS VAULT INTO THE ACCOUNT ─────────────────────────
  //
  // TWO OPERATIONS, NOT ONE, and `planClassSweep` already argues why: `sweep`
  // takes no recipient and no amount, so the path out is vault → account →
  // destination, and the amount arriving is not known until the sweep has run.
  // A Kernel batch cannot thread call N's return into call N+1's arguments, and
  // predicting it from a pre-read balance is the tempting option that must not
  // be taken — a curve token is exactly the asset that moves between the read
  // and the send, an oversized transfer reverts, and the batch is ATOMIC, so it
  // would take the USDG and the ETH down with it.
  //
  // The window between the two ops is safe because the tokens land in an
  // account the same key controls: if op 2 fails, rerunning `merrymen recover`
  // sweeps them as ordinary account balances. That property is what makes two
  // ops safe and one op not.
  //
  // Failures here are REPORTED AND SURVIVED. A vault that will not give up its
  // tokens must not stop an owner recovering the USDG and ETH they can see.
  // ── WHAT THE OWNER APPROVED IS WHAT GETS ATTEMPTED ──────────────────────
  //
  // The approved intent overrides the re-plan for IDENTITY — which vault, which
  // tokens, where to. The re-plan is still what it always was for everything
  // else, and the AMOUNT never comes from either: it comes from a fresh
  // balanceOf(vault) a moment before signing, below.
  const approved = opts.approvedClass ?? null;
  const requireClass = opts.requireApprovedClassSweep === true && approved !== null;
  // FATAL, BEFORE THE ACCOUNT SWEEP. Each of these says the operation about to
  // be signed is not the one that was shown, and on a withdrawal that is a
  // reason to stop rather than to proceed with the part that still works.
  if (requireClass && approved) {
    const fail = (why: string): never => {
      throw new Error(
        `refusing to recover: ${why}. Nothing has been signed, and your funds are where they were. ` +
          "Re-open recovery so the confirmation is rebuilt from current state.",
      );
    };
    if (approved.destination.toLowerCase() !== opts.to.toLowerCase()) {
      fail(`the approved destination was ${approved.destination}, but this call would send to ${opts.to}`);
    }
    // MEMBERSHIP, not equality, and this is the only rule here that loosens.
    //
    // The plan now names every vault this account could have, so an approval of
    // the v1 vault is legitimate while `plan.classVault` reports the v2 one. It
    // is still a closed set derived on THIS side from the account — nothing the
    // caller supplies can add to it — so an approval naming a vault this account
    // does not derive is refused exactly as before. Every other check in this
    // block is untouched.
    const derivable = plan.classVaults.map((v) => v.vault.toLowerCase());
    if (!derivable.includes(approved.vault.toLowerCase())) {
      // The vault is a CREATE2 prediction from the account, so a disagreement
      // here means the two sides derived different accounts.
      fail(
        `the approved class vault was ${approved.vault}, but this account derives ` +
          `${derivable.length > 0 ? derivable.join(", ") : "none"}`,
      );
    }
    const vaultOwner = (await publicClient
      .readContract({ address: approved.vault, abi: CLASS_VAULT_OWNER, functionName: "owner" })
      .catch(() => null)) as Address | null;
    if (!vaultOwner) fail("the class vault would not say who owns it");
    if (vaultOwner!.toLowerCase() !== account.address.toLowerCase()) {
      fail(`the class vault is owned by ${vaultOwner}, not by this account (${account.address})`);
    }
  }

  /**
   * ONE OPERATION PER VAULT, because the batch is atomic.
   *
   * `sweep(token)` is a call ON a vault, so the target travels with the holding
   * and two vaults cannot share one operation. If they did, a dead v1 vault
   * would take the live v2 recovery down with it and `skipped` could not name
   * which one failed — the owner would be told the whole class leg failed when
   * half of it would have worked.
   *
   * An APPROVED sweep is narrowed to the one vault that was approved. An
   * unapproved one (the CLI path) sweeps every vault that holds something,
   * which is the behaviour an owner running `merrymen recover` expects: get my
   * money out of wherever it is.
   */
  // What lies in a vault is fetched with the account's own ETH, and nobody else pays for that. Without enough for a
  // step, or when that could not be read, it stays there and is named, and what is in the account goes all the same: only an approved sweep still has to happen or stop all.
  const dry = opts.sponsor !== undefined && plan.nativeRecoverableWei === 0n, unreadEth = plan.unreadable.includes("eth") || plan.unreadable.includes("gas price");
  if (dry) for (const h of [...(requireClass ? [] : plan.classHoldings), ...(newCoins?.holdings ?? [])]) skipped.push({ symbol: h.symbol, reason: unreadEth ? ETH_UNREAD : NEEDS_ETH });
  const vaultsToSweep = dry && !requireClass ? [] : approved
    ? plan.classVaults.filter((v) => v.vault.toLowerCase() === approved.vault.toLowerCase())
    : plan.classVaults.filter((v) => v.holdings.length > 0);
  for (const target of vaultsToSweep) {
    await sweepOneVault(target.vault, target.holdings);
  }

  async function sweepOneVault(
    classVault: Address,
    vaultHoldings: RecoverPlan["classHoldings"],
  ): Promise<void> {
    if (!classVault || !(requireClass || vaultHoldings.length > 0)) return;
    // THE AMOUNT IS READ FRESH, ALWAYS. The approved intent names the tokens;
    // the chain says how many there are, at this moment, so a stale UI figure
    // can never become a transfer amount.
    const wanted = approved ? approved.tokens : vaultHoldings.map((h) => h.token);
    const live: { token: Address; symbol: string; raw: bigint }[] = [];
    for (const token of wanted) {
      const raw = (await publicClient
        .readContract({
          address: token,
          abi: erc20Abi,
          functionName: "balanceOf",
          args: [classVault],
        })
        .catch(() => null)) as bigint | null;
      if (raw === null) {
        if (requireClass) {
          throw new Error(
            `refusing to recover: could not read the class vault balance of ${token}. ` +
              "That is not a zero balance, and signing against an unread holding is how one gets stranded. " +
              "Nothing has been signed.",
          );
        }
        continue;
      }
      if (raw === 0n) {
        if (requireClass) {
          throw new Error(
            `refusing to recover: the class vault holds no ${token}, but the confirmation you approved said it did. ` +
              "Nothing has been signed — re-open recovery so the figures are rebuilt from current state.",
          );
        }
        continue;
      }
      const known = plan.classHoldings.find((h) => h.token.toLowerCase() === token.toLowerCase());
      live.push({
        token,
        symbol: known?.symbol ?? `${token.slice(0, 6)}…${token.slice(-4)}`,
        raw,
      });
    }
    const sweepable = planClassSweep(live);
    if (requireClass && sweepable.length === 0) {
      throw new Error(
        "refusing to recover: the class sweep you approved has nothing it can move. Nothing has been signed.",
      );
    }
    if (sweepable.length > 0) {
      try {
        for (let i = 0; i < sweepable.length; i += MOST_LEGS) {
          await giveBack(classVault, sweepable.slice(i, i + MOST_LEGS), (token) => encodeFunctionData({ abi: CLASS_VAULT_SWEEP, functionName: "sweep", args: [token] }));
        }
        // The account now holds them. Re-read so op 2 moves the REAL amount
        // rather than the one predicted before the sweep ran.
        for (const h of sweepable) {
          const decimals = vaultHoldings.find((v) => v.token.toLowerCase() === h.token.toLowerCase())?.decimals ?? 18;
          await takeIn({ address: h.token, symbol: h.symbol, decimals }, "swept out of your class vault by this recovery");
        }
      } catch (e) {
        const why = errorText(e);
        // FATAL WHEN IT WAS APPROVED. Continuing here is what produced an
        // operation that moved the USDG and the ETH, left 1,063,408 DOGGOS in
        // the vault, and reported success — the owner having approved a
        // confirmation that named them.
        if (requireClass) {
          throw new Error(
            `refusing to continue: the class vault sweep you approved failed (${why}). ` +
              "The account sweep has NOT been attempted, so nothing has left your account. " +
              "Your tokens are still in the vault, or in your account if the sweep arrives after all: open recovery again to see.",
          );
        }
        if (e instanceof Unheard) throw e;
        keepGas = true;
        // NAMES THE VAULT. With one vault "the class vault sweep failed" was a
        // complete sentence; with two it is a question the owner cannot answer,
        // and they would not know which address still holds their tokens.
        skipped.push({
          symbol: `class vault ${classVault} (${sweepable.length} token(s))`,
          reason: `the vault sweep did not go through: ${why}. Your tokens are still in that vault — rerun this command.`,
        });
      }
    }
  }

  // ── AND THE VAULT FOR NEW COINS, the same way: into the account first ────
  //
  // ONE COIN THAT WILL NOT MOVE takes its whole operation down with it, and such
  // coins are found here more than anywhere. They are looked for before it is
  // sent; one that only shows itself on the chain is found by halves, and paid for.
  if (newCoins && !dry) {
    const vault = newCoins.vault!, data = (token: Address) => encodeFunctionData({ abi: TRENCHER_VAULT_ABI, functionName: "recover", args: [token] });
    const stays = (coins: readonly TokenBalance[], why: string) => {
      for (const h of coins) skipped.push({ symbol: h.symbol, reason: `${why} It is still in the vault ${vault}.` });
    };
    const fetchBack = async (coins: readonly TokenBalance[]): Promise<void> => {
      if (coins.length === 0) return;
      try {
        await giveBack(vault, coins.map((h) => ({ token: h.address })), data);
      } catch (e) {
        if (e instanceof Unheard) throw e;
        if (!(e instanceof TurnedBack)) {
          keepGas = true;
          // What was answered, without the operation itself quoted back.
          const why = errorText(e instanceof BaseError ? e.details || e.shortMessage : e).replace(/\s+/g, " ").slice(0, 200);
          // Another press would end the same way. Smaller rounds are not tried: they would spend on launch coins what the dollars still need to leave.
          if (/AA21|prefund/i.test(why)) return stays(coins, NEEDS_ETH);
          return stays(coins, `the vault for new coins did not give it back (${why}). Take money out once more for it.`);
        }
        if (coins.length === 1) return stays(coins, `this coin does not let itself be moved: ${e.message}.`);
        const half = coins.length >> 1;
        await fetchBack(coins.slice(0, half));
        return fetchBack(coins.slice(half));
      }
      for (const h of coins) await takeIn(h, "brought out of the vault for new coins by this recovery");
    };
    for (let i = 0; i < newCoins.holdings.length; i += MOST_BACK) {
      const some = newCoins.holdings.slice(i, i + MOST_BACK), stuck = await refusing(some, (h) => ({ to: vault, value: 0n, data: data(h.address) }));
      stays(stuck, "this coin does not let itself be moved out of the vault.");
      await fetchBack(some.filter((h) => !stuck.includes(h)));
    }
  }

  // ── AND LOOKED AT ONCE MORE ──────────────────────────────────────────────
  //
  // An amount from before those steps is too much when the agent bought in the
  // meantime, and then the transfer of all the dollars turns back; or it is too
  // little when it sold, and the rest stays behind without a word. What is there
  // now is what goes. Where no answer comes, the amount that was read stands.
  if (steps > 0) {
    const silent: string[] = [], list = sweepList(opts.chain.id, opts.extraTokens);
    const found = new Map((await holdingsOf(publicClient, account.address, list, silent)).map((b) => [b.address.toLowerCase(), b]));
    const asked = new Set(list.filter((t) => !silent.includes(t.symbol)).map((t) => t.address.toLowerCase()));
    const still = await Promise.all(plan.balances.map(async (b): Promise<TokenBalance | null> => {
      const at = b.address.toLowerCase(), now = found.get(at), came = arrived.get(at) ?? 0n;
      found.delete(at);
      let raw = now ? now.raw : asked.has(at) ? 0n : await heldBy(b.address, account.address);
      // JUST SEEN TO ARRIVE is not gone because the address that answers now is some blocks behind (giveBack).
      for (let again = 0; again < 8 && raw !== null && raw < came; again++) {
        await pause(500);
        raw = await heldBy(b.address, account.address);
      }
      if (raw !== null && raw < came) {
        keepGas = true;
        skipped.push({ symbol: b.symbol, reason: `${raw === 0n ? "it" : "a part of it"} has left the vault, but your account does not show it yet. Take money out once more for it.` });
      }
      if (raw === 0n) return null;
      if (now && raw === now.raw) return { ...now, note: now.note ?? b.note };
      if (raw === null || raw === b.raw) return b;
      return { ...b, raw, amount: b.note === NO_DECIMALS ? `${raw} raw units` : formatUnits(raw, b.decimals) };
    }));
    plan.balances = [...still.filter((b): b is TokenBalance => b !== null), ...found.values()];
    // Read after all: it goes along, so nothing is said to stay for it and no ETH waits for it.
    for (const name of unread.filter((n) => !silent.includes(n) && list.some((t) => t.symbol === n))) {
      unread.splice(unread.indexOf(name), 1);
      skipped.splice(skipped.findIndex((s) => s.symbol === name), 1);
      plan.unreadable = plan.unreadable.filter((n) => n !== name);
    }
  }
  if (unread.length > 0) keepGas = true;

  const movable: TokenBalance[] = [];
  for (const b of plan.balances) {
    try {
      await publicClient.simulateContract({
        address: b.address,
        abi: TRANSFER_ANY_RETURN,
        functionName: "transfer",
        args: [opts.to, b.raw],
        account: account.address,
      });
      movable.push(b);
    } catch (e) {
      // Redacted: these reasons reach the CLI's output and the web route's JSON,
      // and a viem error names the RPC or bundler URL with its key (redact-urls.ts).
      const msg = errorText(e);
      // NOT EVERY REVERT IS A TOKEN REFUSING TO MOVE.
      //
      // This regex was written when every leg was `token.transfer(...)`, where a
      // revert really does mean "this token will not move and the others still
      // should". Once a leg can be `vault.sweep(token)` the same regex swallows
      // a revert that means something completely different:
      //
      //   NotOwner()  — we are asking the WRONG VAULT. A different owner key, a
      //                 stale factory constant, or another account's vault. The
      //                 class book is untouched and the sweep would report
      //                 success, which is the failure this whole path exists to
      //                 prevent. Abort and name it.
      //   ZeroAmount() — an empty balance. Filtered out before the batch is
      //                 built; reaching here means a balance moved between the
      //                 read and the simulation, which is ordinary.
      //
      // Everything else keeps the original behaviour, including the fail-open
      // below: on an escape hatch, attempting a move that might fail beats
      // leaving money behind because a network call flaked.
      if (/NotOwner/.test(msg)) {
        throw new Error(
          `refusing to sweep: ${b.symbol} at ${b.address} answered NotOwner(). This owner key does ` +
            `not control that contract, so nothing here would move and reporting a successful ` +
            `recovery would be a lie. Check the owner key and the chain.`,
        );
      }
      if (/revert|execution reverted/i.test(msg)) {
        skipped.push({ symbol: b.symbol, reason: msg.replace(/\s+/g, " ").slice(0, 120) });
      } else {
        movable.push(b); // couldn't tell — try it rather than abandon it
      }
    }
  }

  // SO MANY IN ONE OPERATION and no more; the rest is named and waits for the next.
  for (const b of movable.splice(MOST_LEGS)) {
    keepGas = true;
    skipped.push({ symbol: b.symbol, reason: `one operation moves ${MOST_LEGS} tokens at most. It is still in your account: take money out once more for it.` });
  }
  const leg = (b: TokenBalance) => ({ to: b.address, value: 0n, data: encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [opts.to, b.raw] }) });
  for (const b of await refusing(movable, leg)) {
    movable.splice(movable.indexOf(b), 1);
    skipped.push({ symbol: b.symbol, reason: "it turns back every operation it is part of, so the rest goes without it. It is still in your account." });
  }
  // THE ETH AGAIN: the steps above were paid out of it, and what is still to be
  // fetched will be. Not known is not taken.
  const now = await Promise.all([publicClient.getBalance({ address: account.address }), publicClient.getGasPrice()]).catch(() => null);
  ({ sweep: nativeSweptWei, reserve: nativeReservedWei } = !now || keepGas ? { sweep: 0n, reserve: now?.[0] ?? plan.gasWei } : nativeSweep(...now, movable.length));

  if (movable.length === 0 && nativeSweptWei === 0n) {
    // NOT "the account is empty". Everything here is held; none of it would
    // move. Callers must be able to tell those apart — `skipped` is non-empty
    // and says why for each one.
    return { ...plan, txHash: null, to: opts.to, skipped, nativeSweptWei: 0n, nativeReservedWei };
  }

  // The ETH leg goes LAST: a plain value transfer with no calldata. Ordering it
  // after the token moves means a token that reverts unexpectedly takes the ETH
  // down with it rather than the reverse — the account keeps its gas money and
  // the sweep can simply be retried.
  const callOf = (coins: readonly TokenBalance[], wei: bigint) => account.encodeCalls([...coins.map(leg), ...(wei > 0n ? [{ to: opts.to, value: wei, data: "0x" as Hex }] : [])]);

  // ── SOMEBODY ELSE PAYS, WHERE SOMEBODY DOES ──────────────────────────────
  //
  // Only for the coins every withdrawal knows. One that only its owner knows
  // goes with the account's own ETH where there is enough of it, and everything
  // else goes with it then; otherwise it stays and is named.
  //
  // A NO STOPS HERE, before anything is signed: the owner agreed to a paper on which somebody else pays and all of the
  // ETH goes. The way with their own ETH is another paper, so they are asked again (a call without `sponsor`). Only
  // after a step they paid for themselves was it their own ETH all along, and then it pays for this one too.
  let paid: Awaited<ReturnType<typeof sponsored>> | null = null;
  if (opts.sponsor) {
    const listedAt = new Set(sweepList(opts.chain.id).map((t) => t.address.toLowerCase())), known = movable.filter((b) => listedAt.has(b.address.toLowerCase())), rest = movable.filter((b) => !known.includes(b));
    const held = now?.[0] ?? plan.gasWei, enough = now !== null && nativeSweep(...now, movable.length).sweep > 0n;
    if (known.length > 0 && (rest.length === 0 || !enough)) {
      // Nothing has to stay for the fee, so all of the ETH goes along, unless it is to fetch something later.
      const wei = now && !keepGas && rest.length === 0 ? held : 0n;
      try {
        paid = await sponsored(await callOf(known, wei));
        ({ sweep: nativeSweptWei, reserve: nativeReservedWei } = { sweep: wei, reserve: held - wei });
        movable.splice(0, movable.length, ...known);
        for (const b of rest) skipped.push({ symbol: b.symbol, reason: now ? NEEDS_ETH : ETH_UNREAD });
      } catch (e) {
        if (steps === 0) throw new Error(`refusing to recover: nobody paid the network fee (${errorText(e).slice(0, 200)}), and ${!now ? "the ETH in your account could not be read" : enough ? "the ETH in your account can pay it" : "there is not enough ETH in your account to pay it"}. Nothing was sent.`);
      }
    } else if (now && held === 0n) throw new Error("refusing to recover: nobody pays the network fee for these coins, and there is no ETH in your account to pay it. Nothing was sent.");
  }
  /** Taken only when it is this account's next operation, made the way this account is made, and does this and nothing else. */
  async function sponsored(callData: Hex) {
    const op = await opts.sponsor!(callData), [nonce, { factory, factoryData }] = await Promise.all([account.getNonce({ key: 0n }), account.getFactoryArgs()]);
    const same = (a?: string, b?: string) => (a ?? "").toLowerCase() === (b ?? "").toLowerCase();
    if (!same(op.sender, account.address) || !same(op.callData, callData) || BigInt(op.nonce) !== nonce || !same(op.factory, factory) || !same(op.factoryData, factoryData)) throw new Error("what came back is not this withdrawal");
    if (!/^0x[0-9a-f]{40}$/i.test(op.paymaster) || BigInt(op.paymaster) === 0n) throw new Error("what came back is not paid for");
    const n = (k: Exclude<keyof SponsoredOp, "factory" | "factoryData">) => BigInt(op[k]);
    return {
      sender: account.address, nonce, callData, ...(factory && factoryData ? { factory, factoryData } : {}), callGasLimit: n("callGasLimit"), verificationGasLimit: n("verificationGasLimit"), preVerificationGas: n("preVerificationGas"),
      maxFeePerGas: n("maxFeePerGas"), maxPriorityFeePerGas: n("maxPriorityFeePerGas"), paymaster: op.paymaster, paymasterData: op.paymasterData, paymasterVerificationGasLimit: n("paymasterVerificationGasLimit"), paymasterPostOpGasLimit: n("paymasterPostOpGasLimit"),
    };
  }

  // Signed out here: an owner who does not want to sign is not asked a second time for the other way.
  const signed = paid && { ...paid, signature: await account.signUserOperation({ ...paid, signature: "0x" }) };
  const userOpHash = await client.sendUserOperation(signed ?? { callData: await callOf(movable, nativeSweptWei) });
  const receipt = await heardOf(userOpHash);
  if (!receipt) {
    throw new Error(`the recovery was sent, operation ${userOpHash}, and no answer has come yet. Look at the destination before you try again.`);
  }
  if (!receipt.success) {
    throw new Error(`recovery UserOp reverted on-chain: ${userOpHash}`);
  }
  return {
    ...plan,
    balances: movable,
    txHash: receipt.receipt.transactionHash,
    to: opts.to,
    skipped,
    nativeSweptWei,
    nativeReservedWei,
  };
}
