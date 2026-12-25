"use client";
// What the strategy is, and how it is saved, is in @/world/logic/useSolanaAutomation. This only draws it.
import type { SolanaBinding } from "@/lib/solana-binding-store";
import { displaySolanaAmount } from "../lib/solana-amounts";
import { useSolanaAutomation, type SolanaApi } from "@/world/logic/useSolanaAutomation";

/**
 * `modeSwitch`: whether this account can choose its mode at all (SolanaScreen's offersLive). One that can only paper trade
 * is told nothing about modes; live is always named, since it trades real funds.
 */
export function SolanaAutomation({ binding, api, refresh, workerOnline, modeSwitch = true }: { binding: SolanaBinding; api: SolanaApi; refresh: () => Promise<void>; workerOnline: boolean; modeSwitch?: boolean }) {
  const {
    enabled, setEnabled, target, setTarget, threshold, setThreshold, size, setSize, interval, setInterval, busy,
    error, notice, open, setOpen, saved, state, save,
  } = useSolanaAutomation({ binding, api, refresh, workerOnline });
  if (!open) return <div id="solana-automation" className="solana-card"><h2>Autonomous rebalancing</h2>
    {saved?.enabled && <p>Keeps {saved.targetSolBps / 100}% in wrapped SOL, in trades of up to {displaySolanaAmount(saved.tradeUsdgRaw)} USDG, checked every {saved.intervalSeconds} seconds.</p>}
    <p role="status">{state}</p>
    <button type="button" className="solana-secondary" onClick={() => setOpen(true)}>{saved?.enabled ? "Change strategy" : "Set up automation"}</button>
  </div>;
  return <form id="solana-automation" className="solana-card" onSubmit={(event) => { event.preventDefault(); save(); }}><h2>Autonomous rebalancing</h2>
    {modeSwitch ? <p>Keep a target balance of USDG and wrapped SOL. The agent uses this account’s saved mode and trading limits. Switching modes disables the strategy until you enable it again.</p>
      : <p>Keep a target balance of USDG and wrapped SOL, within this account’s saved trading limits.</p>}
    {error && <p role="alert" className="solana-error">{error}</p>}
    {notice && <p role="status" className="solana-notice">{notice}</p>}
    <fieldset disabled={busy}><legend>Strategy settings</legend>
      <label><input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} /> Enable autonomous trading{modeSwitch || binding.requestedMode === "live" ? ` in ${binding.requestedMode} mode` : ""}</label>
      <div className="solana-fields">
        <label>Target wrapped SOL (%)<input inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} /></label>
        <label>Rebalance threshold (%)<input inputMode="decimal" value={threshold} onChange={(e) => setThreshold(e.target.value)} /></label>
        <label>Maximum USDG per strategy trade<input inputMode="decimal" value={size} onChange={(e) => setSize(e.target.value)} /></label>
        <label>Check every (seconds)<input type="number" min="30" max="86400" value={interval} onChange={(e) => setInterval(e.target.value)} /></label>
      </div>
      {binding.requestedMode === "live" && <p>Each live trade must be worth at least 1 USDG, so set at least 1 USDG per strategy trade. A rebalance worth less waits until it grows, checked once per interval.</p>}
      <button>Save autonomous strategy</button>
    </fieldset>
    <p role="status">{state}</p>
  </form>;
}
