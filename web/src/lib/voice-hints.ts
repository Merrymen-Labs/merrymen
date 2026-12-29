/**
 * THE WORDS A SPEECH SERVICE WOULD OTHERWISE SPELL WRONG.
 *
 * Coin names are not in any dictionary, so the names of what the owner holds go
 * along with the recording, after our own few words. Names only: no address, no
 * amount, no price, nothing that says whose they are.
 */
import type { Db } from "../../../worker/src/db";
import { readPositionLabels } from "./position-labels";

const OURS = ["Merrymen", "Merryman", "$MERRYMEN", "USDG", "Robinhood Chain", "memecoin", "Telegram"];

/** The service reads at most 224 of its own word pieces; this stays well under. */
const MOST_CHARS = 420;
const MOST_COINS = 24;

/** A coin's name is chosen by whoever made the coin: letters, digits and a few signs, and not a long one. */
const PLAIN = /^[\p{L}\p{N}$][\p{L}\p{N} .&'$-]{0,23}$/u;
/** The ledger's own shorthand for a coin it has no name for. */
const SHORTHAND = /^T[0-9A-F]{11}$/i;

export function voiceHints(coins: readonly string[]): string {
  const names = [...new Set(coins)].filter((c) => PLAIN.test(c) && !SHORTHAND.test(c) && !/^0x/i.test(c) && !OURS.includes(c));
  let line = OURS.join(", ");
  for (const name of names.slice(0, MOST_COINS)) {
    if (line.length + name.length + 3 > MOST_CHARS) break;
    line += `, ${name}`;
  }
  return line + ".";
}

/** What this agent holds, by name. A failed read is no names: a hint is a help, never a condition. */
export async function heldCoinNames(db: Db | null, account: string): Promise<string[]> {
  if (!db) return [];
  try {
    const rows = (await db
      .prepare("SELECT symbol, token FROM positions WHERE agent_id = ? ORDER BY value_usdg DESC LIMIT ?")
      .all(account, MOST_COINS)) as { symbol: string; token: string | null }[];
    const tokens = rows.map((r) => r.token);
    // Either book's name will do: this is about spelling, not about money.
    const live = await readPositionLabels(db, account, "live", tokens);
    const practice = await readPositionLabels(db, account, "paper", tokens);
    return rows.map((r) => {
      const token = (r.token ?? "").toLowerCase();
      return live.get(token) ?? practice.get(token) ?? r.symbol;
    });
  } catch {
    return [];
  }
}
