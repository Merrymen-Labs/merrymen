/**
 * IS THIS MONEY GOING HOME, AND NOTHING ELSE? Only then does the house pay its network fee.
 *
 * The relay's own question (recovery-shape.ts) is who may use it, and there the owner pays: any destination will do, and
 * a vault's own steps pass too. Here somebody else pays, so all of it has to be named beforehand: transfers of coins on
 * our own list, each once and more than nothing, then at most the ETH, all to ONE address, and that address one of the
 * owner's own wallets, as the server knows them.
 *
 * THE WHOLE OF IT IS BUILT AGAIN with the SDK's own encoder and compared, so nothing can hide behind a decoder that
 * passes over trailing bytes, an odd offset or an execution mode of its own.
 */
import { encodeCallDataEpV07 } from "@zerodev/sdk";
import { CASH, MERRYMEN_TOKEN } from "@merrymen/core";
import type { Hex } from "viem";
import { legsOf } from "./recovery-shape";

/** `transfer(address,uint256)`: those four bytes, one address in its word, one amount, and nothing behind it. */
const TRANSFER = /^0xa9059cbb0{24}([0-9a-f]{40})([0-9a-f]{64})$/;
/** As many as the relay lets through in one operation. */
const MOST_LEGS = 64;

/**
 * ENOUGH TO PAY A FEE FOR, about a dollar: an account with dust in it is made for nothing, and enough of them would use up
 * everybody's day. A thousandth of a share stands for it, and a thousand $MERRYMEN. That it is really there is what
 * the gas estimate finds out: a transfer of more than the account has turns back.
 */
export function worthPaying(coin: string, raw: bigint): boolean {
  const at = coin.toLowerCase();
  return raw >= (at === CASH.USDG.toLowerCase() ? 1_000_000n : at === MERRYMEN_TOKEN.address.toLowerCase() ? 1_000n * 10n ** 18n : 10n ** 15n);
}

export type HomeShape = { ok: true; to: Hex } | { ok: false; why: string };

/** `to`: the owner's own wallets. `coins`: the ones we know. Both in lower case. */
export async function sponsoredShape(callData: Hex, may: { to: ReadonlySet<string>; coins: ReadonlySet<string> }): Promise<HomeShape> {
  const no = (why: string): HomeShape => ({ ok: false, why }), legs = legsOf(callData);
  if (!Array.isArray(legs)) return no(legs.why);
  if (legs.length === 0 || legs.length > MOST_LEGS) return no("nothing to send, or too much for one operation");
  const homes = new Set<string>(), coins = new Set<string>();
  let worth = false;
  for (const [i, leg] of legs.entries()) {
    const at = leg.to.toLowerCase();
    if (leg.data === "0x") {
      if (i === 0 || i !== legs.length - 1 || leg.value === 0n) return no("ETH goes last, once, and only along with a coin");
      homes.add(at);
      continue;
    }
    const sent = TRANSFER.exec(leg.data.toLowerCase());
    if (!sent) return no("a call that is no plain transfer");
    if (leg.value !== 0n) return no("a transfer that carries ETH");
    if (BigInt(`0x${sent[2]}`) === 0n) return no("a transfer of nothing");
    if (!may.coins.has(at)) return no("a coin that is not on our list");
    if (coins.has(at)) return no("the same coin twice");
    coins.add(at);
    worth ||= worthPaying(at, BigInt(`0x${sent[2]}`));
    homes.add(`0x${sent[1]}`);
  }
  const [to] = homes;
  if (homes.size !== 1 || !to || !may.to.has(to)) return no("it does not go to one wallet of the account's owner");
  if (!worth) return no("less than a fee is paid for");
  const again = await encodeCallDataEpV07(legs.map((l) => ({ to: l.to, value: l.value, data: l.data })));
  return again.toLowerCase() === callData.toLowerCase() ? { ok: true, to: to as Hex } : no("not written the way a withdrawal is");
}
