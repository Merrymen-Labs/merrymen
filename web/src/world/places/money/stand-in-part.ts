/**
 * THE CHAIN BEHIND "TAKE A PART OUT", PUT TOGETHER BY HAND for the tests of the page: one account, one line of places.
 * What decides that nothing goes twice is the real engine (lib/take-part.ts).
 */
import type { Desk, Ledger } from "@/lib/take-part";
import { partEngine } from "../../logic/usePart";
import { BOX } from "./stand-in";

type Hash = `0x${string}`;
export const chain = {
  cash: 11_400_000n, held: 0n as bigint | null, ether: 10n ** 15n, at: 4n, sent: [] as { usd6: bigint; to: string; paid: boolean }[], signed: 0, deaf: false, /** Handed over and in no block yet. */ holds: false, whileBuilt: null as null | (() => void), fee: null as Error | null, waiting: [] as (() => void)[],
  took: new Map<bigint, { hash: Hash; success: boolean; tx: Hash; atMs: number }>(),
  reset() { Object.assign(chain, { cash: 11_400_000n, held: 0n, ether: 10n ** 15n, at: 4n, sent: [], signed: 0, deaf: false, holds: false, whileBuilt: null, fee: null, waiting: [], took: new Map() }); },
  blocks() { for (const land of chain.waiting.splice(0)) land(); },
};
let ops = 0;
const ledger: Ledger = { place: async () => { if (chain.deaf) throw new Error("no answer"); return chain.at; }, took: async (at) => chain.took.get(at) ?? null };
const desk = async (_w: unknown, slips: Pick<Desk, "kept" | "keep" | "leaving">): Promise<Desk> => ({
  ...slips, account: BOX as Hash, look: async () => { if (chain.deaf) throw new Error("no answer"); return { at: chain.at, block: 1n, cash: chain.cash, held: chain.held, ether: chain.ether }; },
  build: async ({ usd6, to, at, paid }) => {
    chain.whileBuilt?.(); if (paid && chain.fee) throw chain.fee; const hash = `0x${(++ops).toString(16).padStart(64, "0")}` as Hash;
    const land = () => { if (chain.at !== at) return; const success = chain.cash >= usd6; if (success) { chain.cash -= usd6; chain.sent.push({ usd6, to, paid }); } chain.took.set(at, { hash, success, tx: hash, atMs: Date.now() }); chain.at += 1n; };
    return { hash, sign: async () => { chain.signed += 1; return { send: async () => { chain.waiting.push(land); if (!chain.holds) chain.blocks(); } }; } };
  },
});
partEngine.desk = desk; partEngine.became = async (slip) => (await import("@/lib/take-part")).whatBecame(ledger, slip);
