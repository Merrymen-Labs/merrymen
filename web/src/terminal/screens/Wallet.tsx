"use client";

import Link from "../Link";
import { TRENCHER_FACTORY } from "@/lib/trencher-permission";
import { DEFAULT_PERMISSION_DAYS, RENEW_EVERY_TIP, isWallTooWide } from "@merrymen/core";
import { parseAmount } from "@/lib/parse-amount";
import { fullDateTime } from "@/lib/format";
import { formatEther } from "viem";
import { Info } from "@/components/Info";
import { FormPage as AppShell, FormHeading as PageHeader } from "../FormPage";
import {
  explorerFor,
  grantPonsAdapter,
  grantPonsClassVault,
  TRADEABLE_V2,
} from "@merrymen/core";
import { FAUCET_URL, isPrivyOwned, type SavedWallet } from "@/lib/session";
import { SignOut } from "../SignOut";
import { conceptTooltip } from "@merrymen/core";
import { V4PermissionLine } from "../V4PermissionLine";
import { CAP_FIELDS, PRESETS, sameCaps } from "@/world/logic/grant-presets";
import { MAINNET, TESTNET, chainLabel, useSpotGrant } from "@/world/logic/useSpotGrant";
import { useSavedWalletRow } from "@/world/logic/useSavedWalletRow";
import { useCopy } from "@/world/logic/useCopy";
// Everything this page knows and does lives in the hooks above, moved there word
// for word. What is left here is the drawing.
//
// QUARANTINED, not fixed. This page moves real money, holds owner private keys
// and is 1,750 lines of signature and recovery logic — the last place to
// restyle during a redesign. It keeps the sheets it was written against, and
// they no longer reach anything else.

/** Inline line-icons — real vector marks in place of emoji, themed by currentColor. */
function GI({ d, size = 15 }: { d: string; size?: number }) {
  const paths: Record<string, React.ReactNode> = {
    shield: <path d="M12 3 20 6v6c0 5-3.4 8.4-8 10-4.6-1.6-8-5-8-10V6z" />,
    target: (
      <>
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="3.5" />
      </>
    ),
    bolt: <path d="M13 2 5 13h5l-1 9 9-12h-5l1-8z" />,
    tree: (
      <>
        <path d="M12 3 6 13h3l-3.5 5h13L18 13h3z" />
        <path d="M12 18v3" />
      </>
    ),
    coin: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v10M9.5 9.5h4a1.5 1.5 0 0 1 0 3h-3a1.5 1.5 0 0 0 0 3h4" />
      </>
    ),
    lock: (
      <>
        <rect x="5" y="11" width="14" height="9" rx="2" />
        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7.5V12l3 2" />
      </>
    ),
    scroll: (
      <>
        <path d="M6 3h11a2 2 0 0 1 2 2v13a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V5.5" />
        <path d="M9 8h7M9 12h7M9 16h4" />
      </>
    ),
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ verticalAlign: "-0.15em", flex: "none" }}
      aria-hidden="true"
    >
      {paths[d]}
    </svg>
  );
}

function short(a: string): string {
  return `${a.slice(0, 6)}…${a.slice(-4)}`;
}

function CopyBtn({ value, label = "copy" }: { value: string; label?: string }) {
  const { done, copy } = useCopy(value);
  return (
    <button
      className="copy-btn"
      onClick={copy}
    >
      {done ? "copied ✓" : label}
    </button>
  );
}

function WalletRow({ w }: { w: SavedWallet }) {
  const { bal, failed, showKey, setShowKey, empty } = useSavedWalletRow(w);
  return (
    <div className="saved-wallet">
      <div className="sw-head">
        <span className="rk">
          {w.current ? "current" : "previous"} · {chainLabel(w.chainId)}
        </span>
        <CopyBtn value={w.smartAccount} label="copy address" />
      </div>
      <span className="rv mono" style={{ wordBreak: "break-all" }}>
        {w.smartAccount}
      </span>
      <div className="sw-bal mono">
        {failed
          ? "couldn't read the balance — check your connection"
          : bal === null
            ? "reading the chain…"
            : `${formatEther(bal.gasWei)} ETH · ${bal.usdg.toFixed(2)} USDG`}
        {empty && <span className="sw-empty"> — nothing here</span>}
      </div>
      {w.ownerKey ? (
        <>
          <button className="copy-btn" onClick={() => setShowKey((v) => !v)}>
            {showKey ? "hide recovery key" : "show recovery key"}
          </button>
          {showKey && (
            <>
              <span className="rv mono" style={{ wordBreak: "break-all" }}>
                {w.ownerKey}
              </span>
              <div className="sw-note">
                <CopyBtn value={w.ownerKey} label="copy key" /> This key controls the account above and
                everything in it. Anyone who reads it can take the funds — save it somewhere private, and
                never paste it into a site that asks for it.
              </div>
            </>
          )}
        </>
      ) : (
        <div className="sw-note">
          No recovery key is stored for this wallet in this browser.
        </div>
      )}
    </div>
  );
}

/**
 * `onAccountChanged`: this page changed the server's grant (signed, restored,
 * renewed, re-armed, stopped or discarded it). The shell reads the account
 * again at once, so a stopped card, or a live desk, is not left beside the
 * page for up to a minute saying what is no longer true (owner-state.ts).
 */
export default function GrantPage({ onAccountChanged }: { onAccountChanged?: () => void }) {
  const {
    phase, caps, chainId, setChainId, mainnetAck, setMainnetAck, status, error, grant, backedUp, reveal, setReveal,
    ack, setAck, funding, gasSponsored, session, savedWallets, reArming, discarding, startOverNote, mode, restoreKey,
    restoreRevocationAck, setRestoreRevocationAck, preview, previewFunding, previewing, switching, v4Adapter,
    autonomousTrencher, setAutonomousTrencher, capError, capShown, capsInputInvalid, monthlyChosen, chooseMonthly,
    set, uncoveredNames, watchedNotTraded, isMainnet, createBlocked, restoreNetworks, onCreate, checkOwnerKey,
    onRestore, renewing, renewed, renewalAck, setRenewalAck, replacementRequired, securityBusy, securityMessage,
    securityError, revokeAck, setRevokeAck, resignBy, stopOrRevoke, renewKey, confirmBackup, discard, allChanges,
    anyChange, gasFunded, canTrade, usdgFunded, activeChainId, grantIsTestnet, desynced, wizStep, RAIL, KICKS,
    tryAccountAgain, afterSignOut, reArmOrReview, keepCurrentWallet, goCreate, chooseRestoreMode, typeRestoreKey,
    choosePreset, showResign, refreshBalances, editPermissionsAgain, moveChain, switchWallet, expiryNotice, working,
  } = useSpotGrant({ onAccountChanged });

  // An HTTP error cannot establish that the server discarded this wallet.
  // Hide server actions until the authenticated status is known, but keep
  // locally saved recovery keys available during an outage. They need no DB.
  if (phase !== "ready") return <AppShell><PageHeader title="Wallet & permissions" />
    <section className="grant-shell" role="status">
      {phase === "failed" ? <><h1>Couldn&rsquo;t check your agent</h1><p>We can&rsquo;t confirm this wallet&rsquo;s status right now.</p>
        <button className="flow-secondary" type="button" onClick={tryAccountAgain}>Try again</button></>
        : <p>Checking your agent…</p>}
      {securityMessage && <p role="status">{securityMessage}</p>}
      {securityError && <p role="alert">{securityError}</p>}
      {savedWallets.length > 0 && <div className="saved-wallets">
        <h2>Wallets saved in this browser</h2>
        <p>These recovery keys are stored on this device and remain available while the service is down.</p>
        {savedWallets.map((w) => <WalletRow key={w.smartAccount} w={w} />)}
      </div>}
    </section>
  </AppShell>;

  return (
    /*
     * CHROME ONLY. Every class, every sheet and every warning on this page is
     * untouched — this commit gives it the rail, the tape, the tab bar and the
     * search, and nothing else.
     *
     * That restraint is deliberate. A sibling investigation proved by mutation
     * that seventeen regressions to this page's signing flow pass the entire
     * test suite, including deleting the disabled guard that stands between a
     * reader and an unacknowledged real-funds signature. Renaming its classes
     * is a five-hundred-line diff on a file that mints owner keys, and it does
     * not belong in the same change as adding a navigation bar.
     */
    <AppShell>
      <PageHeader
        title="Wallet & permissions"
        /* THE CHAIN INDICATOR MOVES, IT DOES NOT GO. Its markup and its
           classes are exactly as they were; only its parent changed. On a
           page that seals spending caps, which chain they are being sealed
           for is the one fact that must never be lost in a layout change. */
        right={
          <span className={`gw-chain ${activeChainId === MAINNET ? "mainnet" : ""}`}>
            <span className="dot" />
            {chainLabel(activeChainId)}
          </span>
        }
      />
      <div className="sc-root gw">
        <div className="gw-grid" aria-hidden="true" />

      {wizStep >= 0 && (
        <>
          <nav className="gw-rail" aria-label="Setup progress">
            {RAIL.map((label, i) => {
              const s = i < wizStep ? "done" : i === wizStep ? "on" : "todo";
              return (
                <span key={label} className={`gw-node ${s}`}>
                  <span className="gw-dot">{i < wizStep ? "✓" : i === RAIL.length - 1 ? "→" : String(i + 1).padStart(2, "0")}</span>
                  <span className="gw-label">{label}</span>
                </span>
              );
            })}
          </nav>
          {wizStep <= 2 && <span className="gw-kick">{KICKS[wizStep]}</span>}
        </>
      )}

        <div className="grant-shell">
        {startOverNote && <p role="status">{startOverNote}</p>}
        {grant && !switching && <section id="permission-security" className="grant-summary" style={{ marginBottom: 16 }}>
          <h2>Stop or revoke permissions</h2>
          <p>Stopping this service needs no wallet signature and keeps your agent's memory. Sign a fresh permission to restart. Revocation is a separate owner-authorized transaction on {chainLabel(grant.chainId)} that invalidates earlier session keys, including copies. Your account and recovery access stay available.</p>
          <button className="copy-btn" disabled={securityBusy || renewing} onClick={() => void stopOrRevoke(false)}>Stop agent now</button>
          {resignBy ? <>
            <label className="ack-row" style={{ marginTop: 12 }}><input type="checkbox" checked={revokeAck} disabled={securityBusy || renewing} onChange={e => setRevokeAck(e.target.checked)} /><span>I understand revocation uses ETH for network fees on this network and stops all earlier permissions for this account.</span></label>
            <button className="grant-btn" disabled={securityBusy || renewing || !revokeAck} onClick={() => void stopOrRevoke(true)}>{securityBusy ? "Checking…" : "Stop & revoke on-chain"}</button>
          </> : <p>Sign in as the owner or restore the recovery key to revoke on-chain. You can still stop the service now.</p>}
          {securityMessage && <p role="status">{securityMessage}</p>}
          {securityError && <p role="alert">{securityError}</p>}
        </section>}
        {/* ─── WHO YOU ARE SIGNED IN AS, AND THE WAY OUT ──────────────────────
            This page is titled "Wallet & permissions" and is where anyone looking
            to change accounts arrives — it had neither the signed-in address nor
            a sign-out. The owner hit exactly that: "I don't know my tenant/login
            wallet address offhand" and then "no logout button".

            The address is PUBLIC — it is the tenant id, already on every log line
            — and it is the one fact that says which account you are operating.
            It is never a key: `session` here is `{hosted, address}` and nothing
            else. `SignOut` ends the Privy session before the server one, which
            is what stops the prove-on-authenticated effect signing you straight
            back in. */}
        {session?.hosted && session.address && (
          <div className="grant-session">
            <span>
              signed in as <code>{session.address}</code>
            </span>
            <SignOut after={afterSignOut} className="flow-secondary" />
          </div>
        )}
        {/* ─── desync banner: browser has a wallet the server no longer holds ── */}
        {desynced && (
          <div className="grant-panel desync-panel">
            <h1 className="grant-title">this wallet isn&apos;t active</h1>
            <p className="grant-sub">
              Trading is inactive. Reconnect this wallet to resume, or choose another wallet.
            </p>
            {/* THE REASON, ON THE SCREEN THAT REPORTS THE PROBLEM. The shared
                error line lives inside the create panel (it is nested under
                `!grant || switching`), so once a grant exists it cannot render —
                which is every desync. A refusal here was therefore invisible no
                matter which path produced it, and pressing re-arm looked like a
                button that did nothing. */}
            {error && <div className="grant-error mono">{error}{isWallTooWide(error) && <> <a href="/settings">Review custom tokens</a></>}</div>}
            {/* WHAT IS ACTUALLY IN IT, and the key to it. A wallet reaches this
                panel precisely when the server won't arm it, which is also when
                someone is most likely to think their money has vanished. The
                account is on-chain and the key is in this browser — show both
                rather than only naming the address. */}
            <div className="saved-wallets">
              {savedWallets
                .filter((w) => w.smartAccount.toLowerCase() === grant!.smartAccount.toLowerCase())
                .map((w) => (
                  <WalletRow key={w.smartAccount} w={w} />
                ))}
            </div>
            <div className="fund-actions" style={{ display: "flex", gap: 10 }}>
              <button className="grant-btn" onClick={reArmOrReview} disabled={working} style={{ flex: 1 }}>
                {reArming ? "re-arming…" : session?.hosted || replacementRequired ? "review and renew permission" : "re-arm this wallet"}
              </button>
              <button className="btn-kill" onClick={() => void discard()} disabled={working} style={{ flex: 1 }}>
                {discarding ? "discarding…" : "discard & start fresh"}
              </button>
            </div>
          </div>
        )}

        {/* ─── wallets this browser superseded ─────────────────────────────── */}
        {/* Creating a new agent mints a new owner key, so it lands on a DIFFERENT
            address — the old account keeps whatever was sent to it. Its key is
            archived rather than overwritten, but an archive nothing renders is
            the same as a deletion to the person looking for their money. Always
            visible, on every step, because someone hunting for a missing balance
            should not have to be at the right point in a wizard to find it. */}
        {savedWallets.some((w) => !w.current) && (
          <div className="grant-panel">
            <h2 className="grant-title">wallets you used before</h2>
            <div className="saved-wallets">
              {savedWallets
                .filter((w) => !w.current)
                .map((w) => (
                  <WalletRow key={w.smartAccount} w={w} />
                ))}
            </div>
          </div>
        )}

        {/* ─── phase 1: pick a chain, set caps, create the wallet ────────── */}
        {(!grant || switching) && (
          <div className="grant-panel">
            <fieldset className="grant-renewal-fields" disabled={status !== null || previewing}>
            {switching && grant && (
              <div className="switch-note">
                Restoring replaces your active wallet, <span className="mono">{short(grant.smartAccount)}</span>. You can still access it under saved wallets.
                <button
                  className="copy-btn"
                  style={{ marginTop: 10 }}
                  onClick={keepCurrentWallet}
                >
                  ← never mind, keep {short(grant.smartAccount)}
                </button>
              </div>
            )}
            <div className="mode-tabs">
              <button
                type="button"
                className={`mode-tab ${mode === "create" ? "on" : ""}`}
                onClick={goCreate}
              >
                new wallet
              </button>
              <button
                type="button"
                className={`mode-tab ${mode === "restore" ? "on" : ""}`}
                onClick={chooseRestoreMode}
              >
                restore a funded wallet
              </button>
            </div>

            <h1 className="grant-title">
              {mode === "create" ? "Create your agent's wallet" : "Restore your funded wallet"}
            </h1>
            <p className="grant-sub">
              {mode === "create" ? (
                <>
                  Choose a network and set your agent&apos;s trading limits.
                </>
              ) : (
                <>
                  Enter your <b>recovery key</b> to restore your wallet with updated trading limits.{" "}
                </>
              )}
            </p>

            <div className="chain-choice">
              <button
                type="button"
                className={`chain-card ${!isMainnet ? "selected" : ""}`}
                onClick={() => setChainId(TESTNET)}
              >
                <span className="chain-card-title"><GI d="tree" size={16} /> Testnet (46630)</span>
                <span className="chain-card-body">
                  {/* SAID AT THE POINT OF CHOICE, not afterwards in the chat.
                      The hosted worker trades Robinhood Chain, so a key signed
                      for the sandbox cannot trade at all — and an owner only
                      found that out later, from "funds sent here will sit
                      unused". Practice mode on this service is PAPER TRADING,
                      which is a setting and needs no separate chain. */}
                  {session?.hosted
                    ? "Not for this service — your agent trades Robinhood Chain, so a key signed here cannot trade at all. For simulated trading, turn Paper on in Settings instead."
                    : "Simulated trading at live prices. No real deposits needed."}
                </span>
              </button>
              <button
                type="button"
                className={`chain-card danger ${isMainnet ? "selected" : ""}`}
                onClick={() => setChainId(MAINNET)}
              >
                <span className="chain-card-title"><GI d="coin" size={16} /> Robinhood Chain (4663)</span>
                <span className="chain-card-body">
                  The real Robinhood Chain — real funds, real trades. Only when you&apos;re ready.
                </span>
              </button>
            </div>

            {isMainnet && (
              <div className="mainnet-warning">
                This permission allows trading with real funds. Keep your recovery key private and choose limits you’re comfortable with.
                <label className="ack-row" style={{ marginTop: 10 }}>
                  <input
                    type="checkbox"
                    checked={mainnetAck}
                    onChange={(e) => setMainnetAck(e.target.checked)}
                  />
                  <span>
                    I understand — real funds. Anyone with my owner recovery key can bypass every cap and control my funds.
                  </span>
                </label>
              </div>
            )}

            {mode === "restore" && (
              <div className="restore-box">
                <span className="field-label">your wallet&apos;s owner key</span>
                <input
                  className="restore-input mono"
                  type="password"
                  placeholder="0x… (the key you backed up when you created it)"
                  value={restoreKey}
                  disabled={status !== null}
                  onChange={typeRestoreKey}
                  autoComplete="off"
                />
                <button className="copy-btn" onClick={() => void checkOwnerKey()} disabled={previewing || status !== null}>
                  {previewing ? "checking…" : "check this wallet"}
                </button>

                {preview && (
                  <div className="restore-preview mono">
                    <div>
                      <span className="rk">this key controls</span>
                      <span className="rv" style={{ wordBreak: "break-all" }}>{preview.smartAccount}</span>
                    </div>
                    <div>
                      <span className="rk">which holds</span>
                      <span className="rv">
                        {previewFunding
                          ? `${previewFunding.usdg.toFixed(2)} USDG · ${(Number(previewFunding.gasWei) / 1e18).toFixed(5)} ETH`
                          : "couldn't be read"}
                      </span>
                    </div>
                    <div className="restore-confirm">
                      {previewFunding === null
                        ? "We couldn't read what this account holds just now. That does not mean it is empty. Check it again in a moment."
                        : previewFunding.usdg > 0
                        ? "✓ Funds found — restore it below and your band rides again."
                        : "This account is empty on this chain. Pick the other chain above, or try your other owner key."}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="preset-row">
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`preset-card ${sameCaps(caps, p.caps) ? "selected" : ""}`}
                  onClick={() => choosePreset(p)}
                >
                  <span className="preset-label"><GI d={p.icon} size={14} /> {p.label}</span>
                  <span className="preset-blurb">{p.blurb}</span>
                  <span className="preset-caps mono">
                    {p.caps.perTradeUsdg}/trade · {p.caps.dailyUsdg}/day · {p.caps.maxDrawdownPct}% breaker ·{" "}
                    lasts {p.caps.expiryDays} days
                  </span>
                </button>
              ))}
            </div>

            <p className="field-lead">Pick a preset above, or fine-tune the limits:</p>
            <div className="grant-fields">
              <label className="field">
                <span className="field-label">most it can spend on one trade</span>
                <span className="field-input">
                  <input type="text" inputMode="decimal" value={capShown("perTradeUsdg")} onChange={set("perTradeUsdg")} />
                  <span className="field-unit">USDG</span>
                </span>
              </label>
              <label className="field">
                <span className="field-label">most it can spend in a day</span>
                <span className="field-input">
                  <input type="text" inputMode="decimal" value={capShown("dailyUsdg")} onChange={set("dailyUsdg")} />
                  <span className="field-unit">USDG</span>
                </span>
              </label>
              <label className="field">
                <span className="field-label">
                  Renew every{" "}
                  <Info>{RENEW_EVERY_TIP}</Info>
                </span>
                <span className="field-input">
                  <input type="text" inputMode="numeric" value={capShown("expiryDays")} onChange={set("expiryDays")} />
                  <span className="field-unit">days</span>
                </span>
              </label>
              <label className="field">
                <span className="field-label">most trades per day</span>
                <span className="field-input">
                  <input type="text" inputMode="numeric" value={capShown("maxOpsPerDay")} onChange={set("maxOpsPerDay")} />
                  <span className="field-unit">trades</span>
                </span>
              </label>
              <label className="field">
                <span className="field-label">
                  stop buying if it&apos;s down by{" "}
                  <Info>A loss stop. If the account drops this far below its best value, the agent opens nothing new until it recovers. It can still sell. Merrymen&apos;s software does this, not the blockchain.</Info>
                </span>
                <span className="field-input">
                  <input type="text" inputMode="numeric" value={capShown("maxDrawdownPct")} onChange={set("maxDrawdownPct")} />
                  <span className="field-unit">%</span>
                </span>
              </label>
            </div>
            {capError && (
              <p className="grant-cap-error" role="alert">
                {capError}
              </p>
            )}

            <div className="grant-summary">
              On {isMainnet ? "Robinhood Chain" : "the testnet"}, this agent can trade
              at most <b>{caps.perTradeUsdg} USDG</b> per trade, <b>{caps.dailyUsdg} USDG</b> per day,
              and <b>{caps.maxOpsPerDay}</b> trades per day. It stops buying if it&apos;s down{" "}
              <b>{caps.maxDrawdownPct}%</b> from its best value, and this permission runs <b>{caps.expiryDays} days</b>, then you renew it.
              <br />
              <br />
              {/*
                This used to read "these limits are enforced by the blockchain — the agent
                literally cannot exceed them", which was true of two of the five. The signed
                key carries an expiry and a call policy; there is no on-chain accumulator for a
                daily USDG total, no on-chain count of the trades, and the drawdown breaker is a
                separate contract this signature does not install. All three are counters in
                the worker — the process a compromise owns. Saying so costs a sentence and is the
                difference between a promise and a claim.
              */}
              The per-trade limit and expiry are enforced by your wallet. Daily spending, drawdown,
              and trade-count limits depend on the agent software.
              {/*
                The second copy of this sentence. Trades-per-day was corrected on the
                loaded-grant panel, in the README, in WallPanel and in Console — and missed
                here, in the create flow, which is the one place every single user reads it.
                It rested on ZeroDev's rate-limit policy, whose contract has no bytecode on
                Robinhood Chain.
              */}
            </div>

            {mode === "create" ? (
              <button className="grant-btn" onClick={onCreate} disabled={status !== null || createBlocked}>
                {status ??
                  (createBlocked
                    ? "acknowledge the real-funds warning above first"
                    : `Create my agent on ${isMainnet ? "Robinhood Chain" : "the testnet"}`)}
              </button>
            ) : (
              <>
                {/*
                  RESTORE RE-SIGNS THE LIMITS ON SCREEN, and the old ones are not
                  recoverable — they lived in the grant blob this browser lost, not
                  on the chain. So a disk-wipe recovery silently re-signs whatever
                  the form happens to hold.

                  The default is the scout preset, so the silent direction is now
                  NARROWER than most people's previous wall on MONEY, which is the
                  safe way round. Its LIFETIME is the monthly default, which can be
                  longer than a lost weekly key's — the per-trade cap and the call
                  allowlist bound a key however long it lives, and the sentence
                  below names the days so nobody restores a lifetime unread.
                  Saying so is still better than relying on that: someone
                  restoring a warlord wallet should know their caps just shrank,
                  and someone who had tighter limits should know to set them again.
                */}
                <p className="field-lead" style={{ marginTop: 12 }}>
                  This signs the limits shown above — <b>{caps.perTradeUsdg} USDG</b> a trade,{" "}
                  <b>{caps.dailyUsdg}</b> a day, for <b>{caps.expiryDays} days</b>. Your old
                  limits lived in the key you lost, so nothing can read them back; set them here
                  if they mattered. Revocation spends ETH for network fees; it does not move your trading balances.
                </p>
                {preview && <div className="grant-note" data-restore-funding style={{ marginTop: 12 }}>
                  <b>ETH for revocation fees</b>
                  <p>Restore revokes earlier permissions on {restoreNetworks.length > 1 ? "both networks below, starting with the current network" : "the network below"} before signing a replacement. Fund this same account address on {restoreNetworks.length > 1 ? "each network" : "this network"}:</p>
                  <code style={{ display: "block", overflowWrap: "anywhere" }}>{preview.smartAccount}</code>
                  <CopyBtn value={preview.smartAccount} label="copy restore funding address" />
                  <ul>{restoreNetworks.map(network => <li key={network}>
                    <b>{network === MAINNET ? "Robinhood Chain" : "Robinhood Chain testnet"} ({network})</b>: send {network === TESTNET ? "testnet ETH" : "ETH"} for network fees.
                  </li>)}</ul>
                  {restoreNetworks.includes(TESTNET) && <p><a href={FAUCET_URL} target="_blank" rel="noreferrer">Get testnet ETH from the faucet ↗</a>, then send it to the account above on testnet.</p>}
                  <p>Balances do not move between networks. Revocation needs ETH even when trading gas is sponsored; an empty destination account also needs ETH. If you see AA21 or an insufficient-funds error, fund the named network and retry here.</p>
                </div>}
                <label className="ack-row"><input type="checkbox" checked={restoreRevocationAck} disabled={status !== null} onChange={e => setRestoreRevocationAck(e.target.checked)} /><span>I understand restore first stops the service and revokes earlier permissions on {restoreNetworks.map(network => network === MAINNET ? "Robinhood Chain (4663)" : "Robinhood Chain testnet (46630)").join(" and ")}. The account needs ETH for network fees on {restoreNetworks.length > 1 ? "both networks" : "this network"} before a new permission can be signed.</span></label>
                <button
                  className="grant-btn"
                  onClick={() => void onRestore()}
                  disabled={status !== null || createBlocked || !preview || !restoreRevocationAck}
                >
                  {status ??
                    (createBlocked
                      ? "acknowledge the real-funds warning above first"
                      : !preview
                        ? "check your owner key above first"
                        : `Restore & arm ${short(preview.smartAccount)}`)}
                </button>
              </>
            )}
            {error && <div className="grant-error mono">{error}{isWallTooWide(error) && <> <a href="/settings">Review custom tokens</a></>}</div>}
            </fieldset>
          </div>
        )}

        {/* ─── phase 2: back up the owner key (gated) ──────────────────── */}
        {grant && !backedUp && !desynced && !switching && (
          <div className="grant-panel">
            <h1 className="grant-title">back up your owner key</h1>
            <p className="grant-sub">
              This key controls the account and <b>every dollar you fund it with</b>. It lives only
              in this browser. Save it somewhere safe now — if you lose it, the funds are gone. We
              can&apos;t recover it for you.
            </p>

            <div className="key-box mono">
              <div className="key-row">
                <span className="rk">owner key</span>
                <span className="rv" style={{ wordBreak: "break-all" }}>
                  {/* The fallback used to read "(external wallet — no key
                      stored)", which was untrue in the only case that reached
                      it: the key WAS generated here and IS in this browser, the
                      screen just had the server-shaped grant that omits it. A
                      wrong explanation on a backup screen is worse than an
                      honest admission that something is off. */}
                  {/* ABSENCE MEANS TWO DIFFERENT THINGS, and the warning
                      below is only true of one of them. A Privy-owned account
                      HAS no key here by design; telling its owner we could not
                      read it — and to stop funding — describes a failure that
                      did not happen, on the screen where being wrong costs the
                      most. */}
                  {isPrivyOwned(grant)
                    ? "held by your Privy login — merrymen never sees it"
                    : reveal
                      ? (grant.demoOwnerPrivateKey ??
                        "couldn't read your owner key — don't fund this account, and tell us")
                      : "•".repeat(40)}
                </span>
              </div>
              <div className="key-actions">
                {/* Nothing to reveal when there is nothing held here. */}
                {!isPrivyOwned(grant) && (
                  <button className="copy-btn" onClick={() => setReveal((r) => !r)}>
                    {reveal ? "hide" : "reveal"}
                  </button>
                )}
                {grant.demoOwnerPrivateKey && (
                  <CopyBtn value={grant.demoOwnerPrivateKey} label="copy key" />
                )}
              </div>
            </div>

            <label className="ack-row">
              <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} />
              <span>I&apos;ve saved my owner key somewhere safe. I understand losing it means losing the funds.</span>
            </label>

            <button className="grant-btn" onClick={confirmBackup} disabled={!ack}>
              I&apos;ve backed it up — fund the account
            </button>

            <div className="grant-note">
              Account: <span className="mono">{short(grant.smartAccount)}</span>
            </div>
          </div>
        )}

        {/* ─── phase 3: fund the account ───────────────────────────────── */}
        {grant && backedUp && (!desynced || replacementRequired || session?.hosted) && !switching && (
          <div className="grant-panel">
            {/* Tokens added in settings after this key was signed. The wall can't
                widen without a signature — that's the point — so say it plainly
                and put the fix one click away. */}
            {/* `resignBy`, not the owner key. A Privy agent's basket can carry
                uncovered tokens exactly like anyone else's — and gating this on
                a key that never exists for them meant the cohort CreateAgent
                mints was never even TOLD its key did not cover its basket. */}
            {uncoveredNames.length > 0 && resignBy && (
              <div className="renew-note">
                <GI d="lock" size={14} /> <b>
                  {uncoveredNames.length === 1
                    ? "One token in your basket isn't"
                    : `${uncoveredNames.length} tokens in your basket aren't`}
                </b>{" "}
                covered by your agent&apos;s current key:{" "}
                <span className="mono">{uncoveredNames.join(", ")}</span>. The tradable list is
                sealed into the signature when you sign it, so neither adding a token nor a new pool
                appearing can widen it.
                <br />
                Your merryman <b>won&apos;t buy {uncoveredNames.length === 1 ? "it" : "them"}</b> until
                you re-sign — buying something it can&apos;t sell back would leave you holding a
                position with no way out, and no cap protects you from that.
                <br />
                Review and renew your permission below; network fees apply to revoking earlier keys.
                {watchedNotTraded.length > 0 && (
                  /* AND WHAT RE-SIGNING WILL NOT FIX. Coverage and selection are
                     two different gates; this panel only ever spoke about the
                     first, so an owner could do exactly what it said and still
                     have an agent that never touches the token. */
                  <>
                    <br />
                    <br />
                    One more thing, and a signature won&apos;t do it:{" "}
                    <b>{watchedNotTraded.join(", ")}</b>{" "}
                    {watchedNotTraded.length === 1 ? "is" : "are"} on your watch list but not in
                    your <b>trading basket</b>, so your agent will follow{" "}
                    {watchedNotTraded.length === 1 ? "it" : "them"} and never buy. Tick{" "}
                    {watchedNotTraded.length === 1 ? "it" : "them"} on in Settings → Trading basket.
                  </>
                )}
                {/*
                  SCROLLS, does not sign — the same correction the expiry prompt
                  below already got, and for the same reason. This button called
                  renewKey() directly with `disabled={renewing}` as its only
                  guard, which is the exact shape that became a hole once the
                  panel below gained a chain move: change the chain down there,
                  come back up here, press this, and you re-sign onto another
                  chain under a banner promising "same wallet, same caps".

                  One signing control, one set of conditions, and everything
                  else points at it. This is one of the things pointing at it.
                */}
                <button
                  className="grant-btn"
                  style={{ marginTop: 10, width: "100%" }}
                  onClick={showResign}
                >
                  {`re-sign to cover ${uncoveredNames.join(", ")} →`}
                </button>
              </div>
            )}
            {/* Key renewal first revokes the earlier generation on-chain. */}
            {(() => {
              const notice = expiryNotice();
              if (!notice) return null;
              const { secsLeft, expired } = notice;
              return (
                <div className={expired ? "renew-note expired" : "renew-note"}>
                  {expired ? (
                    <><GI d="clock" size={13} /> <b>Your agent&apos;s permission has ended.</b> Trading is paused; your money has not moved.</>
                  ) : (
                    <><GI d="clock" size={13} /> <b>Your agent&apos;s permission ends in {Math.max(1, Math.ceil(secsLeft / 86_400))} day{secsLeft > 86_400 ? "s" : ""}.</b></>
                  )}{" "}
                  Review and renew your trading permissions below.
                  {/*
                    SCROLLS, does not sign. This button used to call renewKey()
                    directly with `disabled={renewing}` as its only guard — which
                    became a hole the moment the panel below gained a chain move:
                    tick "move to real money" down there, scroll up, press this,
                    and you re-signed onto mainnet with no acknowledgement and no
                    change diff, under a banner promising "the same caps".

                    Duplicating the guard would work until the next guard is added
                    to one copy and not the other. One signing control, one set of
                    conditions, and everything else points at it.
                  */}
                  <button
                    className="grant-btn"
                    style={{ marginTop: 10, width: "100%" }}
                    onClick={showResign}
                  >
                    review and renew permission →
                  </button>
                </div>
              );
            })()}
            <h1 className="grant-title">fund your account</h1>
            <p className="grant-sub">
              {grantIsTestnet ? (
                <>
                  Send only <b>testnet ETH</b> to this address. Trades here use simulated funds.
                </>
              ) : (
                <>
                  {gasSponsored ? (
                    <>
                      Send <b>USDG (trading capital)</b> on Robinhood Chain (4663) to the account
                      address below — the network fee on every trade is covered, so USDG is all you
                      need to send for now. Renewing the permission and withdrawing still need a
                      little ETH. <b>Real funds</b> — double-check the address and start with a
                      small test amount first.
                    </>
                  ) : (
                    <>
                      Send <b>ETH (for gas)</b> and <b>USDG (trading capital)</b> on Robinhood Chain
                      (4663) to the account address below. <b>Real funds</b> — double-check the
                      address and start with a small test amount first.
                    </>
                  )}
                </>
              )}
            </p>


            <div className="fund-addr mono">
              <span className="rk">account address · {chainLabel(grant.chainId)}</span>
              <span className="rv" style={{ wordBreak: "break-all" }}>{grant.smartAccount}</span>
              <CopyBtn value={grant.smartAccount} label="copy address" />
            </div>

            <div className="grant-note" style={{ marginTop: 12 }}>
              Deposit to the account address above, on {chainLabel(grant.chainId)} only — the same address on any other network is not this agent, and funds sent there are stuck beyond any re-sign. Use <Link href="/profile">Withdraw in Profile</Link> to move funds out.
            </div>

            <div className="fund-balances">
              <div className={`fund-bal ${gasFunded ? "ok" : ""}`}>
                <span className="fund-bal-k">native gas</span>
                <span className="fund-bal-v mono">
                  {funding ? (Number(funding.gasWei) / 1e18).toFixed(5) : "…"}
                </span>
                <span className="fund-bal-s">
                  {gasFunded
                    ? "funded ✓"
                    : grantIsTestnet
                      ? "testnet network fees"
                      : gasSponsored
                        // Not 'needed to deploy + trade': it is needed for neither.
                        // What it IS still needed for: a renewal, and the way out.
                        ? "covered — still needed to renew or withdraw"
                        : "needed to deploy + trade"}
                </span>
              </div>
              {/* On testnet this tile reads the MAINNET USDG contract, so it is pinned at 0.00
                  forever no matter what lands. Show a dash + why, not a zero that looks like
                  the deposit vanished. */}
              <div className={`fund-bal ${!grantIsTestnet && usdgFunded ? "ok" : ""}`}>
                <span className="fund-bal-k">USDG</span>
                <span className="fund-bal-v mono">
                  {grantIsTestnet ? "—" : funding ? funding.usdg.toFixed(2) : "…"}
                </span>
                <span className="fund-bal-s">
                  {grantIsTestnet
                    ? "not tracked on the testnet — merrymen only knows the mainnet USDG address"
                    : usdgFunded
                      ? "funded ✓"
                      : "the agent's trading capital"}
                </span>
              </div>
            </div>

            <div className="fund-actions">
              {grantIsTestnet ? (
                <a className="grant-btn" href={FAUCET_URL} target="_blank" rel="noreferrer" style={{ textAlign: "center", textDecoration: "none" }}>
                  open the gas faucet ↗
                </a>
              ) : (
                <a
                  className="grant-btn"
                  href={`${explorerFor(grant.chainId)}/address/${grant.smartAccount}`}
                  target="_blank"
                  rel="noreferrer"
                  style={{ textAlign: "center", textDecoration: "none" }}
                >
                  view on explorer ↗
                </a>
              )}
              <button className="copy-btn" onClick={refreshBalances}>
                refresh balances
              </button>
            </div>

            {canTrade ? (
              <div className="fund-ready mono">
                {grantIsTestnet ? (
                  <>
                    Testnet ETH received. {session?.hosted ? "Open your agent to follow paper trades." : <>Run <code>merrymen start</code> to begin paper trading.</>}
                  </>
                ) : usdgFunded ? (
                  <>
                    {/* Hosted has nothing to start: the orchestrator spawns a worker
                        per tenant on its own clock. Telling a hosted owner to run a
                        CLI they never installed is the first instruction the product
                        gives them, and it does not apply. */}
                    Funds received. {session?.hosted ? <>Open your agent.</> : <>Run <code>merrymen start</code> to begin.</>}
                  </>
                ) : (
                  <>
                    ETH received. Add <b>USDG</b> for live trading.
                  </>
                )}
                {/*
                  THE WAY OUT OF STEP THREE.

                  The rail across the top promises CHOOSE → BACK UP → FUND → RIDE,
                  and RIDE was not a place you could get to: funding is an external
                  action with no completion event, so the wizard just sat on step
                  three forever. The only exit was "back to the band" at the very
                  bottom of the page, below the fold, in a row it shares with
                  "switch to another wallet" and a red "discard & start over" — so
                  the nearest thing to a next step looked like one of two ways to
                  throw the wallet away.

                  Shown from the moment GAS lands rather than waiting for capital,
                  because the agent is already doing something at that point: with
                  no USDG it runs on paper, which is exactly what somebody
                  who has just funded gas wants to watch.
                */}
                <Link
                  href="/"
                  className="grant-btn"
                  style={{ marginTop: 12, width: "100%", textAlign: "center", textDecoration: "none", display: "block" }}
                >
                  open your agent →
                </Link>
              </div>
            ) : (
              <div className="grant-note">
                waiting for the first deposit to land — usually under a minute, sometimes
                a few. this panel checks every few seconds on its own, so leave it open;
                you do not need to refresh.
                {!grantIsTestnet && " (no faucet on mainnet — send from your own wallet or exchange)"}
              </div>
            )}

            <div className="grant-result mono" style={{ marginTop: 18 }}>
              <div>
                <span className="rk">chain</span>
                <span className="rv">{chainLabel(grant.chainId)}</span>
              </div>
              <div>
                <span className="rk">owner</span>
                <span className="rv">{short(grant.owner)}</span>
              </div>
              <div>
                <span className="rk">session key</span>
                <span className="rv">{short(grant.sessionKeyAddress)}</span>
              </div>
              <div>
                <span className="rk">expires</span>
                <span className="rv">{fullDateTime(grant.expiresAt * 1000)}</span>
              </div>
            </div>

            {/*
              FOUR NUMBERS ON ONE LINE, EACH ABLE TO EXPLAIN ITSELF.

              A tester read "breaker 5%" and asked what it meant — reasonably,
              since the row is four pieces of jargon with no way in. Each now
              carries an "i" whose text comes from packages/core/src/explain.ts,
              the same entries the chat answers from, so the hover and the agent
              cannot drift apart into two different explanations of one number.

              The tooltips are not decoration. Three of these four caps are
              enforced by merrymen's own software rather than by the chain, and
              the entries say so — which is the single most important thing an
              owner can know about a row that otherwise reads as four equally
              hard guarantees.
            */}
            <div className="caps caps-row">
              <span className="cap">
                max <b>{grant.caps.perTradeUsdg} USDG</b>/trade
                <Info>{conceptTooltip("Per trade limit")}</Info>
              </span>
              <span className="cap">
                <b>{grant.caps.dailyUsdg} USDG</b>/day
                <Info>{conceptTooltip("Per day limit")}</Info>
              </span>
              <span className="cap">
                <b>{grant.caps.maxOpsPerDay}</b> ops/day
                <Info>{conceptTooltip("daily cap")}</Info>
              </span>
              <span className="cap">
                breaker <b>{grant.caps.maxDrawdownPct}%</b>
                <Info>{conceptTooltip("drawdown breaker")}</Info>
              </span>
            </div>

            {/*
              WHAT THIS SIGNATURE ACTUALLY CARRIES.
              Until now nothing anywhere showed an owner the capabilities sealed into their own
              key. That mattered once the wall changed: a key signed earlier carries permissions a
              key signed today does not, both are valid, and the only way to tell them apart was to
              read the JSON. Capability drift you cannot see is capability drift you cannot act on.
            */}
            <div className="grant-summary" style={{ marginTop: 14 }}>
              <b>Trading permissions</b>
              <ul style={{ margin: "10px 0 0", paddingLeft: 18, lineHeight: 1.7 }}>
                <li>
                  <b>Stock list</b> —{" "}
                  {grant.grantFeatures?.includes(TRADEABLE_V2)
                    ? "the full tradeable set."
                    : "the legacy three (QQQ, NVDA, TSLA) only. Re-sign below to widen it."}
                </li>
                <li>
                  <b>Withdrawals</b> — use Withdraw on the Me page. Renewing removes any older agent transfer permission.
                </li>
                <V4PermissionLine grant={grant} configuredAdapter={v4Adapter} />
                {/*
                  TWO VENUES THIS LIST NEVER MENTIONED. The block above says
                  "capability drift you cannot see is capability drift you
                  cannot act on", and then showed three lines out of five —
                  docs/owner-runbook-pons.md even instructs the owner to check
                  here for the Pons adapter, which was never rendered.

                  The class line matters most: it is the only permission in the
                  wall that lets an agent buy something nobody named, and it
                  puts assets in a contract rather than the account. An owner
                  should not have to read grant.json to find that out.
                */}
                <li>
                  <b>Bonding curves</b> —{" "}
                  {grantPonsAdapter(grant) ? (
                    <>sealed to {short(grantPonsAdapter(grant)!)}.</>
                  ) : (
                    "not granted."
                  )}
                </li>
                <li>
                  <b>Class route</b> —{" "}
                  {grantPonsClassVault(grant) ? (
                    <span style={{ color: "var(--amber, var(--red))" }}>
                      this key may buy tokens you never named, held in your vault at{" "}
                      {short(grantPonsClassVault(grant)!)}. <b>Renew below</b> to remove it.
                    </span>
                  ) : (
                    "not granted."
                  )}
                </li>
              </ul>
            </div>
            {/*
              RE-SIGN ON PURPOSE, not only when the key is nearly dead.

              The only renewal button lived inside the expiry notice, which
              returns null unless the key has under three days left. So an owner
              who wanted to re-sign a HEALTHY key — the exact thing the panel
              above tells them to do, twice, with the words "renew below" — had
              no button to press. The routes that did work were: wait for it to
              nearly expire, add a token it does not cover, or go through a flow
              labelled "switch to another wallet" and paste the owner key back in.

              That gap has a cost beyond awkwardness. The wall changes: a policy
              contract turned out to be undeployed on this chain, and every key
              signed before that fix carries a pointer into empty space. Fixing
              the wall does nothing for a key already signed — re-signing is the
              only remedy, and it was the one thing the page would not let you do.

              Caps are editable here on purpose. They are sealed into the
              signature, so this is the only moment they can change, and offering
              a re-sign that silently keeps the old numbers would send owners
              back through the side door for the other half of the job.
            */}
            <div id="resign" tabIndex={-1} aria-label="Trading permission renewal" className="grant-summary" style={{ marginTop: 14 }}>
              {renewed && !renewing && !error ? (
                <section id="renewal-complete" data-testid="renewal-complete" tabIndex={-1} aria-labelledby="renewal-complete-title" className="grant-renewal-complete">
                  <div role="status">
                    <h2 id="renewal-complete-title">Permission renewed</h2>
                    <p>Earlier permissions were revoked on-chain. The server saved your new permission for <b>{chainLabel(grant.chainId)}</b>.</p>
                    <p>You&apos;re done signing. Open your agent to see whether it has accepted this permission and any remaining setup steps.</p>
                  </div>
                  <Link href="/chat" className="grant-btn" style={{ display: "block", textAlign: "center", textDecoration: "none" }}>View agent status</Link>
                  <button className="copy-btn" style={{ marginTop: 12 }} onClick={editPermissionsAgain}>Edit permissions again</button>
                </section>
              ) : <>
              <b>Renew your permission.</b> First, stop the service and revoke earlier permissions on-chain; then sign a replacement with the limits below. Your account address stays the same.
              <p>Revocation uses ETH for network fees. When moving networks, it runs on both the current and selected networks. Trading stays stopped if revocation or the replacement fails; your recovery access is kept.</p>
              <p>The replacement uses today&apos;s permission rules. Review the network, assets, and limits before continuing. The owner key bypasses these limits and must stay private.</p>
              {resignBy ? (
                <>
                  <fieldset className="grant-renewal-fields" disabled={renewing || securityBusy}>
                  <div className="grant-fields" style={{ marginTop: 12 }}>
                    <label className="field">
                      <span className="field-label">Autonomous Trencher permission</span>
                      <span>
                        <input type="checkbox" checked={autonomousTrencher} disabled={!TRENCHER_FACTORY}
                          onChange={e=>setAutonomousTrencher(e.target.checked)} />
                        Allow my agent to discover and trade new pool tokens without adding each contract.
                      </span>
                      <small>
                        Tokens stay in your trading vault and sale proceeds return to your account. The vault limits buys to $5 each and $25 per 24-hour window; your lower signed limits still apply. A discovered token can lose all its value or become unsellable. This permission does not turn live trading on.
                        {!TRENCHER_FACTORY && " The new vault deployment is not configured yet; this permission is unavailable."}
                      </small>
                    </label>
                    <label className="field">
                      <span className="field-label">most it can spend on one trade</span>
                      <span className="field-input">
                        <input type="text" inputMode="decimal" value={capShown("perTradeUsdg")} onChange={set("perTradeUsdg")} />
                        <span className="field-unit">USDG</span>
                      </span>
                    </label>
                    <label className="field">
                      <span className="field-label">most it can spend in a day</span>
                      <span className="field-input">
                        <input type="text" inputMode="decimal" value={capShown("dailyUsdg")} onChange={set("dailyUsdg")} />
                        <span className="field-unit">USDG</span>
                      </span>
                    </label>
                    <label className="field">
                      <span className="field-label">most trades per day</span>
                      <span className="field-input">
                        <input type="text" inputMode="numeric" value={capShown("maxOpsPerDay")} onChange={set("maxOpsPerDay")} />
                        <span className="field-unit">trades</span>
                      </span>
                    </label>
                    <label className="field">
                      <span className="field-label">Renew every</span>
                      <span className="field-input">
                        <input type="text" inputMode="numeric" value={capShown("expiryDays")} onChange={set("expiryDays")} />
                        <span className="field-unit">days</span>
                      </span>
                      <small>{RENEW_EVERY_TIP}</small>
                    </label>
                    <label className="field">
                      <span className="field-label">drawdown limit</span>
                      <span className="field-input">
                        <input type="text" inputMode="numeric" value={capShown("maxDrawdownPct")}
                          onChange={set("maxDrawdownPct")} disabled={renewing}
                          aria-invalid={!parseAmount(capShown("maxDrawdownPct"), CAP_FIELDS.maxDrawdownPct).ok} />
                        <span className="field-unit">%</span>
                      </span>
                      <small>
                        New buys pause when drawdown is at or above this percentage below the account&apos;s recorded peak. Selling remains allowed by this limit.
                        Raising it allows a larger loss before buys pause; it does not recover losses or reset the peak. Choose a whole percentage from 1 to 50.
                      </small>
                    </label>
                  </div>
                  {/*
                    MONTHLY IN ONE TAP, AND ONLY EVER BY A TAP.

                    New permissions run `DEFAULT_PERMISSION_DAYS`, but a renewal
                    pre-fills the caps its owner signed last time — exactly, on
                    purpose, and pinned by tests — so an agent signed weekly
                    would renew weekly forever unless somebody offered the switch.
                    This is that offer, shown only while the SIGNED lifetime is
                    shorter than the default.

                    It is an edit to the form and nothing more: it moves the
                    "Renew every" field to thirty exactly as typing would, so the
                    change appears in the "Signing now also changes" line below,
                    and signing still waits for the same acknowledgement and the
                    same button. Never applied silently, and never on the retry
                    path, which must re-send the caps already signed.
                  */}
                  {typeof grant.caps.expiryDays === "number" && grant.caps.expiryDays < DEFAULT_PERMISSION_DAYS && (
                    <div className="renew-monthly" data-renew-monthly style={{ marginTop: 12 }}>
                      <p className="field-lead">
                        Sign once a month instead: this sets <b>Renew every</b> to {DEFAULT_PERMISSION_DAYS} days.
                        Every other limit stays exactly as it is.
                      </p>
                      <button
                        type="button"
                        className="copy-btn"
                        aria-pressed={monthlyChosen}
                        disabled={monthlyChosen}
                        onClick={chooseMonthly}
                      >
                        {`Renew monthly (${DEFAULT_PERMISSION_DAYS} days)`}
                      </button>
                    </div>
                  )}
                  {capsInputInvalid && <p className="grant-cap-error" role="alert">{capError || "Enter valid limits before signing."}</p>}
                  {/*
                    MOVING A KEY BETWEEN CHAINS, as a first-class action.

                    Testnet cannot trade anything. Every token and router address
                    merrymen knows is a mainnet-4663 deployment (preflight.ts's
                    chain guard says so in as many words), so a grant on 46630 is
                    a rehearsal that can never become a performance. The only way
                    off it was a control labelled "switch to another wallet",
                    which is where the chain picker happens to live — a new user
                    on a faucet asked "how to do leave testnet?" and could not
                    find it, because nothing on the page is called that.

                    Deliberately NOT a silent default. The mount effect pins the
                    selector to the loaded grant precisely so a mainnet owner
                    cannot click renew and land on the sandbox; this keeps that
                    property by making the move an explicit, acknowledged choice
                    with its own button, rather than a selector that could drift.
                  */}
                  <div className="chain-move" style={{ marginTop: 12 }}>
                    <label className="ack-row">
                      <input
                        type="checkbox"
                        checked={chainId !== grant.chainId}
                        onChange={moveChain}
                      />
                      <span>
                        {grant.chainId === MAINNET ? (
                          <>
                            Move this key to <b>the testnet ({TESTNET})</b> — it will stop being
                            able to trade
                            {session?.hosted
                              ? ", and on this service it cannot be used for anything: your agent trades Robinhood Chain. Turn Paper on in Settings instead."
                              : "."}
                          </>
                        ) : (
                          <>Move this key to <b>Robinhood Chain ({MAINNET})</b> — the network your agent trades on.</>
                        )}
                      </span>
                    </label>
                  </div>
                  {chainId === MAINNET && grant.chainId !== MAINNET && (
                    <div className="mainnet-warning" style={{ marginTop: 10 }}>
                      <b>This uses real funds.</b> Anyone with access to the keys saved in this browser can control your funds. Keep your recovery key private.
                      <br />
                      <br />
                      Your account address does not change, so anything already sitting at{" "}
                      <span className="mono">{short(grant.smartAccount)}</span> on mainnet stays
                      there. Testnet balances do not transfer to mainnet.
                      <label className="ack-row" style={{ marginTop: 10 }}>
                        <input
                          type="checkbox"
                          checked={mainnetAck}
                          onChange={(e) => setMainnetAck(e.target.checked)}
                        />
                        <span>
                          I understand — real funds, a recovery key stored in this browser can bypass every cap. I must keep it private.
                        </span>
                      </label>
                    </div>
                  )}
                  {/*
                    Say what is about to change BEFORE it changes, and only when
                    something has. A re-sign that quietly moves a cap the owner
                    edited and forgot is the same class of surprise as one that
                    quietly keeps it.
                  */}
                  {anyChange && (
                    <p className="field-lead" style={{ marginTop: 10 }}>
                      Signing now also changes: {allChanges.join(" · ")}.
                    </p>
                  )}
                  {/*
                    Blocked, not hidden, when a chain move needs its
                    acknowledgement. A button that vanishes leaves the reader
                    wondering what they did wrong; a disabled one sits directly
                    under the checkbox that enables it.
                  */}
                  <div className="grant-note" data-renewal-funding style={{ marginTop: 12 }}>
                    <b>ETH for revocation fees</b>
                    <p>Before continuing, fund this same account address on {chainId !== grant.chainId ? "each network below" : "this network"}:</p>
                    <code style={{ display: "block", overflowWrap: "anywhere" }}>{grant.smartAccount}</code>
                    <CopyBtn value={grant.smartAccount} label="copy revocation funding address" />
                    <ul>
                      {[grant.chainId, ...(chainId !== grant.chainId ? [chainId] : [])].map(network => <li key={network}>
                        <b>{network === MAINNET ? "Robinhood Chain" : "Robinhood Chain testnet"} ({network})</b>: send {network === TESTNET ? "testnet ETH" : "ETH"} for network fees.
                      </li>)}
                    </ul>
                    {(grant.chainId === TESTNET || chainId === TESTNET) && <p><a href={FAUCET_URL} target="_blank" rel="noreferrer">Get testnet ETH from the faucet ↗</a>, then send it to the account above on testnet.</p>}
                    <p>Balances do not move between networks. Revocation needs ETH even when trading gas is sponsored; an empty account on the destination network also needs ETH. If you see AA21 or an insufficient-funds error, fund the named network and retry here.</p>
                  </div>
                  <label className="ack-row" style={{ marginTop: 12 }}><input type="checkbox" checked={renewalAck} onChange={e => setRenewalAck(e.target.checked)} /><span>I authorize revoking earlier permissions on-chain before signing the replacement and understand network fees apply.</span></label>
                  <button
                    className="grant-btn"
                    style={{ marginTop: 10, width: "100%" }}
                    onClick={() => void renewKey()}
                    disabled={renewing || securityBusy || !renewalAck || capsInputInvalid || (chainId === MAINNET && grant.chainId !== MAINNET && !mainnetAck)}
                  >
                    {renewing
                      ? "re-signing…"
                      : chainId !== grant.chainId
                        ? chainId === MAINNET
                          ? "move to Robinhood Chain & re-sign"
                          : "move to the testnet & re-sign"
                        : "revoke earlier permissions & re-sign"}
                  </button>
                  </fieldset>
                  {renewing && <p className="field-lead" role="status">{status ?? "re-signing…"}</p>}
                  {/* A preflight refusal leaves the prior permission unchanged,
                      including any earlier pending revocation/recovery state. */}
                  {error && (
                    <div className="grant-error mono" role="alert">
                      {error}
                      {isWallTooWide(error) && (
                        <p>
                          Lower spending limits do not shrink the permission list. {" "}
                          <a href="/settings">Review custom tokens</a> and follow the changes described above.
                          If it is too large even without custom tokens, the selected trading routes
                          need a narrower permission; contact support before changing those routes.
                        </p>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <p className="field-lead" style={{ marginTop: 12 }}>
                  {/* TWO DIFFERENT MISSING OWNERS, and the remedies have nothing in
                      common. A legacy agent's key SHOULD be in this browser, so its
                      absence is a problem and pasting it back is the fix. A Privy
                      agent has no key to paste — by design — and the fix is to sign
                      in as the account that owns it. Telling a Privy owner to paste
                      a key is advice that cannot be followed, which is what this
                      panel used to say to the entire Privy cohort. */}
                  {isPrivyOwned(grant) ? (
                    <>
                      Re-signing {short(grant.smartAccount)} needs the login that owns it. This
                      agent is owned by a Privy embedded wallet — there is no key to paste, which
                      is the point of it — so sign in as that account and this control comes back.
                    </>
                  ) : (
                    <>
                      This browser does not hold the owner key for {short(grant.smartAccount)}, and
                      re-signing needs it. Use <b>switch to another wallet</b> below and paste the
                      key in, or run <code>merrymen recover</code> to sweep the funds somewhere you
                      control.
                    </>
                  )}
                </p>
              )}
              </>}
            </div>

            {!renewed && <div className="grant-actions">
              <Link href="/chat" className="grant-btn" style={{ textAlign: "center", textDecoration: "none" }}>View agent status</Link>
            </div>}
            <details className="grant-wallet-options">
              <summary>More wallet options</summary>
              <p>Switch wallets or stop using this permission. Neither option is needed to finish renewing. Discarding stops this service but does not revoke copied session keys on-chain.</p>
              <div className="grant-actions">
              <button
                className="copy-btn"
                style={{ padding: "10px 16px" }}
                disabled={renewing || securityBusy}
                onClick={switchWallet}
              >
                switch to another wallet
              </button>
              <button className="btn-kill" style={{ padding: "10px 16px" }} onClick={() => void discard()} disabled={working}>
                {discarding ? "discarding…" : "discard & start over"}
              </button>
              </div>
            </details>
          </div>
        )}
        </div>
      </div>
    </AppShell>
  );
}
