"use client";

/**
 * MONEY OUT TO A PRIVATE GLOAM BALANCE, WITHOUT ITS DRAWING: one saved
 * withdrawal at a time, prepared, looked at, signed once and followed until the
 * chain has answered. Moved word for word, in its order, out of
 * terminal/GloamWithdrawal.tsx, which now draws from this hook. The saved
 * record in this browser decides, not the screen: a closed page forgets
 * nothing. See README.md, "Money, permission, stop".
 */
import { useEffect, useRef, useState } from "react";
import { formatEther, formatUnits, type Address } from "viem";
import type { PrivyOwner } from "@/terminal/usePrivyOwner";
import { redact, type BrowserWallet } from "@/lib/recover-client";
import type { GloamWithdrawalRecord, GloamWithdrawalState } from "@/lib/gloam-withdrawal";
import type * as WithdrawalClient from "@/lib/gloam-withdrawal-client";

const ENABLED = process.env.NEXT_PUBLIC_GLOAM_WITHDRAWALS_ENABLED === "1";
const productionClient = () => import("@/lib/gloam-withdrawal-client");

/** Offered by this build, and only on Robinhood Chain. */
export const gloamWithdrawalOffered = (chainId: number): boolean => ENABLED && chainId === 4663;

/** Whose hand signs: the recovery key when there is one, else the connected sign-in. */
export const gloamWallet = ({ account, chainId, ownerKey, privyOwner }: {
  account: Address; chainId: number; ownerKey?: `0x${string}`; privyOwner: PrivyOwner | null;
}): BrowserWallet => ({ smartAccount: account, chainId, ...(ownerKey ? { ownerKey } : { ownerAccount: privyOwner?.account }) });

/** It can be tested without a wallet, chain, proving files or private keys. */
export function useGloamWithdrawal({ wallet, client = productionClient }: {
  wallet: BrowserWallet;
  client?: () => Promise<typeof WithdrawalClient>;
}) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [receiveTag, setReceiveTag] = useState("");
  const [record, setRecord] = useState<GloamWithdrawalRecord | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const active = useRef(false);

  useEffect(() => {
    let current = true;
    void client().then((api) => {
      const saved = api.loadGloamWithdrawal(wallet.smartAccount);
      if (current) { setRecord(saved); setLoaded(true); if (saved) setOpen(true); }
    }).catch((e) => { if (current) setError(redact(e, wallet.ownerKey)); });
    return () => { current = false; };
  }, [client, wallet.smartAccount, wallet.ownerKey]);

  async function action(run: (api: typeof WithdrawalClient) => Promise<void>) {
    if (active.current) return;
    active.current = true;
    setBusy(true); setError("");
    try { await run(await client()); }
    catch (e) {
      // Preserve the authoritative signed journal even when a network request times out.
      try { setRecord((await client()).loadGloamWithdrawal(wallet.smartAccount)); } catch { /* keep the existing disclosure */ }
      setError(redact(e, wallet.ownerKey));
    } finally { active.current = false; setBusy(false); setStatus(""); }
  }

  function backup() {
    if (!record) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(record, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `gloam-withdrawal-${record.commitment.slice(2, 14)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const hasSigner = Boolean(wallet.ownerKey || wallet.ownerAccount);
  const pending = record?.state === "signed";
  const final = record?.state === "confirmed" || record?.state === "reverted";
  const gasCeiling = record ? BigInt(record.operation.maxFeePerGas) *
    (BigInt(record.operation.callGasLimit) + BigInt(record.operation.verificationGasLimit) + BigInt(record.operation.preVerificationGas)) : null;

  // ── What the old drawing worked out or wrote inline ─────────────────────────
  /**
   * What is on the table. Not opened; reading what this browser saved; that
   * could not be read (`error` says why, and nothing is offered); nothing saved,
   * so the form; or the saved withdrawal's own state.
   */
  const phase: "closed" | "checking" | "unreadable" | "form" | GloamWithdrawalState =
    !open ? "closed" : record ? record.state : loaded ? "form" : error ? "unreadable" : "checking";
  const amountUsdg = record ? formatUnits(BigInt(record.amount), 6) : null;
  const maxFeeEth = gasCeiling === null ? "Not estimated" : formatEther(gasCeiling);
  const transactionUrl = record?.transactionHash ? `https://robin.etherscan.io/tx/${record.transactionHash}` : null;
  /** Builds and estimates only: nothing is signed by it. */
  const review = (event?: { preventDefault(): void }) => { event?.preventDefault(); void action(async (api) => {
    const prepared = await api.prepareGloamWithdrawal(wallet, receiveTag, amount, setStatus);
    setRecord(prepared); setConfirmed(false);
  }); };
  /** The one press that signs. On a withdrawal already signed it signs nothing and checks that same one. */
  const approve = () => void action(async (api) => {
    setRecord(await api.approveGloamWithdrawal(wallet, record!.hash, setStatus));
  });
  /** Only an unsigned one, or one the chain has answered for. */
  const clear = () => void action(async (api) => {
    await api.clearGloamWithdrawal(wallet); setRecord(null); setConfirmed(false);
  });
  const reviewBlocked = busy || !hasSigner;
  const approveBlocked = busy || !hasSigner || !confirmed;
  const checkBlocked = busy || !hasSigner;
  const clearBlocked = busy;

  return {
    phase, open, setOpen, amount, setAmount, receiveTag, setReceiveTag, record, loaded, busy, status, error, confirmed,
    setConfirmed, backup, hasSigner, pending, final, gasCeiling, amountUsdg, maxFeeEth, transactionUrl, review, approve,
    clear, reviewBlocked, approveBlocked, checkBlocked, clearBlocked,
  };
}
