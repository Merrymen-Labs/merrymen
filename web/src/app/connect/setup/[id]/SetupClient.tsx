"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fetchAccountForSession } from "@/terminal/account-session";
import type { AccountState } from "@/terminal/HostedControls";
import { Outside } from "@/world/places/outside/Outside";
import { Setup, type Sky } from "@/world/places/outside/Setup";

/** One owner screen for the proposed setup, limits, approval and signing. */
export function SetupClient({ id }: { id: string }) {
  const [account, setAccount] = useState<AccountState | null>(null);
  const [failed, setFailed] = useState(false);
  const [reading, setReading] = useState(false);
  const [sky, setSky] = useState<Sky>(null);
  const readVersion = useRef(0);
  const owner = account?.session.address?.toLowerCase() ?? null;

  const refresh = useCallback(async () => {
    const version = ++readVersion.current;
    setReading(true);
    const result = await fetchAccountForSession(null);
    if (version !== readVersion.current) return;
    if (result.kind === "ready") {
      setAccount(result.account);
      setFailed(false);
    } else {
      // Do not keep an old tenant's setup visible after an unverified read.
      setAccount(null);
      setFailed(true);
    }
    setReading(false);
  }, []);

  useEffect(() => { void refresh(); return () => { readVersion.current++; }; }, [refresh]);
  const signedIn = () => {
    setAccount(null);
    void refresh();
  };

  return <Outside
    about="Secure agent setup"
    title={sky?.title ?? "Review your Merryman"}
    who={sky?.who ?? (failed ? "palms" : "holdout")}
    long
    foot={<p>Only your wallet can authorize trading. Manage assistant access at <a href="/connect/apps">Connected apps</a>.</p>}
  >
    <section aria-label="Finish your assistant setup" aria-busy={reading}>
      <Setup
        key={`${id}:${account?.session.hosted}:${owner ?? "signed-out"}`}
        assistantProposalId={id}
        account={account}
        accountFailed={failed}
        retrying={reading}
        onRefresh={() => void refresh()}
        onSignedIn={signedIn}
        onBack={() => window.location.assign("/connect/apps")}
        onDone={() => window.location.assign("/agent")}
        onFund={() => window.location.assign("/deposit")}
        onSky={setSky}
      />
    </section>
    <p className="o-quiet">Review once here, then manage your Merryman from the same chat. Nothing is signed until you choose to create it.</p>
  </Outside>;
}
