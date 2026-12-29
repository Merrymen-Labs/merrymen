"use client";

/**
 * MONEY FROM ANOTHER NETWORK, as the server knows it (/api/deposits): the address of a network, what Relay says about it,
 * and what came. Nothing here sends or signs. An address is only ever given out for the account it was asked for and the
 * network that is open: an answer about another one, or one that comes late, is dropped.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { NETWORKS, type DepositAnswer, type DepositRow, type DepositTerms, type NetworkId } from "@/lib/deposit-networks";

/** Beside an open address, and where only the list is shown. The server asks Relay more seldom than that. */
export const WATCH_MS = 15_000, LIST_MS = 60_000;

export interface Deposits {
  /** This server offers none: everything goes the way it went before. Null: not known yet. */
  off: boolean | null;
  /** The last look did not come through. What was known before still stands. */
  lost: boolean;
  /** Null: nobody can say. */
  rows: DepositRow[] | null;
  address: string | null; refundTo: string | null;
  /** Undefined: not answered yet. */
  terms: DepositTerms | null | undefined;
  making: boolean;
  /** Why there is no address, in the server's code for it. */
  no: string | null;
  make: (refundTo?: string) => void; look: () => void;
}
type Known = { of: string; network: NetworkId | null; answer: DepositAnswer };

export function useDeposits({ agent, network, on }: { agent: string; network: NetworkId | null; on: boolean }): Deposits {
  const [known, setKnown] = useState<Known | null>(null), [lost, setLost] = useState(false), [making, setMaking] = useState(false), [no, setNo] = useState<string | null>(null);
  const turn = useRef(0), busy = useRef(false);

  const ask = useCallback(async (post?: { refundTo?: string }) => {
    if (post ? !network : busy.current) return;
    const mine = ++turn.current, late = () => mine !== turn.current;
    if (post) { busy.current = true; setMaking(true); setNo(null); }
    try {
      const res = await fetch(`/api/deposits${!post && network ? `?network=${network}` : ""}`, post ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ network, ...post }) } : { cache: "no-store" });
      const body = await res.json() as DepositAnswer & { code?: string }; if (late()) return;
      if (post && !res.ok) return setNo(body.code ?? "deposits-none");
      // Another account answers in this browser now: the address on the page is not to be sent to any more.
      const others = res.ok && body.on === true && body.account?.toLowerCase() !== agent.toLowerCase(); if (others) setKnown(null);
      if (!res.ok || typeof body.on !== "boolean" || others) return post ? setNo("deposits-none") : setLost(true);
      if (!post) setLost(body.on && !body.rows); setKnown((was) => ({ of: agent, network, answer: post && was?.of === agent ? { ...was.answer, ...body } : { ...body, rows: body.rows ?? (was?.of === agent ? was.answer.rows : null) } }));
    } catch { if (!late()) { if (post) setNo("deposits-none"); else setLost(true); } }
    finally { if (post && !late()) { busy.current = false; setMaking(false); } }
  }, [agent, network]);

  useEffect(() => { if (!on) return; setNo(null); void ask(); return () => { turn.current++; busy.current = false; setMaking(false); }; }, [on, ask]);
  const answer = known?.of === agent ? known.answer : null, here = answer && known?.network === network ? answer : null, off = !on ? true : answer ? !answer.on : null;
  useEffect(() => { if (!on || off) return; const id = setInterval(() => { if (!document.hidden) void ask(); }, network ? WATCH_MS : LIST_MS); return () => clearInterval(id); }, [on, off, network, ask]);

  // On these networks what goes back goes to the wallet of the sign-in, so there is nothing to ask first.
  const bare = !!network && NETWORKS[network].kind === "evm" && here?.on === true && !here.address;
  useEffect(() => { if (bare && !making && !no) void ask({}); }, [bare, making, no, ask]);
  return { off, lost, rows: answer?.rows ?? null, address: here?.address ?? null, refundTo: here?.refundTo ?? null, terms: here ? here.terms : undefined, making, no, make: (refundTo) => void ask(refundTo ? { refundTo } : {}), look: () => void ask() };
}
