"use client";

/**
 * LINKING A WALLET THAT HOLDS $MERRYMEN, WITHOUT ITS DRAWING: which wallet the
 * tier reads, the exact message to sign, and the signature carried back. Moved
 * word for word, in its order, out of terminal/HolderLink.tsx, which now draws
 * from this hook. See README.md, "Money, permission, stop".
 */
import { useCallback, useEffect, useState } from "react";

interface Linked {
  address: string;
  at: number;
}

/** Which wallet the tier reads, per /api/holder PATCH; null when the server could not tell. */
type Reads = "linked" | "login" | "none" | null;

/**
 * Why the linked wallet does or does not count, per /api/holder PATCH (the
 * same claims read as `reads`); null when the server could not tell.
 */
export type ProofStanding = "counting" | "claimed-elsewhere" | "unclaimed" | null;

/**
 * WHAT AN UNLINK LEAVES THE TIER READING — said from the PATCH that follows
 * it, never assumed.
 *
 * It used to say "Your tier reads the wallet you sign in with again" every
 * time. When another account holds the claim on that login wallet (it was
 * linked or moved there), the tier reads NO wallet — and the hint above said
 * so in the same breath. `none` says what is true and what brings it back:
 * the login wallet's own signature from this account, which the once-a-day
 * limit never refuses. Unknown (the read failed) claims nothing.
 */
export function unlinkedNote(reads: Reads): string {
  if (reads === "login") return "Unlinked. Your tier reads the wallet you sign in with again.";
  if (reads === "none") {
    return (
      "Unlinked. The wallet you sign in with powers another merrymen account right now, so your tier reads no " +
      "wallet here. To bring it back, link it below with a signature from it."
    );
  }
  return "Unlinked.";
}

export function useHolderLink() {
  const [linked, setLinked] = useState<Linked | null>(null);
  const [reads, setReads] = useState<Reads>(null);
  const [standing, setStanding] = useState<ProofStanding>(null);
  const [holder, setHolder] = useState("");
  const [challenge, setChallenge] = useState<{ message: string; nonce: string } | null>(null);
  const [signature, setSignature] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  /** Re-read the link; answers which wallet the tier reads now (null when that is unknown). */
  const refresh = useCallback(async (): Promise<Reads> => {
    try {
      const r = await fetch("/api/holder", { method: "PATCH", cache: "no-store" });
      const j = (await r.json()) as { linked?: Linked | null; reads?: Reads; proof?: ProofStanding };
      setLinked(j.linked ?? null);
      setReads(j.reads ?? null);
      setStanding(j.proof ?? null);
      return j.reads ?? null;
    } catch {
      /* an unreadable link is shown as none — never as an error on a settings page */
      return null;
    }
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  /** Ask the server for the exact bytes this wallet must sign. */
  const start = async (address: string = holder.trim()) => {
    setError("");
    setNote("");
    setSignature("");
    setBusy(true);
    try {
      const r = await fetch(`/api/holder?holder=${encodeURIComponent(address)}`, { cache: "no-store" });
      const j = (await r.json()) as { message?: string; nonce?: string; error?: string };
      if (!r.ok || !j.message || !j.nonce) throw new Error(j.error ?? "could not start");
      setChallenge({ message: j.message, nonce: j.nonce });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  /**
   * Sign with an injected wallet, if this browser has one.
   *
   * `personal_sign` with the address second is the ordering every injected
   * wallet expects. A rejection here is not an error worth shouting about —
   * the paste box below still works, and somebody may simply have picked the
   * wrong account in their extension.
   */
  const signHere = async () => {
    if (!challenge) return;
    const eth = (globalThis as { ethereum?: { request(a: { method: string; params?: unknown[] }): Promise<unknown> } })
      .ethereum;
    if (!eth) {
      setNote("No wallet extension found here — sign the message elsewhere and paste it below.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      await eth.request({ method: "eth_requestAccounts" });
      const sig = (await eth.request({
        method: "personal_sign",
        params: [challenge.message, holder.trim().toLowerCase()],
      })) as string;
      setSignature(String(sig));
      setNote("Signed. Submit it below to finish linking.");
    } catch (e) {
      setError(
        e instanceof Error && /reject|denied/i.test(e.message)
          ? "That request was rejected in your wallet."
          : "Your wallet could not sign that — check it is set to the wallet you named, or paste a signature below.",
      );
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    if (!challenge) return;
    setError("");
    setBusy(true);
    try {
      const r = await fetch("/api/holder", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ holder: holder.trim(), signature: signature.trim(), nonce: challenge.nonce }),
      });
      const j = (await r.json()) as { error?: string; moved?: boolean };
      if (!r.ok) throw new Error(j.error ?? "could not link that wallet");
      setChallenge(null);
      setSignature("");
      setHolder("");
      // `moved`: the wallet's own signature took it from another account,
      // where it no longer counts. The server never says which account.
      setNote(
        j.moved
          ? "Linked. This wallet moved here from another merrymen account, where it no longer counts. Your tier now reads its balance."
          : "Linked. Your tier now reads this wallet's balance.",
      );
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const unlink = async () => {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/holder", { method: "DELETE" });
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      // A refused unlink must not read as done: the wallet would still be
      // held by this account, and unavailable to the one it was meant for.
      if (!r.ok) throw new Error(j.error ?? "could not unlink that wallet");
      setNote(unlinkedNote(await refresh()));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  // ── What the old drawing wrote inline ───────────────────────────────────────
  /** Naming a wallet, or signing the message the server wrote for it. */
  const phase: "name" | "sign" = challenge ? "sign" : "name";
  const relink = () => {
    if (!linked) return;
    // The same wallet, signed for again: claims it if nobody holds
    // it, or moves it here from the account that does.
    setHolder(linked.address);
    void start(linked.address);
  };
  const copyMessage = () => {
    if (challenge) void navigator.clipboard?.writeText(challenge.message).catch(() => {});
  };
  const cancel = () => setChallenge(null);
  /** The wallet the message is for, as it must be named beside the message. */
  const signer = holder.trim().toLowerCase();
  const startBlocked = busy || !/^0x[0-9a-fA-F]{40}$/.test(holder.trim());
  const submitBlocked = busy || !signature.trim();

  return {
    phase, linked, reads, standing, holder, setHolder, challenge, signature, setSignature, busy, error, note, refresh,
    start, signHere, submit, unlink, relink, copyMessage, cancel, signer, startBlocked, submitBlocked,
  };
}
