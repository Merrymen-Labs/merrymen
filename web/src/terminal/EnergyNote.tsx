"use client";

import { count, usd } from "@/lib/format";
import { useEnergyNote } from "@/world/logic/useEnergyNote";
import type { EnergyRemedies, EnergyView } from "./energy-view";

/** The agent's energy, on the desk. What it may and may never say stands in world/logic/useEnergyNote.ts, with the logic. */
export function EnergyNote({
  view,
  remedies,
  account,
  estimateUsdg,
  liveHeld,
  onDeposit,
  onAsk,
  onResign,
}: {
  view: EnergyView;
  remedies: EnergyRemedies;
  /** The agent's account, in full — grant.smartAccount. */
  account: string | null;
  /** The worker's estimate of the USDG that would buy today's shortfall; null = unknown. */
  estimateUsdg: number | null;
  /** Merrymen has not opened real trading for this agent: the Live switch would not open the purchase. */
  liveHeld: boolean;
  onDeposit: () => void;
  /** Fill the composer with a request. Must never send or propose anything itself. */
  onAsk: () => void;
  onResign: () => void;
}) {
  const { full, used, bars, copy, copyAddress, route } = useEnergyNote({ view, remedies, account });
  if (view.kind === "none") return null;

  if (!view.spent) {
    if (view.kind === "unread") {
      return (
        <section className="desk-energy" role="status">
          <p>
            I couldn&apos;t read the $MERRYMEN balances yet, so I&apos;m on the reduced allowance
            until I can. That&apos;s our read failing, not your wallet.
          </p>
        </section>
      );
    }
    return (
      <section className="desk-energy" role="status">
        <p>
          Low energy: without {full} $MERRYMEN between your wallet and my account I run on about a
          tenth of a standard day{used.length > 0 ? ` — ${used.join(" and ")} used today` : ""}. It
          resets at 00:00 UTC.
        </p>
        {/* NO BAR AGAINST AN ALLOWANCE NOBODY READ — the You screen's rule. */}
        {bars.map((b) => (
          <progress key={b.label} aria-label={b.label} value={b.bar!.used} max={b.bar!.allowed} />
        ))}
        <button type="button" onClick={onDeposit}>
          How to top up →
        </button>
      </section>
    );
  }

  return (
    <section className="desk-energy spent" role="status">
      <strong>Energy spent for today — I pick up again at 00:00 UTC.</strong>
      <p>
        Without {full} $MERRYMEN between your wallet and my account I get about a tenth of a standard
        day&apos;s AI reviews and new trades. Stop-losses, take-profits and your own orders still run; my own
        AI reviews — including of my open positions — are paced along with the rest.
      </p>
      {view.kind === "unread" ? (
        <p>I couldn&apos;t read the $MERRYMEN balances — that&apos;s our read failing, not your wallet.</p>
      ) : view.total !== null ? (
        <p>
          {view.noWallet ? "My account holds" : "You and I hold"} {count(view.total)} $MERRYMEN — {count(view.short)} short.
        </p>
      ) : null}
      {route === "send" ? (
        <>
          <p>Send $MERRYMEN on Robinhood Chain to my account:</p>
          <code className="funding-address">{account}</code>
          <button type="button" onClick={() => void copyAddress()}>
            {copy === "copied" ? "Address copied" : "Copy address"}
          </button>
          {copy === "error" && <p role="alert">Could not copy. Select the address above to copy it.</p>}
          {remedies.usdg === "ready" && (
            <>
              <p>
                Or send USDG to that address and ask me to get my $MERRYMEN — you&apos;ll confirm the
                amount first
                {estimateUsdg !== null ? ` (about ${usd(estimateUsdg)} of USDG at the pool's current rate)` : ""}.
              </p>
              <button type="button" onClick={onAsk}>
                Ask me to get it
              </button>
            </>
          )}
          {remedies.usdg === "paper" && (
            <p>
              I&apos;m in Paper mode, so I won&apos;t spend real USDG on it — send $MERRYMEN
              {liveHeld ? " instead" : ", or turn on Live trading first"}.
            </p>
          )}
          {remedies.usdg === "resign" && (
            <>
              <p>My key can&apos;t buy it yet — renew my permission first; revocation requires network fees.</p>
              <button type="button" onClick={onResign}>
                Re-sign my permission →
              </button>
            </>
          )}
        </>
      ) : route === "not-mainnet" ? (
        <p>
          My account is on another network, so $MERRYMEN sent to it would not count — keep {full} on
          Robinhood Chain in your own wallet instead.
        </p>
      ) : (
        <p>Keep $MERRYMEN on Robinhood Chain in your own wallet — it counts.</p>
      )}
      <p>Or change nothing — I carry on at this pace.</p>
    </section>
  );
}
