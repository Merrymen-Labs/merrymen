"use client";
/**
 * THE SOLANA AUTOMATIC TRADER'S SETTINGS, WITHOUT THEIR DRAWING.
 *
 * What the old card knew above its `return`, moved word for word: the saved
 * strategy as the form's starting point, one save at a time, and whether a
 * worker is there to carry it out. A saved strategy is not a running one.
 */
import { useEffect, useRef, useState } from "react";
import type { SolanaBinding, SolanaStrategy } from "@/lib/solana-binding-store";
import { solanaUnits, displaySolanaAmount } from "@/lib/solana-amounts";
import { pacedAnswer } from "@/world/logic/useSolanaOwnerActions";

export type SolanaApi = <T>(path: string, body?: unknown, signal?: AbortSignal) => Promise<T>;

export type SolanaAutomationState = ReturnType<typeof useSolanaAutomation>;

export function useSolanaAutomation({ binding, api, refresh, workerOnline }: { binding: SolanaBinding; api: SolanaApi; refresh: () => Promise<void>; workerOnline: boolean }) {
  const [enabled, setEnabled] = useState(false), [target, setTarget] = useState("50"), [threshold, setThreshold] = useState("5");
  const [size, setSize] = useState("1"), [interval, setInterval] = useState("60");
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  // A paced answer (pacedAnswer): a wait, not a failure.
  const [notice, setNotice] = useState("");
  const inFlight = useRef(false);
  // The card stays folded to its status and one button until the owner opens it: a page of strategy fields nobody asked
  // for pushed everything under it out of reach.
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const saved = binding.strategy;
    setEnabled(saved?.enabled ?? false); setTarget(String((saved?.targetSolBps ?? 5000) / 100));
    setThreshold(String((saved?.rebalanceBps ?? 500) / 100)); setSize(displaySolanaAmount(saved?.tradeUsdgRaw ?? "1000000"));
    setInterval(String(saved?.intervalSeconds ?? 60));
  }, [binding.revision, binding.strategy]);
  const saved = binding.strategy;
  const state = saved?.enabled
    ? workerOnline ? "Solana worker connected. Execution still requires available quotes, valid limits, and the appropriate portfolio or live permission." : "Waiting for Solana worker. Your strategy is saved, but no recent worker heartbeat has been received."
    : "Autonomous trading is disabled.";

  // From inside the drawing, with the same body: the form's submit.
  const save = () => {
    if (inFlight.current) return; inFlight.current = true; setBusy(true); setError(""); setNotice("");
    void (async () => {
      const targetSolBps = Number(solanaUnits(target, 2, true));
      const strategy: SolanaStrategy = { enabled, targetSolBps, rebalanceBps: Number(solanaUnits(threshold, 2)), tradeUsdgRaw: solanaUnits(size, 6), intervalSeconds: Number(interval) };
      await api("strategy", { strategy, revision: binding.revision }); await refresh();
    })().catch((e: unknown) => {
      const paced = pacedAnswer(e);
      if (paced !== null) setNotice(paced); else setError(e instanceof Error ? e.message : "Could not save this strategy.");
    })
      .finally(() => { inFlight.current = false; setBusy(false); });
  };

  return {
    enabled, setEnabled, target, setTarget, threshold, setThreshold, size, setSize, interval, setInterval, busy,
    setBusy, error, setError, notice, setNotice, inFlight, open, setOpen, saved, state, save,
  };
}
