/**
 * WHAT COINS CALL THEMSELVES, for the savings (thrift.ts): the symbol and the
 * name, as their own contracts say them now.
 *
 * All coins of a list are asked in one question. NOBODY WAITS FOR IT: the list
 * is made while a sale may be due, so what is not known yet comes with a later
 * look. An answer is kept for an hour and stands while it is asked again. What
 * could not be read is null, which the savings leave alone, and is asked again
 * after five minutes.
 *
 * Not the name a decision is written with: that one is decision-name.ts.
 */
import { erc20Abi, type PublicClient } from "viem";
import type { Called } from "./thrift";

type Token = `0x${string}`;
/** One answer a token, in the order they were asked. */
export type ReadNames = (tokens: readonly Token[]) => Promise<readonly (Called | null)[]>;

const KEPT_MS = 3_600_000, MISSED_MS = 300_000, GIVEN_UP_MS = 60_000;
/** A contract may call itself anything of any length. */
const LONGEST = 160;

/**
 * The reading itself: one multicall. A token that does not say both is null.
 *
 * WHOEVER SAID NOTHING IS ASKED AGAIN ALONE. Anybody can write a contract whose
 * name() uses up the gas of the whole question, and then nobody in it has said
 * anything: one such coin on the list left every coin without a name, and
 * nothing was bought for as long as it stood there.
 */
export const readNames = (client: () => Pick<PublicClient, "multicall">): ReadNames => async (tokens) => {
  const said = await ask(client, tokens);
  if (tokens.length < 2) return said;
  return Promise.all(said.map((one, i) => one ?? ask(client, [tokens[i]!]).then(([alone]) => alone ?? null, () => null)));
};

async function ask(client: () => Pick<PublicClient, "multicall">, tokens: readonly Token[]): Promise<(Called | null)[]> {
  const said = await client().multicall({
    contracts: tokens.flatMap((address) => [{ address, abi: erc20Abi, functionName: "symbol" }, { address, abi: erc20Abi, functionName: "name" }] as const),
    allowFailure: true,
    batchSize: 0,
  });
  const text = (i: number) => {
    const one = said[i];
    return one?.status === "success" && typeof one.result === "string" ? one.result.slice(0, LONGEST) : null;
  };
  return tokens.map((_, i) => {
    const symbol = text(2 * i), name = text(2 * i + 1);
    return symbol === null || name === null ? null : { symbol, name };
  });
}

export class ThriftNames {
  private readonly known = new Map<string, { at: number; called: Called | null }>();
  private asking: { since: number } | null = null;

  constructor(private readonly read: ReadNames, private readonly nowMs: () => number = Date.now) {}

  /**
   * What each of them calls itself: undefined while nobody has asked yet, null
   * when it could not be read. Starts the reading of what is due and never
   * waits, never throws.
   */
  of(tokens: readonly Token[]): (token: string) => Called | null | undefined {
    const now = this.nowMs();
    const due = [...new Set(tokens.map((t) => t.toLowerCase() as Token))].filter((t) => {
      const one = this.known.get(t);
      return !one || now - one.at >= (one.called ? KEPT_MS : MISSED_MS);
    });
    if (due.length && !(this.asking && now - this.asking.since < GIVEN_UP_MS)) this.ask(due, now);
    return (token) => this.known.get(token.toLowerCase())?.called;
  }

  private ask(due: readonly Token[], now: number): void {
    const mine = (this.asking = { since: now });
    // Nobody has listed it for a day: it is asked afresh if it ever comes back.
    for (const [token, { at }] of this.known) if (now - at >= 24 * KEPT_MS) this.known.delete(token);
    const keep = (said: readonly (Called | null)[] | null) => {
      if (this.asking !== mine) return;
      this.asking = null;
      due.forEach((t, i) => this.known.set(t, { at: now, called: said?.[i] ?? null }));
    };
    void Promise.resolve().then(() => this.read(due)).then(keep, () => keep(null));
  }
}
