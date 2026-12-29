/**
 * WHAT THE VAULT SAYS A HELD COIN COST, AND SINCE WHEN. Both change only with
 * the number of coins held, so an answer counts for as long as that number
 * stands and nothing was booked meanwhile. Asked anew at every look, one
 * question nobody answered ended the look for every coin that is held: on a
 * local copy of the chain a stop came 131 seconds after the fall instead of 28.
 */
export interface VaultSays { cost: bigint; entryAt: bigint }

export function createVaultMemory(ask: (vault: `0x${string}`, token: `0x${string}`) => Promise<VaultSays>) {
  let said = new Map<string, VaultSays & { held: bigint }>();
  return {
    /** Rejects as `ask` does where nothing is known yet: a coin of unknown cost is no coin that is not held. */
    async of(vault: `0x${string}`, token: `0x${string}`, held: bigint): Promise<VaultSays> {
      const book = said, key = `${vault}|${token}`.toLowerCase(), was = book.get(key);
      if (was?.held === held) return was;
      const now = await ask(vault, token);
      // Written into the book it was asked for: one that was closed meanwhile is read by nobody.
      book.set(key, { ...now, held });
      return now;
    },
    /** A trade was booked: everything is asked once more. */
    forget(): void { said = new Map(); },
  };
}
