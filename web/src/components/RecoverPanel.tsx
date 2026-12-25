"use client";

import { privyEnabled } from "@/lib/privy-client";
import type { GrantPurpose } from "@merrymen/core";
import { isAddr } from "@/lib/address";
import { usePrivyOwner } from "@/terminal/usePrivyOwner";
import { MAINNET, TESTNET, useRecover, type RecoverOptions } from "@/world/logic/useRecover";

/**
 * "Get my money out" — the one-click counterpart to `merrymen recover`.
 *
 * Funds sit in a counterfactual smart account, not a plain wallet, so users
 * can't reach them by importing the owner key into MetaMask. This sweeps the
 * balance to any address they control, signed by the owner (sudo) key — works
 * even after a kill switch. For an active agent the server signs with the key in
 * grant.json (nothing typed); after a kill, the user pastes their backed-up key.
 */

const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

/**
 * @param initialOwnerKey The key this browser ALREADY holds, when it holds one.
 *
 * Asking a person to paste a key the page can read from its own localStorage is
 * not security, it is friction — and friction on the exit is the worst place to
 * put it. A user who could not find this flow imported his key into MetaMask
 * instead, saw an empty address, and concluded his money was gone.
 *
 * Left optional and defaulting to empty so /home keeps working exactly as it
 * did: that page is reachable while signed out and on a machine that never had
 * the wallet, which is the case the paste field exists for.
 */
export function RecoverPanel({ initialOwnerKey = "", wallet = "spot", server }: { initialOwnerKey?: string; wallet?: GrantPurpose; /** The permission the server holds for this login (useRecover). */ server?: RecoverOptions["server"] } = {}) {
  return privyEnabled() ? <PrivyRecoverPanel key={wallet} initialOwnerKey={initialOwnerKey} wallet={wallet} server={server} /> :
    <RecoverPanelView key={wallet} initialOwnerKey={initialOwnerKey} wallet={wallet} server={server} privyOwner={null} />;
}
function PrivyRecoverPanel(props: Omit<RecoverOptions, "privyOwner">) {
  return <RecoverPanelView {...props} privyOwner={usePrivyOwner()} />;
}

/** The drawing alone: everything it knows and does is world/logic/useRecover.ts. */
export function RecoverPanelView(props: RecoverOptions) {
  const {
    open, ctx, loadingCtx, ownerKey, setOwnerKey, chainId, setChainId, plan, to, setTo, busy, result, error,
    expand, checkInBrowser, sweepInBrowser, checkPasted, sweep, clientSide, balances, classHoldings, classVault,
    smartAccount, explorer, activeChain, canSubmit, known, unreadable, ethLeg, empty, blind,
    privyOwner, fromSignIn, fromKey,
  } = useRecover(props);

  return (
    <div className="panel recover-panel">
      <div className="section-title">recover funds</div>

      {!open ? (
        <>
          <p className="recover-sub">
            Your money lives in a smart account, not a MetaMask wallet — so importing the owner key
            won&apos;t show it. Sweep it back to any address you control, anytime (even after a kill).
          </p>
          <button className="recover-btn" onClick={() => void expand()}>
            🏹 recover my funds
          </button>
        </>
      ) : loadingCtx ? (
        <p className="recover-sub">reading your account…</p>
      ) : result ? (
        <div className="recover-done">
          {result.txHash ? (
            <>
              <p className="recover-sub">
                <b>Recovered ✓</b> — {result.balances.map((b) => `${b.amount} ${b.symbol}`).join(", ")} sent to{" "}
                <span className="mono">{short(result.to)}</span>.
              </p>
              {result.skipped?.length ? (
                <p className="recover-sub">
                  Left behind, because they refused to transfer:{" "}
                  {result.skipped.map((s) => s.symbol).join(", ")}.
                </p>
              ) : null}
              <a className="recover-btn" href={`${result.explorer}/tx/${result.txHash}`} target="_blank" rel="noreferrer">
                view the transaction ↗
              </a>
            </>
          ) : (
            /* NOTHING MOVED — and this used to render as "Recovered ✓" with a
               link to /tx/null, which reads as explorer lag rather than as
               failure. A false success claim on the escape hatch is the worst
               place in the product to have one: the owner walks away believing
               their money is out. */
            <>
              <p className="recover-sub">
                <b>Nothing moved.</b> Every token in this account refused to transfer, so no
                transaction was sent — your funds are still where they were.
              </p>
              {result.skipped?.length ? (
                <ul className="recover-sub">
                  {result.skipped.map((s) => (
                    <li key={s.symbol}>
                      <span className="mono">{s.symbol}</span> — {s.reason}
                    </li>
                  ))}
                </ul>
              ) : null}
            </>
          )}
        </div>
      ) : (
        <>
          {/* Killed/expired: no stored key — ask for the backed-up one. */}
          {ctx && !ctx.hasStoredKey && !plan && privyOwner && (
            <p className="recover-sub">
              Recovery will be authorised by your signed-in wallet. There is no key to enter — your
              embedded wallet signs it, and merrymen never sees it.
            </p>
          )}
          {ctx && !ctx.hasStoredKey && !plan && !privyOwner && (
            <>
              <p className="recover-sub">
                Enter the recovery key you saved when creating this wallet.
              </p>
              <input
                className="recover-input mono"
                type="password"
                placeholder="owner key (0x…)"
                value={ownerKey}
                onChange={(e) => setOwnerKey(e.target.value)}
                autoComplete="off"
              />
            </>
          )}
          {/* THE CHAIN PICKER AND THE CHECK BUTTON BELONG TO BOTH PATHS.
              Nested inside the key branch above, a Privy-owned agent got the
              "no key needed" sentence and then no way to do anything — the
              screen said recovery was authorised by their wallet and offered
              them nothing to press. */}
          {ctx && !ctx.hasStoredKey && !plan && (
            <>
              <div className="recover-chain">
                <label>
                  <input type="radio" checked={chainId === MAINNET} onChange={() => setChainId(MAINNET)} /> mainnet · 4663
                </label>
                <label>
                  <input type="radio" checked={chainId === TESTNET} onChange={() => setChainId(TESTNET)} /> testnet · 46630
                </label>
              </div>
              <button className="recover-btn" onClick={() => void (clientSide ? checkInBrowser() : checkPasted())} disabled={busy !== null}>
                {busy === "checking" ? "reading the wallet…" : "check what's in it"}
              </button>
            </>
          )}

          {/* Balances known — show them and the sweep form. */}
          {known && (
            <>
              {smartAccount && (
                <p className="recover-sub">
                  account{" "}
                  {explorer ? (
                    <a className="mono" href={`${explorer}/address/${smartAccount}`} target="_blank" rel="noreferrer">
                      {short(smartAccount)} ↗
                    </a>
                  ) : (
                    <span className="mono">{short(smartAccount)}</span>
                  )}{" "}
                  · chain {activeChain}
                </p>
              )}

              {(fromSignIn || fromKey) && (
                <p className="recover-sub">
                  This account was worked out from your {fromKey ? "key" : "sign-in"}. A coin you added yourself may be missing here.
                </p>
              )}

              {empty ? (
                <p className="recover-sub">{fromSignIn ? "Nothing at the account this sign-in owns." : fromKey ? "Nothing at the account this key owns." : "This account is empty — nothing to recover."}</p>
              ) : blind ? (
                /* NOT "empty". Every balance read failed, which is a different
                   fact — and telling someone their account is empty because an
                   RPC blinked is how they conclude their money is gone. */
                <p className="recover-sub">
                  Nothing found — but {unreadable.join(", ")} could not be read. That is NOT a zero
                  balance. Check the RPC and try again before concluding anything.
                </p>
              ) : (
                <>
                  {classHoldings.length > 0 && (
                    <>
                      <p className="recover-sub">
                        <strong>Class vault</strong>
                        {classVault ? <> · <span className="mono">{short(classVault)}</span></> : null}
                      </p>
                      <div className="recover-holdings mono">
                        {classHoldings.map((h) => (
                          <span key={h.token} className="recover-hold">
                            {h.amount} {h.symbol}
                          </span>
                        ))}
                      </div>
                      <p className="recover-sub">
                        Held in a separate contract, not in the account. Recovery empties it into the
                        account first, then moves everything in a second operation.
                      </p>
                    </>
                  )}
                  {balances.length > 0 && classHoldings.length > 0 && (
                    <p className="recover-sub">
                      <strong>Smart account</strong>
                    </p>
                  )}
                  <div className="recover-holdings mono">
                    {balances.map((b) => (
                      <span key={b.symbol} className="recover-hold">
                        {b.amount} {b.symbol}
                      </span>
                    ))}
                  </div>
                  {ethLeg && (
                    <p className="recover-sub">
                      <strong>Native ETH</strong> · approximately{" "}
                      <span className="mono">{ethLeg.recoverable}</span> ETH recoverable, leaving about{" "}
                      <span className="mono">{ethLeg.reserve}</span> ETH on the account to pay for the
                      withdrawal itself.
                    </p>
                  )}

                  {!canSubmit && (
                    <p className="recover-warn">
                      Recovery sends an on-chain transaction, so it needs your bundler key. Add a free
                      Pimlico key in <a href="/settings">settings</a>, then come back.
                    </p>
                  )}

                  <input
                    className="recover-input mono"
                    type="text"
                    placeholder="send to… (an address you control, e.g. MetaMask)"
                    value={to}
                    onChange={(e) => setTo(e.target.value)}
                    autoComplete="off"
                  />
                  {/* A DISABLED BUTTON THAT EXPLAINS ITSELF.
                      Silence here cost a user his whole attempt: he had done
                      everything right and the only feedback was a button that
                      would not press. */}
                  {to.trim().length > 0 && !isAddr(to) && (
                    <p className="recover-warn">
                      That doesn&rsquo;t look like an address yet — it should be 40 characters of
                      hex, with or without the <code>0x</code>. Paste the receiving address from
                      your wallet or exchange.
                    </p>
                  )}
                  <button
                    className="recover-btn go"
                    onClick={() => void (clientSide ? sweepInBrowser() : sweep())}
                    disabled={busy !== null || !canSubmit || !isAddr(to)}
                  >
                    {busy === "sweeping" ? "signing & sending (up to a minute)…" : "recover funds →"}
                  </button>
                </>
              )}
            </>
          )}

          {error && <p className="recover-err mono">{error}</p>}

          <p className="recover-note">
            Signed by your <b>owner key</b> (not the capped session key), so it works after a kill and
            isn&apos;t bound by trade limits. Same engine as <span className="mono">merrymen recover</span>.
          </p>
        </>
      )}
    </div>
  );
}
