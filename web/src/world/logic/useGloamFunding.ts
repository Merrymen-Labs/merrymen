"use client";

import { useState } from "react";
import { gloamFundingEnabled, gloamFundingLink } from "@/lib/gloam-funding";

/**
 * A SECOND WAY TO REACH THE SAME ADDRESS, not a second address.
 *
 * Shown in the Add funds panel under the agent account it is about. It reads
 * no session, grant or wallet, signs nothing and posts nothing: the one thing
 * it does is offer copying and opening Gloam as separate actions. A failed
 * clipboard write must not send someone away to paste a stale destination.
 * `noreferrer` keeps the referring Merrymen page out of the navigation.
 *
 * Where the link would not reach the agent (any chain but Robinhood Chain
 * mainnet) it renders nothing. See lib/gloam-funding.ts.
 *
 * Moved word for word out of terminal/GloamFunding.tsx, which now draws from
 * this hook.
 */
export function useGloamFunding({ address, chainId }: { address: string; chainId: number }) {
  const [copy, setCopy] = useState<{ address: string; status: "copying" | "copied" | "failed" } | null>(null);
  const href = gloamFundingLink(chainId);
  const status = copy?.address === address ? copy.status : null;
  const copyAddress = async () => {
    setCopy({ address, status: "copying" });
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(address);
      setCopy({ address, status: "copied" });
    } catch {
      setCopy({ address, status: "failed" });
    }
  };
  /** Null where this build does not offer it, or where it would not reach the agent: then draw nothing. */
  return { href: gloamFundingEnabled() ? href : null, status, copyAddress, copyBlocked: status === "copying" };
}
