/**
 * WHAT A PAPER TRADE WOULD REALLY HAVE BROUGHT. The chain's own quoting contract is asked, 300 blocks after the look
 * (about half a minute, as an order would land), how much comes out: the pool's fee and the price the trade itself moves
 * are in its answer. The network's fee and the way over ether are taken off besides (book.ts).
 *
 * It is asked at a block that is past, so it says the same whenever it is asked: a trade that was interrupted between its
 * look and its price is priced later at the very same block.
 *
 * WHAT PAPER CANNOT SEE: a coin whose own contract refuses a sale or keeps a share of every transfer. The quote speaks of
 * the pool alone.
 */
import { CASH, UNISWAP } from "../../../packages/core/src/index";
import { Refused, type Line } from "./look";
import type { Coin } from "./market";

export const FILL_BLOCKS = 300;

const word = (x: string | bigint) => (typeof x === "bigint" ? x.toString(16) : x.slice(2).toLowerCase()).padStart(64, "0");

/** How much comes out for `amount`, smallest units. Null: nobody would fill it. */
async function quote(line: Line, from: string, to: string, amount: bigint, fee: number, block: number): Promise<bigint | null> {
  if (amount <= 0n) return null;
  try {
    // quoteExactInputSingle((tokenIn, tokenOut, amountIn, fee, sqrtPriceLimitX96))
    const said = await line.ask("eth_call", [{ to: UNISWAP.v3QuoterV2, data: `0xc6a5026a${word(from)}${word(to)}${word(amount)}${word(BigInt(fee))}${word(0n)}` }, `0x${block.toString(16)}`]);
    const out = typeof said === "string" && said.length >= 66 ? BigInt(said.slice(0, 66)) : 0n;
    return out > 0n ? out : null;
  } catch (e) {
    if (e instanceof Refused) return null;
    throw e;
  }
}
const cashOf = (c: Coin) => (c.weth ? CASH.WETH : CASH.USDG);
/** The coins for `cash` at `look` block + 300. */
export const buyQuote = (line: Line, c: Coin, cash: bigint, block: number) => quote(line, cashOf(c), c.token, cash, c.fee, block + FILL_BLOCKS);
/** The cash for `coins`. */
export const sellQuote = (line: Line, c: Coin, coins: bigint, block: number) => quote(line, c.token, cashOf(c), coins, c.fee, block + FILL_BLOCKS);
