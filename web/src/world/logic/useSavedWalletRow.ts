"use client";

import { useEffect, useState } from "react";
import type { Funding, SavedWallet } from "@/lib/session";
import { readBalances } from "./read-funding";

/**
 * One agent account this browser holds the key for, with what is actually in it.
 *
 * Exists because "I sent funds and now I can't see them" is the worst thing this
 * product can do to someone, and it was reachable by design: the page only ever
 * showed the CURRENT grant's address, and only once past a backup gate that a
 * desynced wallet never reaches. The money was never lost — the account is
 * on-chain and the key is in localStorage — but nothing on screen said so.
 *
 * Reads the balance directly from the chain, so it is true regardless of what
 * the server thinks about this grant. A read that failed is `failed`, never an
 * empty wallet.
 */
export function useSavedWalletRow(w: SavedWallet) {
  const [bal, setBal] = useState<Funding | null>(null);
  const [failed, setFailed] = useState(false);
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    let alive = true;
    readBalances(w.smartAccount, w.chainId)
      .then((f) => alive && setBal(f))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [w.smartAccount, w.chainId]);

  const empty = bal !== null && bal.gasWei === 0n && bal.usdgUnits === 0n;
  return { bal, failed, showKey, setShowKey, empty };
}
