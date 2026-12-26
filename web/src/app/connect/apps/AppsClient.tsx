"use client";

/**
 * Connected apps: every AI assistant connection and personal access token that
 * can reach this owner's Merrymen, what each may do, what it did recently, and
 * a Disconnect button that takes effect on the assistant's next request.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { fullDateTime } from "@/lib/format";
import { installLinks } from "@/mcp/install-links";
import { Outside } from "@/world/places/outside/Outside";
import { SignIn } from "@/world/places/outside/SignIn";
import { Asked, Beside } from "@/world/places/outside/parts";
import { Bow } from "@/world/kit/bow";
import { Mist, Paper, Tag, Trouble } from "@/world/kit/paper";
import { Pegs } from "@/world/kit/pegs";
import { Aside, Plate } from "@/world/kit/plate";
import { Quill } from "@/world/kit/quill";
import { Tick } from "@/world/kit/tick";
import { YesCard } from "@/world/kit/yes-card";

interface ScopeTag { id: string; title: string; level: string }
interface Connection {
  id: string;
  kind: "oauth" | "personal";
  clientName: string | null;
  clientHost: string | null;
  clientId: string;
  scopes: ScopeTag[];
  agentSlugs: string[];
  createdAt: number;
  lastUsedAt: number | null;
  /** "directory": connected through the limited Claude directory listing (/mcp/directory). */
  profile?: "full" | "directory";
  recent: Array<{ action: string; outcome: string; at: number }>;
}
interface AvailableScope { id: string; title: string; detail: string; level: string; needsAgent: boolean }
interface Listing { endpoint: string; connections: Connection[]; agents: Array<{ slug: string; account: string | null }>; available_scopes: AvailableScope[] }

const when = (sec: number | null) => sec ? fullDateTime(sec * 1000) : "never";

/** What the owner reads when their session ended mid-action: never a bare status word. */
export const SESSION_ENDED = "Your session ended; sign in to finish.";

const isSignedOut = (e: unknown) => (e as { signedOut?: boolean } | null)?.signedOut === true;

export async function call<T>(method: "GET" | "POST", body?: Record<string, unknown>): Promise<T> {
  const response = await fetch("/api/mcp/connections", {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    credentials: "same-origin",
    signal: AbortSignal.timeout(20_000),
  });
  const data = await response.json().catch(() => ({}));
  if (response.status === 401) throw Object.assign(new Error(SESSION_ENDED), { signedOut: true });
  if (!response.ok) throw new Error(typeof data.error_description === "string" ? data.error_description : `Request failed (${response.status}).`);
  return data as T;
}

/** An action the owner pressed after their session had ended, to finish once they sign in again. */
export type PendingAction = { kind: "revoke"; id: string; name: string } | { kind: "create" };

/**
 * After signing in again, what to finish. A disconnect only for an app the
 * account now signed in still lists (another account's sign-in, or an app
 * already gone, finishes nothing). A new token only for the same account the
 * form was filled in for (judged by its agents): a token is shown once and
 * belongs to whoever is signed in.
 */
export function resumePlan(p: PendingAction | null, before: Pick<Listing, "agents"> | null, fresh: Pick<Listing, "connections" | "agents"> | null): { run: PendingAction } | { note: string } | null {
  if (!p || !fresh) return null;
  if (p.kind === "revoke") {
    return fresh.connections.some((c) => c.id === p.id)
      ? { run: p }
      : { note: `${p.name} is not connected to the account you signed in with, so nothing was disconnected.` };
  }
  const slugs = (l: Pick<Listing, "agents"> | null) => (l?.agents ?? []).map((a) => a.slug).sort().join(",");
  return before && slugs(before) === slugs(fresh)
    ? { run: p }
    : { note: "You signed in with a different account, so no token was created. Check the form and press Create token again." };
}

export function AppsClient() {
  const [listing, setListing] = useState<Listing | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [label, setLabel] = useState("Codex on my laptop");
  const [days, setDays] = useState(30);
  const [tokenScopes, setTokenScopes] = useState<Set<string>>(new Set(["market:read", "agents:read", "portfolio:read", "decisions:read"]));
  const [issued, setIssued] = useState<{ token: string; expires_at: number } | null>(null);
  /** Pressed after the session had ended; finished after sign-in (resumePlan). A ref for the sign-in callback, state for the page. */
  const pendingRef = useRef<{ action: PendingAction; before: Listing | null } | null>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);

  const load = useCallback(async (): Promise<Listing | null> => {
    setLoading(true);
    setError("");
    try {
      const next = await call<Listing>("GET");
      setListing(next);
      setSignedOut(false);
      return next;
    } catch (e) {
      if (isSignedOut(e)) setSignedOut(true);
      else setError(e instanceof Error ? e.message : "Could not load your connections.");
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  /** The session ended as the owner acted: nothing happened. Hide the controls and ask them to sign in to finish. */
  function pause(action: PendingAction) {
    pendingRef.current = { action, before: listing };
    setPending(action);
    setSignedOut(true);
    setError("");
  }

  async function revoke(id: string, name: string) {
    setBusy(id);
    setError("");
    try {
      await call("POST", { action: "revoke", id });
      setConfirm(null);
      await load();
    } catch (e) {
      if (isSignedOut(e)) pause({ kind: "revoke", id, name });
      else setError(e instanceof Error ? e.message : "Could not disconnect.");
    } finally {
      setBusy(null);
    }
  }

  async function createToken(from: Listing | null = listing) {
    setBusy("create");
    setError("");
    try {
      const agents = from?.agents.map((a) => a.slug) ?? [];
      const out = await call<{ token: string; expires_at: number }>("POST", { action: "create_token", label, days, scopes: [...tokenScopes], agents });
      setIssued(out);
      setCreating(false);
      await load();
    } catch (e) {
      if (isSignedOut(e)) pause({ kind: "create" });
      else setError(e instanceof Error ? e.message : "Could not create the token.");
    } finally {
      setBusy(null);
    }
  }

  async function afterSignIn() {
    const p = pendingRef.current;
    pendingRef.current = null;
    setPending(null);
    const fresh = await load();
    const plan = resumePlan(p?.action ?? null, p?.before ?? null, fresh);
    if (!plan) return;
    if ("note" in plan) { setError(plan.note); return; }
    if (plan.run.kind === "revoke") await revoke(plan.run.id, plan.run.name);
    else await createToken(fresh);
  }

  const none = listing?.connections.length === 0;
  return (
    <Outside
      first="Who can reach your agent"
      title="Connected apps."
      who={error ? "johnPalms" : issued ? "johnThumb" : none ? "call" : "fold"}
      long
      foot={<p>Merrymen never shares your keys or moves funds for a connected app.</p>}
    >
      <p>AI assistants you connected (Claude, Codex and others) and personal access tokens. Disconnecting takes effect on the app’s next request. Your agent keeps running either way.</p>
      {listing && <p className="o-quiet">Server address: <code>{listing.endpoint}</code> · <a href="/connect/mcp">How to connect</a></p>}
      <section className="o-part" aria-busy={loading}>
        {loading && <Mist>Loading…</Mist>}
        {!loading && signedOut && <>
          <h2>{pending ? `Your session ended; sign in to finish ${pending.kind === "revoke" ? `disconnecting ${pending.name}` : "creating the token"}.` : "Sign in to see your connected apps."}</h2>
          {pending && <p>Nothing was {pending.kind === "revoke" ? "disconnected" : "created"} yet. Once you are signed in, it is finished as you pressed it.</p>}
          <SignIn onDone={() => void afterSignIn()} />
        </>}
        {/* The controls are hidden while signed out: nothing pressed there could be sent. */}
        {!loading && listing && !signedOut && <>
          {/* Nothing connected: offer the same one-click install as the connect hub, not a bare address. */}
          {none && <>
            <p>Nothing is connected. Add Merrymen to Claude in one click, or pick another assistant.</p>
            <div className="o-acts"><Plate href={installLinks(listing.endpoint).claude}>Add Merrymen to Claude<span className="mw-sr"> (opens in a new tab)</span></Plate><Aside href="/connect/mcp">Other assistants</Aside></div>
          </>}
          {!none && <ul className="o-strung">{listing.connections.map((c) => (
            <li key={c.id}>
              <Beside as="h2" art={c.kind === "personal" ? "key" : "cups"} name={c.kind === "personal" ? c.clientName ?? "Personal token" : c.clientName ?? c.clientHost ?? "AI assistant"}>
                <p>{c.kind === "personal" ? "Personal access token" : `via ${c.clientHost ?? c.clientId}`} · connected {when(c.createdAt)} · last used {when(c.lastUsedAt)}</p>
                {/* The same app can be connected twice, once per address: say which this one is. */}
                {c.profile === "directory" && <p>Via the Claude directory listing, which can never suggest trades, setting changes or posts</p>}
                <p>Agents: {c.agentSlugs.length ? c.agentSlugs.join(", ") : "none (research only)"}</p>
                <ul className="o-tags">{c.scopes.filter((s) => s.id !== "offline_access").map((s) => <li key={s.id}><Tag tone={s.level === "sensitive" ? "warn" : "plain"}>{s.title}</Tag></li>)}</ul>
                {c.recent.length > 0 && <details><summary>Recent activity</summary><ul className="o-lately">{c.recent.map((r, i) => <li key={i}>{when(r.at)} · {r.action.replace(/^tool:/, "")} · {r.outcome}</li>)}</ul></details>}
                {confirm !== c.id && <Aside onPress={() => setConfirm(c.id)}>Disconnect</Aside>}
              </Beside>
              {confirm === c.id && <Asked><YesCard
                title={`Disconnect ${c.clientName ?? "this app"}?`}
                lines={["It will stop working immediately, and anything it prepared that you have not approved yet is cancelled."]}
                yes={busy === c.id ? "Disconnecting…" : "Disconnect"} no="Keep" busy={busy === c.id}
                onYes={() => void revoke(c.id, c.clientName ?? c.clientHost ?? "this app")} onNo={() => setConfirm(null)}
              /></Asked>}
            </li>
          ))}</ul>}

          {issued && <Paper live="polite"><Beside art="key"><p>Copy this token now; it won’t be shown again. It expires {when(issued.expires_at)}.</p></Beside><code className="o-token" translate="no">{issued.token}</code></Paper>}

          {creating
            ? <Paper>
              <h2 className="mw-paper-title">New personal access token</h2>
              <p>For assistants that can’t sign in through a browser. It can only do what you tick, only for your own agent, and expires on its own.</p>
              <div className="o-form"><Quill label="Name" value={label} max={60} onChange={setLabel} /></div>
              <Pegs shown label="Expires after" options={[7, 30, 90].map((d) => ({ id: String(d), label: `${d} days` }))} value={String(days)} onPick={(d) => setDays(Number(d))} />
              <ul className="o-ticks">{listing.available_scopes.map((s) => (
                <li key={s.id}><Tick checked={tokenScopes.has(s.id)} onChange={() => { const n = new Set(tokenScopes); if (n.has(s.id)) n.delete(s.id); else n.add(s.id); setTokenScopes(n); }}><strong>{s.title}</strong><span className="o-own">{s.detail}</span></Tick></li>
              ))}</ul>
              <div className="mw-yes-two">
                <Bow small tone="paper" busy={busy === "create"} disabled={!tokenScopes.size} onDraw={() => void createToken()}>{busy === "create" ? "Creating…" : "Create token"}</Bow>
                <Plate small onPress={() => setCreating(false)}>Cancel</Plate>
              </div>
            </Paper>
            : <div className="o-acts"><Aside onPress={() => { setCreating(true); setIssued(null); }}>Create a personal access token</Aside></div>}
        </>}
        {error && <Trouble onRetry={() => void load()}>{error}</Trouble>}
      </section>
    </Outside>
  );
}
