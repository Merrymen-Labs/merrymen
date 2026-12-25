"use client";
/**
 * WHAT STAYS IN THE LAUNCH VAULT. New coins are bought into a contract of its own. The look of the way out says what is in
 * it, and that leaves with everything else; where the look says nothing about it (an own install's that was made for no factory), this reads the chain,
 * so that whoever takes money out is told what stays there. It signs nothing.
 *
 * The permission names the vault. After a stop, or in a new browser, nobody does: then the factory this build trusts is
 * asked which one belongs to the account. "I couldn't look" is an answer of its own, never "there is none".
 */
import { useCallback, useEffect, useState } from "react";
import { createPublicClient, erc20Abi, http, type Address } from "viem";
import { CASH, TRENCHER_FACTORY_ABI, TRENCHER_VAULT_ABI, chainForId, grantTrencher } from "@merrymen/core";
import { TRENCHER_FACTORY } from "@/lib/trencher-permission";

export type LaunchVault = { state: "reading" | "none" | "unread" } | { state: "holds"; coins: number; usdg: number };
export type Named = Parameters<typeof grantTrencher>[0] & { smartAccount?: string; chainId?: number };
const MAINNET = 4663;

export async function readLaunchVault(account: Address, chainId: number, grant: Named | null | undefined, factory: string | undefined = TRENCHER_FACTORY): Promise<LaunchVault> {
  const named = grant?.smartAccount?.toLowerCase() === account.toLowerCase() ? grantTrencher(grant)?.vault : undefined;
  if (!named && (!factory || chainId !== MAINNET)) return { state: "none" };
  try {
    const client = createPublicClient({ chain: chainForId(chainId), transport: http() });
    const vault = named ?? await client.readContract({ address: factory as Address, abi: TRENCHER_FACTORY_ABI, functionName: "vaultFor", args: [account] });
    const code = await client.getCode({ address: vault }); if (!code || code === "0x") return { state: "none" };
    const [coins, cash] = await Promise.all([
      client.readContract({ address: vault, abi: TRENCHER_VAULT_ABI, functionName: "tokens" }),
      client.readContract({ address: CASH.USDG as Address, abi: erc20Abi, functionName: "balanceOf", args: [vault] }),
    ]);
    return coins.length || cash > 0n ? { state: "holds", coins: coins.length, usdg: Number(cash) / 1e6 } : { state: "none" };
  } catch { return { state: "unread" }; }
}

/** Looked at when `account` is known, and again on `again()`. */
export function useLaunchVault(account: string | null | undefined, chainId: number, grant: Named | null | undefined): { vault: LaunchVault; again: () => void } {
  const [vault, setVault] = useState<LaunchVault>({ state: "reading" }), [turn, setTurn] = useState(0), named = grant?.smartAccount && account && grant.smartAccount.toLowerCase() === account.toLowerCase() ? grantTrencher(grant)?.vault ?? "" : "";
  useEffect(() => {
    if (!account) return; let live = true; setVault({ state: "reading" });
    void readLaunchVault(account as Address, chainId, grant).then((v) => { if (live) setVault(v); }); return () => { live = false; };
    // The grant is a new object on every account read; `named` is what it says about this.
  }, [account, chainId, named, turn]); // eslint-disable-line react-hooks/exhaustive-deps
  return { vault, again: useCallback(() => setTurn((n) => n + 1), []) };
}
