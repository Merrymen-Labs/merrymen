/**
 * THE REAL ACCOUNT AS THE RAIL SEES IT: how much USDG it has, and whether it
 * holds anything beside it (exec-mode.ts `cashUsdg` and `holdsAssets`).
 *
 * A live tick reads both itself. This keeps the answers for the ticks that do
 * not: the first of a process, and every one on practice, where nothing else
 * looks at the real account.
 *
 * WHY "ANYTHING BESIDE IT". A balance of exactly zero used to be the whole
 * test. An agent that had just put its last USDG into shares, or parked it in
 * the savings vault, was moved to practice on the spot: no take-profit, no
 * stop, no withdrawal from the vault, and pretend fills in their place.
 *
 * WHY A ZERO IS ASKED ABOUT AGAIN. The flow reconciler reads the balance on
 * live ticks only. Once it had read zero the agent practised, so nothing ever
 * replaced the figure, and money sent to the account went unseen until the
 * process restarted.
 *
 * WHAT IT NEVER DOES is hand its reading to the reconciler. Whether a change of
 * cash is a deposit, a trade or a withdrawal is decided there and only there.
 * This says which rail to be on; the live tick that follows does the booking.
 */

export interface RailLook {
  /** The account's USDG, from the chain. Throws when the chain does not say. */
  cashUsdg(): Promise<bigint>;
  /**
   * Whether it holds shares, coins or vault units. Asked only beside a zero, and
   * only before a live tick has read the book. Throws when that cannot be told.
   */
  holdsAssets(): Promise<boolean>;
}

export class RailAccount {
  private account: string | null = null;
  private cash: bigint | null = null;
  private readAt = 0;
  private held: boolean | null = null;

  /** `everyMs`: how long a reading stands while nothing else reads the account. */
  constructor(private readonly everyMs: number) {}

  /**
   * A live tick read the whole book off the chain, which outranks any record.
   *
   * ITS CASH AS WELL. The reconciler still says zero while the tick that found
   * the money is running. An agent whose last holding was gone by then was moved
   * to practice halfway through that tick: the deposit was not booked, a fee was
   * charged on it as profit, and the buys that followed were pretend ones.
   */
  sawBook(holdsAssets: boolean, cashUsdg: bigint, now = Date.now()): void {
    this.held = holdsAssets;
    this.cash = cashUsdg;
    this.readAt = now;
  }

  /**
   * The cash the rail judges by. The reconciler's figure while there is money in
   * it. A zero, or nothing yet, gives way to a later reading of the account's own.
   */
  cashUsdg(reconciled: bigint | null): bigint | null {
    return reconciled !== null && reconciled > 0n ? reconciled : (this.cash ?? reconciled);
  }

  holdsAssets(): boolean {
    return this.held === true;
  }

  /**
   * Look at the account, when nothing else will. Called at the top of every tick,
   * before anything asks which rail it is on.
   *
   * A LOOK THAT FAILS CHANGES NOTHING, and a zero whose holdings cannot be told
   * is a look that failed: unknown is not unfunded, and an agent holding real
   * shares must never be moved to practice by a read that did not happen.
   */
  async observe(account: string, reconciled: bigint | null, look: RailLook, now = Date.now()): Promise<void> {
    // One account's answers say nothing about another's.
    if (account !== this.account) {
      this.account = account;
      this.cash = null;
      this.held = null;
    }
    // It is on the live rail as far as its money goes, and live ticks read the
    // account. Dropped, or a later zero would be answered with cash long spent.
    if (reconciled !== null && (reconciled > 0n || this.held)) {
      this.cash = null;
      return;
    }
    // Money found beside a reconciled zero is asked about on every tick: either
    // the live tick it opens the way for books it now, or it has gone again.
    const settled = this.cash !== null && !(reconciled === 0n && this.cash > 0n);
    if (settled && now - this.readAt < this.everyMs) return;
    this.readAt = now;
    try {
      const cash = await look.cashUsdg();
      if (cash === 0n && this.held === null) this.held = await look.holdsAssets();
      this.cash = cash;
    } catch {
      // Neither a zero nor an empty account.
    }
  }
}
