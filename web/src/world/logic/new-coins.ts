/**
 * THE VAULT FOR NEW COINS, ON THE WAY OUT. Coins that nobody named lie in a
 * contract of its own. The press that takes the money out empties it into the
 * account first, and from there everything leaves together
 * (worker/src/recover.ts). Pure.
 */
import { grantTrencher, robinhoodChain } from "@merrymen/core";
import type { BrowserPlan, BrowserWallet } from "@/lib/recover-client";
import { TRENCHER_FACTORY } from "@/lib/trencher-permission";
import type { KnownAccount } from "./who-signs";

/** What was found there, as the command line prints it too (recover-cli.ts). */
export interface NewCoins {
  /** Null: it could not be found out, which is not "there is none". */
  vault: string | null;
  note: string | null;
  holdings: { token: string; symbol: string; amount: string; note?: string }[];
}

/** What the engine calls it when it could not be read. A coin in it is "PEPE in the vault for new coins". */
export const NEW_COIN_VAULT = "the vault for new coins";
/** And its past: which coins it gave back to the account, when a way out broke off after that step. */
export const NEW_COIN_PAST = "what the vault for new coins gave back";
export const ofNewCoins = (label: string) => label === NEW_COIN_VAULT || label === NEW_COIN_PAST || label.endsWith(` in ${NEW_COIN_VAULT}`);

/**
 * Where to look for it: the vault that a permission of this very account names,
 * and the factory, which knows it after a stop too. Undefined off the main
 * network, where there are none.
 */
export function newCoinsAt(account: string, chainId: number, permissions: readonly (KnownAccount | null | undefined)[]): BrowserWallet["newCoinVault"] {
  if (chainId !== robinhoodChain.id) return undefined;
  const theirs = permissions.find((p) => p?.smartAccount?.toLowerCase() === account.toLowerCase() && (p.chainId ?? chainId) === chainId && grantTrencher(p));
  return { vault: grantTrencher(theirs)?.vault, factory: TRENCHER_FACTORY };
}

/** How many transactions the way out takes: what lies in a vault goes into the account first, so many coins at a time, and then all of it leaves in one. */
export const stepsOut = (inClassVault: number, newCoins: number) => Math.ceil(inClassVault / 60) + Math.ceil(newCoins / 20) + 1;

/** What the engine found, in the same shape a server sends it. */
export const newCoinsFound = (found: BrowserPlan["newCoinVault"]): NewCoins | null | undefined =>
  found && {
    vault: found.vault, note: found.note,
    holdings: found.holdings.map((h) => ({ token: h.address, symbol: h.symbol, amount: h.amount, ...(h.note ? { note: h.note } : {}) })),
  };

/** What its owner was shown there goes along with the press: the engine leaves the ETH beside a coin that it cannot find again, because fetching it is paid with that ETH. */
export const withShown = (w: BrowserWallet, shown: NewCoins["holdings"]): BrowserWallet =>
  w.newCoinVault ? { ...w, newCoinVault: { ...w.newCoinVault, shown: shown.map((h) => h.token) } } : w;

/**
 * NOTHING THAT WAS SHOWN GOES MISSING WITHOUT A WORD. The engine looks once more
 * when it sends. What it cannot read then stays where it is, and it names the
 * vault and not the coins, so they are named here, beside the ones that would
 * not move.
 */
export function withUnlooked<T extends { skipped?: { symbol: string; reason: string }[]; unreadable?: string[] }>(sent: T, shown: NewCoins | null | undefined): T {
  const unread = sent.unreadable ?? [];
  const left = (shown?.holdings ?? []).filter((h) => unread.includes(NEW_COIN_VAULT) || unread.includes(`${h.symbol} in ${NEW_COIN_VAULT}`));
  if (left.length === 0) return sent;
  return { ...sent, skipped: [...(sent.skipped ?? []), ...left.map((h) => ({ symbol: h.symbol, reason: "the vault for new coins could not be read when the rest was sent, so it was left where it is. Take money out once more for it." }))] };
}
