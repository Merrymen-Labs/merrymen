/**
 * AN OWNER'S SALE: how much of what is held it sells, and from where.
 *
 * A coin can lie in two places at once, the account and the vault of the
 * new-coin route, and the book shows one row for both. One sale leaves from one
 * of them; the vault's part goes first, as in the strategy's own exits.
 */
export interface Held {
  /** All of it, wherever it lies. */
  rawBalance: bigint;
  /** What the book carries it at: its worth, or for a coin nobody can price what was paid for it. */
  valueUsdg: bigint;
}

export interface Sale {
  sellAmountRaw: bigint;
  notionalUsdg: bigint;
  /** Where it leaves from. */
  from: "vault" | "account";
  /** Less than was asked for lies where it leaves from: all that lies there goes. */
  all: boolean;
  /** And what of the holding then still lies in the other place, at the same worth. */
  restUsdg: bigint;
}

/** `vaultRaw` is what of the holding lies in the vault. Null when there is nothing to sell. */
export function saleOf(wantUsdg: bigint, held: Held, vaultRaw: bigint): Sale | null {
  const inVault = vaultRaw > 0n;
  const raw = inVault && vaultRaw < held.rawBalance ? vaultRaw : held.rawBalance;
  if (raw <= 0n) return null;
  const value = (held.valueUsdg * raw) / held.rawBalance;
  const part = wantUsdg < value;
  return {
    sellAmountRaw: part ? (raw * wantUsdg) / value : raw,
    notionalUsdg: part ? wantUsdg : value,
    from: inVault ? "vault" : "account",
    all: !part,
    restUsdg: part ? 0n : held.valueUsdg - value,
  };
}
