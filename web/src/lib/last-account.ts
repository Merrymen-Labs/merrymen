/**
 * THE ACCOUNT OF AN AGENT THAT WAS STOPPED, so its owner finds their money
 * again: which account, on which chain, whose key owns it, and which coins may
 * still be in it. What is really there the browser reads from the chain, and
 * nothing here signs or moves anything.
 *
 * NO ANSWER IS NOT "THERE IS NONE". It means nobody could name the account:
 * there never was one, its worker never ran, or we could not read it. The
 * withdrawal then works the account out from the sign-in, as it always did.
 *
 * ONLY THE NEWEST. When the ledger does not know that one, an older one is not
 * offered in its place: it would look like all there is, and be the wrong
 * purse. A Perps account is never it.
 *
 * Server only: it opens the stores and the ledger.
 */
import { CASH, MORPHO, STOCK_TOKENS } from "@merrymen/core";
import { getIdentityStore } from "@merrymen/identity-store";
import { readAccountRecord } from "../../../worker/src/account-record";
import type { Db } from "../../../worker/src/db";
import { withReadDb } from "./ledger";
import { accountsIn, LOCAL, ownCoins, type Asker } from "./own-agent";
import { positionTokenAddress } from "./position-labels";

export interface LastAccount {
  smartAccount: string;
  chainId: number;
  /** The address that owns the account: the wallet of their sign-in, or the recovery key made for it. */
  owner: string;
  /** Coins to look for, by address, the likeliest first. Absent when we could not read them. Never a promise that there are no others. */
  grantTokens?: string[];
  /** Said when the owner is the wallet of their email or X sign-in, as a permission made with it says: there is no recovery key to ask for. */
  binding?: { version: "privy-did-owner-v1" };
}

/**
 * A withdrawal looks for fifty coins besides the ones it knows (worker
 * recover.ts sweepList) and passes over the rest without a word. This leaves
 * room for what the browser saved and for an address the owner types.
 */
const MOST_COINS = 40;
/** What every withdrawal looks for by itself. */
const KNOWN = new Set([CASH.USDG, MORPHO.steakhouseUsdgVault, ...STOCK_TOKENS.map((t) => t.address)].map((a) => a.toLowerCase()));

export async function readLastAccount(asker: Asker): Promise<LastAccount | null> {
  try {
    const identity = asker === LOCAL ? null : await getIdentityStore().get(asker);
    if (asker !== LOCAL && !identity?.accounts.length) return null;
    return await withReadDb(async (db) => {
      if (!db) return null;
      const [newest] = await accountsIn(db, { asker, grant: null, accounts: identity?.accounts ?? [] });
      const record = newest ? await readAccountRecord(db, newest) : null;
      if (!record) return null;
      const coins = await coinsOf(db, record.smartAccount, asker).catch(() => null);
      const bySignIn = !!identity?.social && record.owner.toLowerCase() === asker.toLowerCase();
      return {
        ...record,
        ...(coins ? { grantTokens: coins } : {}),
        ...(bySignIn ? { binding: { version: "privy-did-owner-v1" as const } } : {}),
      };
    }, "spot");
  } catch {
    return null;
  }
}

/** What it held when it last reported, then what it bought with real money, the newest first, then what its owner added by hand. */
async function coinsOf(db: Db, account: string, asker: Asker): Promise<string[]> {
  const mine = account.toLowerCase();
  const held = (await db
    .prepare("SELECT token FROM positions WHERE LOWER(agent_id) = ? AND raw_balance <> '0' ORDER BY value_usdg DESC LIMIT 100")
    .all(mine)) as Array<{ token: string }>;
  // An order that was only sent may still land after the stop, so it counts here.
  const bought = (await db
    .prepare(
      `SELECT LOWER(buy_token) AS token, MAX(created_at) AS last_at FROM trades
        WHERE LOWER(agent_id) = ? AND status IN ('landed', 'submitted') AND buy_token IS NOT NULL
        GROUP BY LOWER(buy_token) ORDER BY last_at DESC LIMIT 100`,
    )
    .all(mine)) as Array<{ token: string }>;
  const own = await ownCoins(asker);
  const coins = [...held.map((r) => r.token), ...bought.map((r) => r.token), ...own]
    .map(positionTokenAddress)
    .filter((c): c is string => c !== null && !KNOWN.has(c));
  return [...new Set(coins)].slice(0, MOST_COINS);
}
