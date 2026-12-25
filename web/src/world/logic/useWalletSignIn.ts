"use client";
/**
 * SIGNING IN WITH A WALLET IN THIS BROWSER, WITHOUT ITS DRAWING.
 *
 * Moved word for word out of the old hosted controls. The original login, and
 * still the ONLY way an existing owner proves their tenant: connect, read the
 * server's challenge, sign exactly that text, hand the signature back. Whoever
 * draws it passes an `onDone` that also announces the sign-in
 * (lib/resign-anchor.ts), as HostedControls' SignIn does.
 */
import { useState } from "react";
import { toHex } from "viem";
import { findInjectedProvider, requestAccount } from "@/lib/wallet";
import { requestJson } from "@/terminal/request-json";

export type WalletSignIn = ReturnType<typeof useWalletSignIn>;

export function useWalletSignIn({onDone}:{onDone:()=>void}) {
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function signIn() {
    setBusy(true);setError("");
    try {
      const provider=findInjectedProvider();
      if (!provider) throw new Error("Open this page in your wallet’s browser, or enable your browser wallet.");
      const address=await requestAccount(provider);
      const challenge=await requestJson<{nonce:string;message:string}>("/api/auth/challenge");
      const signature=await provider.request({method:"personal_sign",params:[toHex(challenge.message),address]});
      await requestJson("/api/auth/verify",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({nonce:challenge.nonce,signature})});
      onDone();
    } catch(e) {setError(e instanceof Error ? e.message : "Sign-in failed. Try again.");}
    finally {setBusy(false);}
  }
  return { busy, error, signIn };
}
