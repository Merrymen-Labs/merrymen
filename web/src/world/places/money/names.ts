"use client";
/**
 * WHAT A COIN IS CALLED. The way out knows most coins only by the ends of their address. The owner's own books know their
 * names; what is not in the books says its own name, and that is marked, because anybody can call a coin anything.
 */
import { useEffect, useMemo, useState } from "react";
import { createPublicClient, erc20Abi, http, type Address } from "viem";
import { chainForId } from "@merrymen/core";
import { useOwner } from "../../frame/frame";
import { TAKEN, addressOf, calledWhat, nameKey, plainName } from "../../logic/shared-name";
import { useWords } from "../../words";
import { MONEY } from "./words";

export type Called = { name: string; /** The coin's contract says so, and nobody else does. */ own: boolean };
export type NameOf = (label: string, address?: string) => Called;
const ADDRESSY = /^0x[0-9a-f]{2,}(…|\.\.\.|$)/i, MOST = 24;
/** A coin's contract beside its name: "0x7a1f…2b3c". Never for an address that somebody pays to. */
export const short = (address: string) => `${address.slice(0, 6)}…${address.slice(-4)}`.toLowerCase();

/** The name a contract gives itself, never one that belongs to something else. */
export function ownName(said: unknown, address: string): string | null {
  const plain = plainName(said)?.slice(0, 24) ?? null; if (!plain || ADDRESSY.test(plain)) return null; const key = nameKey(plain);
  return TAKEN.some((k) => k.key === key && k.id !== address.toLowerCase()) ? `a coin called ${plain}` : plain;
}

export function useCoinNames(asked: readonly { label: string; address?: string }[], chainId: number): NameOf {
  const say = useWords("money", MONEY), { mine } = useOwner(), [said, setSaid] = useState<Record<string, string>>({});
  const books = useMemo(() => { const m = new Map<string, string>(); for (const p of mine?.positions ?? []) { const id = addressOf(p.token), name = calledWhat(p.symbol, p.displaySymbol ?? null); if (id && name && !ADDRESSY.test(name)) m.set(id, name); } return m; }, [mine?.positions]);
  const strange = asked.flatMap((a) => { const id = addressOf(a.address); return id && ADDRESSY.test(a.label) && !books.has(id) && said[id] === undefined ? [id] : []; }).slice(0, MOST).join(" ");
  useEffect(() => {
    if (!strange) return; let live = true; const client = createPublicClient({ chain: chainForId(chainId), transport: http() });
    void Promise.all(strange.split(" ").map(async (id) => [id, await client.readContract({ address: id as Address, abi: erc20Abi, functionName: "symbol" }).then((s) => ownName(s, id) ?? "", () => "")] as const)).then((all) => { if (live) setSaid((was) => ({ ...was, ...Object.fromEntries(all) })); });
    return () => { live = false; };
  }, [strange, chainId]);
  return (label, address) => {
    if (label === "vault") return { name: say("savings"), own: false }; if (!ADDRESSY.test(label)) return { name: label, own: false };
    // What could not be read is named by the ends of its address alone.
    const id = addressOf(address ?? asked.find((a) => a.label === label)?.address) ?? [...books.keys()].find((k) => short(k) === label.toLowerCase()); if (!id) return { name: label, own: false };
    const known = books.get(id); return known ? { name: known, own: false } : said[id] ? { name: said[id]!, own: true } : { name: label, own: false };
  };
}
