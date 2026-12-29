/**
 * WHAT IS HELD IS WATCHED UNTIL IT IS SOLD.
 *
 * The watched list is made from the owner's settings, and on the route for new
 * coins also from what is traded there right now. What leaves the list is not
 * to be bought any more, but it is not gone: it still has its worth, its stop
 * and its owner, who may want to sell it.
 *
 * So what the book holds and the list does not name is watched beside the list,
 * under the name the book keeps it by and at the address it was bought at. It
 * can be sold and never bought (AgentLimits.exitOnly), and it holds nothing up:
 * without a price it is carried at what was paid, and a contract that has not
 * answered for its balance for a whole day is let go of.
 */
import { CASH, isEnergyReserveToken, type StockToken } from "../../packages/core/src/index";

export const SILENT_MS = 24 * 3_600_000;

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const has = (tokens: readonly { address: string }[], address: string) => tokens.some((t) => same(t.address, address));

export class HeldOffList {
  /** What is watched beside the list now. */
  tokens: StockToken[] = [];
  private watched: readonly StockToken[] = [];
  private readonly decimals = new Map<string, number>();
  private readonly silentSince = new Map<string, number>();

  constructor(
    /** What is known without asking. Its names belong to nobody else. */
    private readonly registry: readonly StockToken[],
    private readonly readDecimals: (token: `0x${string}`) => Promise<number>,
    private readonly now: () => number = Date.now,
  ) {}

  /**
   * `list` is what is on the list now, `held` what the book holds (store.ts
   * heldTokens), or null when it did not say: then what was watched beside the
   * list stays. Answers what left the list since the last look and what is let
   * go of, so that the owner can be told once.
   */
  async look(
    list: readonly StockToken[],
    held: readonly { symbol: string; token: string | null }[] | null,
  ): Promise<{ left: StockToken[]; letGo: StockToken[] }> {
    const before = this.tokens;
    for (const t of list) this.silentSince.delete(t.address.toLowerCase());
    if (held === null) {
      this.tokens = before.filter((t) => !has(list, t.address));
      return { left: [], letGo: [] };
    }
    const kept: { symbol: string; address: `0x${string}` }[] = [];
    for (const { symbol, token } of held) {
      if (!token || !/^0x[0-9a-fA-F]{40}$/.test(token) || same(token, CASH.USDG) || isEnergyReserveToken(token)) continue;
      if (has(list, token) || has(kept, token)) continue;
      // Everything here goes by its name, so a name another coin has is that coin's.
      if ([...this.registry, ...list, ...kept].some((t) => !same(t.address, token) && t.symbol.toUpperCase() === symbol.toUpperCase())) continue;
      kept.push({ symbol, address: token as `0x${string}` });
    }
    const known = (await Promise.all(kept.map((k) => this.describe(k.symbol, k.address)))).filter((t) => t !== null);
    const silent = (t: StockToken) => this.now() - (this.silentSince.get(t.address.toLowerCase()) ?? Infinity) > SILENT_MS;
    const beside = known.filter((t) => !silent(t));
    const letGo = known.filter((t) => silent(t) && has(before, t.address));
    const left = beside.filter((t) => has(this.watched, t.address) && !has(before, t.address));
    this.tokens = beside;
    this.watched = [...list, ...beside];
    return { left, letGo };
  }

  /** The balances of `asked` were read, and these symbols did not answer. When nobody did, it is not the coin's doing. */
  heard(asked: readonly StockToken[], unread: readonly string[]): void {
    if (asked.every((t) => unread.includes(t.symbol))) return;
    for (const t of this.tokens) {
      const key = t.address.toLowerCase();
      if (!unread.includes(t.symbol)) this.silentSince.delete(key);
      else if (!this.silentSince.has(key)) this.silentSince.set(key, this.now());
    }
  }

  /** Is this price worth holding the tick for? Not for what is off the list, and not for what never had a feed. */
  waitsForPrice(token: string, list: readonly StockToken[]): boolean {
    const t = list.find((w) => same(w.address, token));
    return t !== undefined && t.chainlinkFeed !== null && !has(this.tokens, token);
  }

  /** Null when the token did not say its decimals: it is asked again at the next look. */
  private async describe(symbol: string, address: `0x${string}`): Promise<StockToken | null> {
    const known = [...this.registry, ...this.watched].find((t) => same(t.address, address));
    if (known) return { ...known, symbol };
    let decimals = this.decimals.get(address.toLowerCase());
    if (decimals === undefined) {
      decimals = await this.readDecimals(address).catch(() => NaN);
      if (!Number.isInteger(decimals) || decimals < 0 || decimals > 36) return null;
      this.decimals.set(address.toLowerCase(), decimals);
    }
    return { symbol, name: symbol, address, chainlinkFeed: null, kind: "memecoin", decimals };
  }
}
