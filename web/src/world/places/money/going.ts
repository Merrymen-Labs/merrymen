"use client";
/** A PART ON ITS WAY, SEEN FROM ANOTHER PAGE: whoever closed the one it was sent from is told all the same, by the chain. */
import { useOwner } from "../../frame/frame";
import { usePart, type Gone, type PartAt } from "../../logic/usePart";
import { rememberSent } from "./sent";

/** It arrived: remembered as theirs, and the account is read once more. */
export function useLeft(account: string | null) {
  const { refreshAccount } = useOwner();
  return (g: Gone) => { rememberSent(account!, [{ symbol: "USDG", amount: String(Number(g.usd6) / 1e6) }], g.atMs ?? Date.now(), "part"); refreshAccount(); setTimeout(refreshAccount, 3_000); };
}
export function useGoing(): PartAt["kind"] {
  const grant = useOwner().account?.status.grant, account = grant?.chainId === 4663 ? grant.smartAccount : null;
  return usePart({ account, wallet: null, follows: true, onLeft: useLeft(account) }).at.kind;
}
