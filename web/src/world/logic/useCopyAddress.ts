"use client";

/** Copy the agent's address, the one thing a deposit by hand needs. A copy that failed says so: nobody pastes an old one. Moved word for word out of terminal/DepositWays.tsx. */
import { useState } from "react";

export function useCopyAddress(agent: string) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const copy = () => {
    setError("");
    const write = navigator.clipboard?.writeText?.bind(navigator.clipboard);
    if (!write) { setError("Could not copy. Select the address above to copy it."); return; }
    void write(agent).then(() => setCopied(true)).catch(() => setError("Could not copy. Select the address above to copy it."));
  };
  return { copied, error, copy };
}
