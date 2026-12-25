/** WHERE IT MAY GO. The address is looked at as it is typed: whole, spelled right, and somebody's wallet. What cannot be paid is said before anything is asked. Pure. */
import { isAddress } from "viem";
import { ENTRYPOINT, INFRA, MORPHO, PONS_CLASS_VAULT_FACTORY, PONS_CLASS_VAULT_FACTORY_V2, PONS_SELF_TRADE, RIALTO, UNISWAP, V4_SELF_SWAP } from "@merrymen/core";
import { isAddr, normalizeAddr } from "@/lib/address";

export type Where = "none" | "part" | "typo" | "own" | "coin" | "nobodys" | "ok";
/** Nought and the first few, which the chain keeps for itself, the places where coins are burnt, and what programs write for ETH. */
const UNHELD = /^0x(?:0{38}[0-9a-f]{2}|e{40}|f{40}|0{36}dead|dead0{36}|(?:dead){10})$/;
/** Programs on the chain whose addresses stand on our own pages, or on the pages of the proofs. */
const PROGRAMS = new Set([UNISWAP, MORPHO, RIALTO, ENTRYPOINT, INFRA, V4_SELF_SWAP, PONS_SELF_TRADE, PONS_CLASS_VAULT_FACTORY, PONS_CLASS_VAULT_FACTORY_V2].flatMap((all) => Object.values(all)).filter((v): v is string => typeof v === "string" && /^0x[0-9a-f]{40}$/i.test(v)).map((v) => v.toLowerCase()));
/** Written all in capitals it is the same address, only without its own spelling check. */
export const cleaned = (typed: string): string => { const a = normalizeAddr(typed); return isAddr(typed) && /^0x[0-9A-F]{40}$/.test(a) ? a.toLowerCase() : typed; };
export function whereOf(typed: string, known: { account?: string | null; coins?: readonly (string | null | undefined)[]; /** The separate vaults of this agent. */ vaults?: readonly (string | null | undefined)[] }): Where {
  if (!typed.trim()) return "none"; if (!isAddr(typed)) return "part"; const a = normalizeAddr(typed), same = (b?: string | null) => !!b && b.toLowerCase() === a.toLowerCase();
  // Capital and small letters spell a check of their own: one wrong letter is found here, and not after the money is gone.
  if (!isAddress(a)) return "typo"; if (same(known.account)) return "own"; if (known.coins?.some(same)) return "coin";
  return UNHELD.test(a.toLowerCase()) || PROGRAMS.has(a.toLowerCase()) || known.vaults?.some(same) ? "nobodys" : "ok";
}
