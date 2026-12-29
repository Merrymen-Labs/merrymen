"use client";

/**
 * The owner's approval screen for something an AI assistant prepared: a trade,
 * a settings change, an agent setup or a group-chat post. It shows exactly what
 * will happen (the stored binding the server will check), who asked for it,
 * and — for a trade — a fresh quote and whether it is real money or practice.
 * Approve or Decline posts the binding's hash back, so the server acts only on
 * what this page displayed.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { fullDateTime } from "@/lib/format";
import { Outside, held } from "@/world/places/outside/Outside";
import { SignIn } from "@/world/places/outside/SignIn";
import { Beside, Thing } from "@/world/places/outside/parts";
import type { Who } from "@/world/places/outside/pictures";
import { Bow } from "@/world/kit/bow";
import { Mist, Note, Paper, Tag, Trouble } from "@/world/kit/paper";
import { Plate } from "@/world/kit/plate";
import { Row, Rows } from "@/world/kit/rows";
import { TERMINAL, approvable, bookBox, headline, resumeDecision, short, text, usdg, walletSetupUrl, type SettingsCheck, type View } from "./approve-view";
export { approvable, bookBox, headline, outcomeBook, resumeDecision } from "./approve-view";

const CreateSetup = dynamic(() => import("../../setup/[id]/SetupClient").then(m => m.SetupClient), {
  loading: () => <Outside about="Approval" first="Prepared by your assistant" title="You decide." who="think" long><Mist>Loading your setup and limits…</Mist></Outside>,
});

/** What the owner reads when their session ended mid-decision: never a bare status word. */
export const SESSION_ENDED = "Your session ended; sign in to finish.";

const isSignedOut = (e: unknown) => (e as { signedOut?: boolean } | null)?.signedOut === true;

export async function call<T>(id: string, body?: Record<string, unknown>): Promise<T> {
  const res = await fetch(`/api/mcp/approvals/${encodeURIComponent(id)}`, {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    credentials: "same-origin",
    signal: AbortSignal.timeout(30_000),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) throw Object.assign(new Error(SESSION_ENDED), { signedOut: true });
  if (!res.ok) throw new Error(typeof data.error_description === "string" ? data.error_description : res.status === 404 ? "There is no such request for this account. Check you are signed in as the agent's owner." : `Request failed (${res.status}).`);
  return data as T;
}


/**
 * Settings changes and drafts, as the owner decides them: each setting as it
 * is NOW (read live, not when the assistant asked) and as it would become.
 * A setting that moved since the proposal is flagged, and the server refuses
 * the approval until a fresh proposal.
 */
function SettingsRows({ c }: { c: SettingsCheck }) {
  return <>
    {c.changed_since.length > 0 && <Note tone="warn"><b>Your settings changed since this was proposed.</b> Approving is refused; ask your assistant for a fresh proposal.</Note>}
    <Rows>{c.rows.map((d) => <Row
      key={d.key}
      title={<>{d.label}: {d.current === d.proposed ? <>{d.current} (no change)</> : <>{d.current} → {d.proposed}</>}</>}
      under={<>{d.changed ? `It was ${d.when_proposed} when this was proposed. ` : ""}{d.help}</>}
    />)}</Rows>
  </>;
}

/** "Real money." is the first thing read, so it is also the heaviest. */
function MoneyFirst({ children }: { children: string }) {
  const first = "Real money.";
  return children.startsWith(first) ? <><b>{first}</b>{children.slice(first.length)}</> : <>{children}</>;
}

/** What approving a trade checks and what it leaves to the agent: under the two answers, always in sight. */
function TradeSmallPrint({ side }: { side: unknown }) {
  return <p className="o-quiet o-small">
    What approving checks, and what it does not: {side === "buy" ? "approving re-quotes this buy and refuses if the price has moved past the “at least” figure, or if your agent’s practice/live mode (as it last reported it) has changed. " : "approving refuses if your agent’s practice/live mode (as it last reported it) has changed. "}
    After that, your agent takes a fresh price when it executes, with its own slippage limit at that moment, so the fill can differ from the figures above; and it trades in whatever mode it is in when it picks the order up. It also re-checks its limits and permission, and may still refuse. You can cancel from your assistant until the agent picks the order up.
  </p>;
}

/** What the agent sent back, whole and as it sent it: every name with its value, only without the brackets. */
function Outcome({ result }: { result: Record<string, unknown> }) {
  const plainly = (value: unknown) => Array.isArray(value) && value.every((x) => typeof x !== "object") ? value.join(", ") : text(value);
  return <dl className="o-pairs">{Object.entries(result).map(([key, value]) => <div key={key}><dt>{key.replaceAll("_", " ")}</dt><dd>{plainly(value)}</dd></div>)}</dl>;
}

function Details({ v }: { v: View }) {
  const b = v.binding;
  const s = v.summary;
  if (v.kind === "trade") {
    const box = bookBox(v);
    const limits = (b.limits as Record<string, unknown>) ?? {};
    const ceiling = limits.chat_ceiling_usdg;
    return <>
      <Note tone={box.warn ? "warn" : "plain"}><MoneyFirst>{box.text}</MoneyFirst></Note>
      <dl className="o-things">
        <Thing art="coin" name={text(s.action)}>Token {short(b.token)} ({text(b.symbol)}) · chain {text(b.chain_id)}</Thing>
        <Thing art="target" name="Quoted: expect / at least">{text(s.expected_out)} / {text(s.min_out)} {b.side === "buy" ? String(b.symbol) : "USDG"} · your agent’s slippage limit when proposed {Number(b.slippage_bps) / 100}%</Thing>
        {v.fresh_quote && <Thing art="glass" name="Price right now">{v.fresh_quote.quoted ? `expect ${text(v.fresh_quote.expected_out?.human)} · impact ${v.fresh_quote.price_impact_bps ?? "unknown"} bps${v.fresh_quote.impact_verdict.ok ? "" : ` · ${v.fresh_quote.impact_verdict.detail}`}` : `no quote: ${v.fresh_quote.why_not}`}</Thing>}
        <Thing art="belt" name="Your limits">per trade {usdg(limits.per_trade_usdg)} · owner-order ceiling {ceiling === 0 ? "none" : usdg(ceiling)} · per day {usdg(limits.daily_usdg)}</Thing>
      </dl>
    </>;
  }
  if (v.kind === "settings") {
    if (v.settings_check) return <><SettingsRows c={v.settings_check} /><p className="o-quiet">These apply to your running agent as soon as you approve.</p></>;
    const diff = (s.diff as Array<{ label: string; current: string; proposed: string; help: string }>) ?? [];
    return <Rows>{diff.map((d) => <Row key={d.label} title={<>{d.label}: {d.current} → {d.proposed}</>} under={d.help} />)}</Rows>;
  }
  if (v.kind === "agent_draft") {
    if(b.purpose === "create") {
      const settings=(b.settings as Record<string,unknown>)??{};
      const rows=v.settings_check?.rows;
      const leftOut=v.settings_check?.left_out??(Array.isArray(b.left_out)?b.left_out:[]);
      return <><Rows>{rows?rows.map(d=><Row key={d.key} title={<>{d.label}: {d.proposed}</>} under={d.help}/>):Object.entries(settings).map(([k,val])=><Row key={k} title={k} under={text(val)}/>)}</Rows>{leftOut.length>0&&<p className="o-quiet">Left out of this setup: {leftOut.map(text).join(", ")}. Safety floors such as the price-impact cap are only changed in Settings.</p>}<p>Review this setup, then continue to create your wallet and sign its trading limits. Your Merryman runs on Merrymen and you manage it from your assistant. Approving this page alone does not create a wallet, change settings or start trading.</p></>;
    }
    const c = v.settings_check;
    if (!c) {
      const settings = (b.settings as Record<string, unknown>) ?? {};
      return <>
        <Rows>{Object.entries(settings).map(([k, val]) => <Row key={k} title={k} under={text(val)} />)}</Rows>
        {v.status === "awaiting_approval" && <p className="o-quiet">Your current settings could not be read just now. If you already run an agent, approving applies these to it immediately.</p>}
      </>;
    }
    return <>
      {c.applies_to_running_agent && <Note tone="warn"><b>This changes your running agent.</b> Approving saves these settings and they apply to your agent immediately, including its trading limits below.</Note>}
      <SettingsRows c={c} />
      {c.left_out.length > 0 && <p className="o-quiet">Left out of this draft: {c.left_out.join(", ")}. Safety floors such as the price-impact cap are only changed in Settings.</p>}
      {!c.applies_to_running_agent && <p className="o-quiet">This saves settings only. Your agent cannot trade until you choose its limits and sign its trading permission yourself.</p>}
    </>;
  }
  return <blockquote className="o-post">“{text(b.text)}”</blockquote>;
}

/** What came of it, as one can see it from far: it went well, it was turned down or came to nothing, it went wrong, or it is still on its way. */
const HOW: Record<string, Who> = { confirmed: "wrenThumb", paper_filled: "wrenThumb", applied: "wrenThumb", rejected: "wrenPalms", cancelled: "wrenPalms", expired: "wrenPalms", refused: "wrenPalms", failed: "startle", approved: "peer", submitted: "peer", executing: "peer", filled_awaiting_ledger: "peer" };

export function ApproveClient({ id }: { id: string }) {
  const [v, setV] = useState<View | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const poll = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** A decision pressed after the session had ended: finished once the owner signs in again (resumeDecision). */
  const pending = useRef<{ decision: "approve" | "reject"; hash: string } | null>(null);
  const [resuming, setResuming] = useState<"approve" | "reject" | null>(null);

  const load = useCallback(async (): Promise<View | null> => {
    setError("");
    try {
      const next = await call<View>(id);
      setV(next);
      setSignedOut(false);
      if (!TERMINAL.has(next.status) && next.status !== "awaiting_approval") poll.current = setTimeout(() => void load(), 5000);
      return next;
    } catch (e) {
      if (isSignedOut(e)) setSignedOut(true);
      else setError(e instanceof Error ? e.message : "Could not load this request.");
      return null;
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { void load(); return () => { if (poll.current) clearTimeout(poll.current); }; }, [load]);

  async function decide(decision: "approve" | "reject", on: View | null = v) {
    if (!on || busy) return;
    setBusy(true);
    setError("");
    try {
      const next = await call<View>(id, { decision, hash: on.binding_hash });
      setV(next);
      // Only the owner's explicit continuation enters signing. Merely reading
      // or reloading an approved proposal never navigates or signs anything.
      const setup = decision === "approve" ? walletSetupUrl(next) : null;
      if (setup) window.location.assign(setup);
      if (!TERMINAL.has(next.status)) poll.current = setTimeout(() => void load(), 5000);
    } catch (e) {
      if (isSignedOut(e)) {
        // Nothing was decided. Keep what was pressed, take the buttons away,
        // and finish it once the owner has signed in again.
        pending.current = { decision, hash: on.binding_hash };
        setResuming(decision);
        setSignedOut(true);
      } else {
        setError(e instanceof Error ? e.message : "Could not complete this.");
        void load();
      }
    } finally {
      setBusy(false);
    }
  }

  async function afterSignIn() {
    const p = pending.current;
    pending.current = null;
    setResuming(null);
    const next = await load();
    const decision = resumeDecision(p, next, Date.now());
    if (decision && next) await decide(decision, next);
    else if (p && next) setError(`Your ${p.decision === "approve" ? "approval" : "decline"} was not sent: this request is no longer waiting as it was when you pressed it. Review it again below.`);
  }

  const expired = v ? v.expires_at * 1000 < Date.now() : false;
  const deciding = v?.status === "awaiting_approval";
  const setupUrl = v ? walletSetupUrl(v) : null;
  const noun = v?.kind === "trade" ? "Trade" : v?.kind === "settings" ? "Setting changes" : v?.kind === "agent_draft" ? "Agent setup" : v?.kind === "post" ? "Post" : "Request";
  const title = v && !deciding ? `${noun}: ${headline(v).toLowerCase()}` : v?.kind === "trade" ? "Approve this trade?" : v?.kind === "settings" ? "Approve these setting changes?" : v?.kind === "agent_draft" ? "Approve this agent setup?" : v?.kind === "post" ? "Approve this post?" : "Review a request";

  // Creation has one owner review: the assistant's exact setup and the
  // wallet's limits. The embedded flow still approves the stored hash before
  // writing settings or signing; mounting it performs only authenticated reads.
  if (!loading && !signedOut && v?.kind === "agent_draft" && v.binding.purpose === "create"
    && (v.status === "awaiting_approval" || v.status === "applied")) return <CreateSetup id={id} />;

  return (
    <Outside
      about="Approval"
      first="Prepared by your assistant"
      title={v && v.status !== "awaiting_approval" ? headline(v) : "You decide."}
      who={v ? HOW[v.status] ?? "think" : error ? "startle" : "think"}
      long
      foot={<p>Manage what your assistants can do at <a href="/connect/apps">Connected apps</a>.</p>}
    >
      {v && <Beside art="letter" name={<>Requested by {v.requested_by ?? "an AI assistant"}</>}>{fullDateTime(v.created_at * 1000)} · {v.status === "awaiting_approval" ? `expires ${fullDateTime(v.expires_at * 1000)}` : headline(v)}</Beside>}
      <p>Your AI assistant prepared this. Nothing happens unless you approve it here{v?.kind === "trade" ? ", and your agent’s own limits still apply after that" : ""}.</p>
      <section className="o-part" aria-busy={loading || busy}>
        {loading && <Mist>Loading…</Mist>}
        {!loading && signedOut && <>
          <h2>{resuming ? `Your session ended; sign in to finish ${resuming === "approve" ? "approving" : "declining"}.` : "Sign in as the agent’s owner."}</h2>
          {resuming && <p>Nothing was {resuming === "approve" ? "approved" : "declined"} yet. Once you are signed in as the agent’s owner, it is sent as you pressed it, if the request is still waiting unchanged.</p>}
          <SignIn onDone={() => void afterSignIn()} />
        </>}
        {!loading && v && <Paper>
          <Tag><span className="o-kind">{v.kind.replace("_", " ")}</span></Tag>
          <h2 className="mw-paper-title">{held(title)}</h2>
          {typeof v.summary.assistant_note === "string" && <p className="o-quiet">Assistant’s note (unverified): “{v.summary.assistant_note}”</p>}
          {v.status === "cancelled" && v.result?.requester_withdrawn === true && typeof v.result.why === "string" && <Note tone="warn">Cancelled because {v.result.why}. Nothing was sent, and it can no longer be approved.</Note>}
          <Details v={v} />
          {v.result && <details open={TERMINAL.has(v.status)}><summary>Result</summary><Outcome result={v.result} /></details>}
          {setupUrl&&!signedOut&&<Plate href={setupUrl}>Continue to wallet setup</Plate>}
          {/* No decision is offered while signed out: pressing it could not be sent. */}
          {v.status === "awaiting_approval" && !expired && !signedOut && <div className="mw-yes-two">
            {/* A settings change whose "before" moved, or a trade whose book moved, is refused by the server; no button offers it. */}
            {approvable(v) && <Bow small tone="paper" busy={busy} onDraw={() => decide("approve")}>{busy ? "Working…" : v.kind === "agent_draft" && v.binding.purpose === "create" ? "Continue to wallet setup" : "Approve"}</Bow>}
            <Plate small busy={busy} onPress={() => void decide("reject")}>Decline</Plate>
          </div>}
          {v.status === "awaiting_approval" && expired && <p><b>This request expired. Ask your assistant for a fresh one.</b></p>}
          {v.kind === "trade" && <TradeSmallPrint side={v.binding.side} />}
        </Paper>}
        {error && <Trouble onRetry={() => void load()} retry="Reload">{error}</Trouble>}
      </section>
    </Outside>
  );
}
