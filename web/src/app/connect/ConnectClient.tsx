"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { requestJson, type AccountState } from "@/terminal/HostedControls";
import { fetchAccountForSession, readAccountForSession } from "@/terminal/account-session";
import { loadGrant, type Grant } from "@/lib/session";
import { Fund } from "@/world/places/outside/Fund";
import { Outside } from "@/world/places/outside/Outside";
import { Setup, type Sky } from "@/world/places/outside/Setup";
import { SignIn } from "@/world/places/outside/SignIn";
import { Asked, Beside, Thing } from "@/world/places/outside/parts";
import type { Who } from "@/world/places/outside/pictures";
import type { ArtName } from "@/world/kit/art";
import { Bow } from "@/world/kit/bow";
import { Mist, Note, Trouble } from "@/world/kit/paper";
import { Aside, Plate } from "@/world/kit/plate";
import { Stones } from "@/world/kit/stones";
import { YesCard } from "@/world/kit/yes-card";

const TOKEN_STORAGE = "merrymen.partner-connect";

interface Connection {
  id: string;
  partner_name: string;
  name: string;
  scopes: string[];
  status: "pending" | "linked" | "revoked";
  signed_in: boolean;
  has_agent: boolean;
}

const ACCESS: Record<string, { art: ArtName; title: string; detail: string }> = {
  "read:agents": { art: "glass", title: "Read your agent’s status", detail: "See its current setup and whether it is ready to work." },
  "chat:agents": { art: "cups", title: "Talk with your agent", detail: "Send messages and receive answers that may include your private portfolio and trade information." },
};

async function connectRequest<T>(body: Record<string, string>): Promise<T> {
  const response = await fetch("/api/partner-connect", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
    credentials: "same-origin",
    referrerPolicy: "no-referrer",
    signal: AbortSignal.timeout(20_000),
  });
  const data = await response.json();
  if (!response.ok) {
    const message = typeof data.error === "string" ? data.error : data.error?.message;
    throw new Error(message || `Could not complete this request (${response.status}). Try again.`);
  }
  return data as T;
}

async function readAccount(): Promise<AccountState> {
  const result = await readAccountForSession(
    null,
    () => requestJson<AccountState["session"]>("/api/auth/session"),
    () => requestJson<AccountState["status"]>("/api/grants"),
  );
  if (result.kind === "ready") return result.account;
  if (result.kind === "changed") throw new Error("Your sign-in changed while loading. Try again.");
  throw result.error;
}

// A grant can already be on the server while its owner is still at the backup
// step. Reloading this page must not turn that into permission to skip backup.
function needsBackup(account: AccountState): boolean {
  const local = loadGrant("spot");
  if (!local || local.smartAccount.toLowerCase() !== account.status.grant?.smartAccount.toLowerCase()) return false;
  return localStorage.getItem(`merrymen.backup.${local.smartAccount.toLowerCase()}`) !== "1";
}

export function ConnectClient() {
  const [token, setToken] = useState<string | null>(null);
  const [connection, setConnection] = useState<Connection | null>(null);
  const [account, setAccount] = useState<AccountState | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showSetup, setShowSetup] = useState(false);
  const [showFunding, setShowFunding] = useState(false);
  const [removeConfirm, setRemoveConfirm] = useState(false);
  const [sky, setSky] = useState<Sky>(null);
  const requestVersion = useRef(0);
  const accountReadVersion = useRef(0);

  useEffect(() => {
    // Fragments are not sent to the server. Keep the credential in this tab
    // through sign-in, and immediately remove it from the address/history bar.
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    const supplied = fragment.get("token");
    if (window.location.hash) window.history.replaceState(null, "", window.location.pathname);
    let value = supplied;
    try {
      if (supplied !== null) sessionStorage.setItem(TOKEN_STORAGE, supplied);
      else value = sessionStorage.getItem(TOKEN_STORAGE);
    } catch {
      // The current page can still finish when tab storage is unavailable.
    }
    if (!value || value.length > 4096) {
      setToken("");
      setLoading(false);
      setError("Open the connection link from the app you want to use with Merrymen.");
      return;
    }
    setToken(value);
  }, []);

  const refresh = useCallback(async (finishSetup = false) => {
    if (!token) return;
    const version = ++requestVersion.current;
    setLoading(true);
    setError("");
    try {
      const next = await connectRequest<Connection>({ action: "inspect", token });
      const nextAccount = next.signed_in ? await readAccount() : null;
      if (version !== requestVersion.current) return;
      setConnection(next);
      setAccount(nextAccount);
      if (next.status === "pending" && nextAccount) {
        const backupPending = needsBackup(nextAccount);
        if (backupPending) setShowSetup(true);
        else if (finishSetup && next.has_agent) setShowSetup(false);
      }
    } catch (cause) {
      if (version === requestVersion.current) {
        setConnection(null);
        setAccount(null);
        setError(cause instanceof Error ? cause.message : "Could not load this connection. Try again.");
      }
    } finally {
      if (version === requestVersion.current) setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (token) void refresh();
    return () => { requestVersion.current += 1; };
  }, [token, refresh]);

  const refreshAccount = useCallback(() => {
    const version = ++accountReadVersion.current;
    void readAccount().then((next) => {
      if (version === accountReadVersion.current) setAccount(next);
    }).catch(() => {
      if (version === accountReadVersion.current) {
        setAccount(null);
        setError("Could not refresh your agent. Try again before connecting the app.");
      }
    });
  }, []);

  const onSignedIn = () => {
    // A prior signed-out/no-agent read is no longer this session's answer. An
    // older account request must not put it back while inspect runs again.
    accountReadVersion.current += 1;
    setAccount(null);
    void refresh();
  };

  async function allowAccess() {
    if (!token || !connection || busy || loading) return;
    setBusy(true);
    setError("");
    try {
      if (!account?.session.hosted || !account.session.address) throw new Error("Confirm your sign-in again before connecting this app.");
      const confirmed = await fetchAccountForSession(account.session);
      if (confirmed.kind !== "ready" || !confirmed.account.status.exists || !confirmed.account.session.address) {
        setAccount(null);
        throw new Error("Your account changed. Reload it before connecting this app.");
      }
      await connectRequest<{ connected: true; id: string }>({ action: "connect", token, expectedTenant: confirmed.account.session.address });
      setConnection({ ...connection, status: "linked" });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not connect this app. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    if (!connection || busy) return;
    setBusy(true);
    setError("");
    try {
      await connectRequest({ action: "disconnect", id: connection.id });
      setConnection({ ...connection, status: "revoked" });
      setRemoveConfirm(false);
      try { sessionStorage.removeItem(TOKEN_STORAGE); } catch { /* Optional tab storage. */ }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not disconnect this app. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function openFunding(grant: Grant) {
    setAccount(current => current ? { ...current, status: { ...current.status, exists: true, grant } } : current);
    setShowFunding(true);
  }

  function finishSetup() {
    setShowFunding(false);
    void refresh(true);
  }

  const appName = connection?.partner_name || "This app";
  const pending = connection?.status === "pending";
  const needsRenewal = pending && connection.signed_in && !connection.has_agent && account?.status.exists;
  const setup = pending && connection.signed_in && showSetup && !needsRenewal;
  const step = connection?.status === "linked" ? 3 : !connection?.signed_in ? 0 : !connection.has_agent || showSetup ? 1 : 2;

  const linked = connection?.status === "linked", revoked = connection?.status === "revoked";
  // While an agent is being made, what is asked right now stands in the sky, and this page steps back behind it.
  const above: Sky = !setup ? null : showFunding && account ? { title: "Add money", who: "holdout" } : sky;
  const who: Who = above?.who ?? (linked ? "thumb" : revoked ? "wave" : !connection && !loading ? "palms" : "holdout");
  const stones = ["Sign in", "Your agent", "Allow access"];

  return (
    <Outside
      about="App connection"
      first={above ? undefined : "Your agent, in your apps"}
      title={above?.title ?? (linked ? "You’re connected." : revoked ? "Access is disconnected." : "Bring your agent along.")}
      who={who}
      long={setup}
      foot={<p>Built on Merrymen. Controlled by you.</p>}
    >
      {connection && !setup && <Beside art="letter" name={appName}>{connection.name || "Merrymen connection"}</Beside>}
      {!setup && <p>{linked
        ? `${appName} can now use the access you approved. Return to that app to continue.`
        : revoked
          ? `${appName} no longer has access through this connection. Your Merrymen agent remains yours.`
          : connection
            ? `${appName} wants to connect with your Merrymen agent. Review the access, then decide.`
            : "Connect an app to your agent with access you choose."}</p>}
      {connection && !revoked && !setup && (
        <Stones
          label="Connection progress"
          at={stones[step] ?? null}
          items={stones.map((label, index) => ({ id: label, label, state: step > index ? "done" as const : "missing" as const }))}
        />
      )}

      <section className="o-part" aria-label="Connect your agent" aria-busy={loading || busy}>
        {!connection && loading && <Mist>Checking the connection…</Mist>}
        {!connection && !loading && <><h2>Start from your app.</h2><p>Ask the app for a new Merrymen connection link, then open it in this browser.</p></>}

        {pending && !connection.signed_in && <>
          <h2>Make it your agent.</h2>
          <p>Sign in to choose your existing Merrymen agent or set up a new one. You’ll approve {appName}’s access afterward.</p>
          <SignIn onDone={onSignedIn} />
        </>}

        {needsRenewal && <>
          <h2>Renew your agent’s permission.</h2>
          <p>Your agent already exists, but it needs a current signed permission before it can connect. Review its wallet permissions, then return to this page.</p>
          <div className="o-acts">
            <Plate href="/grant">Review wallet permissions</Plate>
            <Aside busy={loading} onPress={() => void refresh(true)}>I’ve updated my permission</Aside>
          </div>
        </>}

        {pending && connection.signed_in && !connection.has_agent && !showSetup && !needsRenewal && <>
          <h2>Give your agent a home.</h2>
          <p>Choose its name, strategy, and trading limits. You’ll keep control of its wallet and complete the recovery step before connecting {appName}.</p>
          <div className="o-acts"><Plate busy={loading} onPress={() => setShowSetup(true)}>Set up your agent</Plate></div>
        </>}

        {setup && (showFunding && account
          ? <><Fund account={account} /><div className="o-acts"><Plate busy={loading} onPress={finishSetup}>Continue to app access</Plate></div></>
          : <><p className="o-quiet">Setting up your agent for {appName}. You’ll review app access next.</p><Setup account={account} onRefresh={refreshAccount} onSignedIn={onSignedIn} onBack={() => setShowSetup(false)} onDone={finishSetup} onFund={openFunding} onSky={setSky} /></>)}

        {pending && connection.signed_in && connection.has_agent && !showSetup && <>
          <h2>Connect to {appName}?</h2>
          <p>This gives the app the following access to your agent:</p>
          <dl className="o-things">{connection.scopes.map(scope => <Thing key={scope} art={ACCESS[scope]?.art ?? "question"} name={ACCESS[scope]?.title || scope}>{ACCESS[scope]?.detail || "This permission is requested by the app."}</Thing>)}</dl>
          <Beside art="key"><p>Your owner key stays with you. Connecting this app does not change your trading settings or limits. You can disconnect its access here.</p></Beside>
          <div className="o-acts">
            <Bow busy={busy || loading} onDraw={() => allowAccess()}>{busy ? "Connecting…" : `Allow ${appName}`}</Bow>
            <Aside href="/">Cancel</Aside>
          </div>
        </>}

        {linked && <>
          <h2>Back to {appName}.</h2>
          <p>The connection is ready. Switch back to your original app {connection.scopes.includes("chat:agents") ? "to talk with your agent or check its status." : "to check your agent’s status."}</p>
          <p className="o-quiet">Connection access is separate from trading. Your agent’s actual readiness and trading mode are shown in Merrymen.</p>
          {removeConfirm
            ? <Asked><YesCard
                title={`Remove ${appName}’s access?`}
                lines={["Your agent will remain in Merrymen."]}
                yes={busy ? "Disconnecting…" : "Disconnect app"}
                no="Keep connected"
                busy={busy}
                onYes={() => disconnect()}
                onNo={() => setRemoveConfirm(false)}
              /></Asked>
            : <div className="o-acts">
                <Plate href="/agent">View your agent</Plate>
                <Aside onPress={() => setRemoveConfirm(true)}>Disconnect app</Aside>
              </div>}
        </>}

        {revoked && <>
          <h2>You’re in control.</h2>
          <p>To connect again, request a fresh link from {appName}.</p>
          <div className="o-acts"><Plate href="/agent">Go to your agent</Plate></div>
        </>}

        {error && (token
          ? <Trouble busy={loading || busy} onRetry={() => void refresh()}>{error}</Trouble>
          : <Note tone="warn">{error}</Note>)}
      </section>
    </Outside>
  );
}
