/**
 * WHOSE HAND SIGNS A WITHDRAWAL, and for which account. First match wins:
 *
 *   1. the server holds a permission, made with this sign-in      the sign-in
 *   2. the server holds one, made with a recovery key             that key, saved here or typed
 *   3. the server holds none, but one saved here is theirs        whoever made it
 *   4. nobody can name the account (stopped, in a new browser)    the sign-in, for the account worked out from its wallet
 *   5. they are signed in, and the wallet of that sign-in is not  "Connect once more, so I can sign."
 *   6. the permission was made with another email or X            name both, offer either
 *
 * This only chooses where to look and whom to ask. It lets nobody in: before
 * anything is sent the server works the account out from the signature, and
 * refuses when it is not the one shown (recover-client.ts getRecoveryTicket).
 *
 * An email or X sign-in has no recovery key at all, so `key` is never the
 * answer for a permission made with one: a key box would ask for a thing that
 * does not exist.
 */
import type { AccountState } from "@/terminal/account-state";

/** What is known of an account: `account.status.grant`, or a permission saved in this browser. */
export interface KnownAccount {
  smartAccount?: string;
  chainId?: number;
  owner?: string;
  grantTokens?: readonly string[];
  binding?: { version?: string } | null;
  /** With these a permission names the vault for new coins (`grantTrencher`). */
  grantFeatures?: readonly string[];
  trencherVaultAddress?: string;
  trencherFactoryAddress?: string;
}

/**
 * What the server names for this login: the permission in force or, after a
 * stop, the account that had the last one (SERVER.md, "after a stop"). Null is
 * "nobody could name one", never "there is none".
 */
export function knownAccount(account: AccountState | null | undefined): KnownAccount | null {
  return account?.status.grant ?? account?.status.last ?? null;
}

export type Hand =
  /** `account` null: nothing names it, and it has to be worked out from the sign-in's wallet. */
  | { hand: "sign-in"; account: KnownAccount | null }
  /** `account` null: only a key can say which account this is. */
  | { hand: "key"; account: KnownAccount | null }
  | { hand: "connect"; account: KnownAccount | null }
  | { hand: "other-sign-in"; account: KnownAccount };

export function whoSigns({ server, saved, signIn, session }: {
  /** The permission the server holds for this login. */
  server?: KnownAccount | null;
  /** The permission saved in this browser, already known to be theirs. */
  saved?: KnownAccount | null;
  /** The address of the email or X wallet connected here, or null when there is none. */
  signIn: string | null;
  /** True when they are signed in with us, on a site that has email and X. */
  session?: boolean;
}): Hand {
  const account = server?.smartAccount ? server : saved?.smartAccount ? saved : null;
  if (!account) {
    if (signIn) return { hand: "sign-in", account: null };
    return { hand: session ? "connect" : "key", account: null };
  }
  const theirs = !!signIn && account.owner?.toLowerCase() === signIn.toLowerCase();
  if (theirs) return { hand: "sign-in", account };
  // Made with an email or X wallet that is not the one connected here.
  if (account.binding?.version === "privy-did-owner-v1" && account.owner) {
    return signIn ? { hand: "other-sign-in", account } : { hand: "connect", account };
  }
  // A record that does not name its owner is for whoever is here, as it always was.
  if (!account.owner && signIn) return { hand: "sign-in", account };
  return { hand: "key", account };
}
