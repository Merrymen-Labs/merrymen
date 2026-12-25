/** WHERE IT MAY GO. The address is looked at as it is typed: whole, spelled right, and somebody's wallet. What cannot be paid is said before anything is asked. Pure. */
import { isAddress } from "viem";
import { isAddr, normalizeAddr } from "@/lib/address";

export type Where = "none" | "part" | "typo" | "own" | "coin" | "ok";
/** Written all in capitals it is the same address, only without its own spelling check. */
export const cleaned = (typed: string): string => { const a = normalizeAddr(typed); return isAddr(typed) && /^0x[0-9A-F]{40}$/.test(a) ? a.toLowerCase() : typed; };
export function whereOf(typed: string, known: { account?: string | null; coins?: readonly (string | null | undefined)[] }): Where {
  if (!typed.trim()) return "none"; if (!isAddr(typed)) return "part"; const a = normalizeAddr(typed), same = (b?: string | null) => !!b && b.toLowerCase() === a.toLowerCase();
  // Capital and small letters spell a check of their own: one wrong letter is found here, and not after the money is gone.
  if (!isAddress(a)) return "typo"; if (same(known.account)) return "own"; return known.coins?.some(same) ? "coin" : "ok";
}
