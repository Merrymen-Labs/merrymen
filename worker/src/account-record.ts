/**
 * WHAT THE LEDGER KNOWS OF ONE ACCOUNT ITSELF: which chain it is on, and whose
 * key owns it. Neither ever changes for an account.
 *
 * ASKED BY THE ACCOUNT, NEVER BY THE OWNER. Hosted, that owner is often a key
 * the browser made, so looking an agent up by it finds nobody's
 * (web/src/lib/agent-for.ts). Whose agent an account is, the grant and identity
 * stores say; this describes an account they have already named.
 *
 * Null when the ledger has no such account, or a row that cannot say both.
 * Throws when it cannot be read.
 */
import type { Db } from "./db";

export interface AccountRecord {
  smartAccount: string;
  chainId: number;
  owner: string;
}

const ADDRESS = /^0x[0-9a-f]{40}$/i;

export async function readAccountRecord(db: Db, account: string): Promise<AccountRecord | null> {
  // Any spelling: signing again can change how an account is written, not which it is.
  const row = (await db
    .prepare("SELECT smart_account, chain_id, owner_address FROM agents WHERE LOWER(smart_account) = ? ORDER BY granted_at DESC LIMIT 1")
    .get(account.toLowerCase())) as { smart_account: string; chain_id: number; owner_address: string } | undefined;
  if (!row || !ADDRESS.test(row.owner_address) || !(Number(row.chain_id) > 0)) return null;
  return { smartAccount: row.smart_account, chainId: Number(row.chain_id), owner: row.owner_address };
}
