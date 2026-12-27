/**
 * THE PLACES IN THE FINDER. Robinhood Chain fills one, and the others take a part
 * each: `solana` finds coins there (saveCoins, savePools, saveNow),
 * `second` asks somebody else for the same prices (saveSecondPrices), `safety`
 * answers the four questions (saveFacts, saveHolders). See store.ts.
 *
 * A part decides for itself, by its own variable, whether it does anything.
 */
import type { Db } from "../db";
import type { Line } from "./rpc";
import { SafetyReader } from "./safety";
import { SecondSource } from "./second";
import { SolanaReader } from "./solana";

export interface FinderCtx {
  /** For reading. */
  db: Db;
  /** One transaction, one after the other for the whole finder, on the connection that holds its lock: a copy that lost the lock cannot write. */
  write<T>(fn: (db: Db) => Promise<T>): Promise<T>;
  /** Robinhood Chain. `ride` costs no request of its own. */
  line: Line;
  say(text: string): void;
}
export interface FinderPart {
  /** Its row in `finder_mark`, where its beat and its last fault stand. */
  name: string;
  everyMs: number;
  /** One round. `again`: do not wait, there is more. `note`: a few words for the line of health. A fault is thrown; the part is asked again, later each time. */
  pass(ctx: FinderCtx): Promise<{ again?: boolean; note?: string } | void>;
}

const on = (name: string) => process.env[name]?.trim() === "1";
export const solana: FinderPart | null = on("MERRYMEN_FINDER_SOLANA") ? new SolanaReader() : null;
export const second: FinderPart | null = on("MERRYMEN_FINDER_SECOND") ? new SecondSource() : null;
export const safety: FinderPart | null = on("MERRYMEN_FINDER_SAFETY") ? new SafetyReader() : null;
