/** The ledger key stays separate from the token's display metadata. */
export interface PositionIdentity {
  symbol: string;
  token?: string | null;
  displaySymbol?: string | null;
}
