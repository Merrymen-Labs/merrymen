"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { SignOut } from "../terminal/SignOut";
import { requestJson } from "../terminal/request-json";
import { fullDateTime } from "../lib/format";
import { Mist, Note, Paper, Tag, Trouble } from "../world/kit/paper";
import { Aside, Plate } from "../world/kit/plate";
import { Row, Rows } from "../world/kit/rows";
import { YesCard } from "../world/kit/yes-card";
import { Asked } from "../world/places/outside/parts";
import { SignIn } from "../world/places/outside/SignIn";
import { isOwner, PILOT_ADMIN_URL, parsePilotAdmin, parsePilotInvite, pilotError, type PilotAdminAction, type PilotAdminData, type PilotInvite } from "./pilot-client";
import { usePilotAccess } from "./usePilotAccess";
import { PilotFrame } from "./PilotFrame";

/** What was asked, and under what it was asked: the question stands where the button stood. */
interface Review { tenant: string; action: PilotAdminAction; label: string; at: string }
export function PilotAdmin() {
  const session = usePilotAccess();
  const [data, setData] = useState<PilotAdminData | null>(null), [error, setError] = useState(""), [message, setMessage] = useState("");
  const [owner, setOwner] = useState(""), [filter, setFilter] = useState(""), [uses, setUses] = useState("1"), [days, setDays] = useState("7");
  const [reload, setReload] = useState(0);
  const [review, setReview] = useState<Review | null>(null), [busy, setBusy] = useState(false), [loading, setLoading] = useState(false);
  const [created, setCreated] = useState<{ tenant: string; code: string; invite: PilotInvite } | null>(null);
  const flight = useRef(false), mounted = useRef(false), reads = useRef(0);
  const current = useRef(session.access); current.current = session.access;
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; reads.current++; }; }, []);
  const tenant = session.access?.admin ? session.access.tenant : null;
  const revision = session.access?.revision;
  useEffect(() => { setCreated(null); setOwner(""); setFilter(""); }, [tenant]);
  useEffect(() => {
    const id = ++reads.current;
    setData(null); setReview(null); setError(""); setMessage("");
    if (!tenant) { setLoading(false); return; }
    const guard = session.guard(tenant); setLoading(true);
    void (async () => {
      const parsed = parsePilotAdmin(await requestJson(PILOT_ADMIN_URL), tenant);
      await guard.verify(); guard.assertCurrent();
      if (mounted.current && reads.current === id) setData(parsed);
    })().catch(e => { if (mounted.current && reads.current === id) setError(pilotError(e)); })
      .finally(() => { if (mounted.current && reads.current === id) setLoading(false); });
    return () => { reads.current++; };
  }, [tenant, revision, reload, session.guard]);

  const visible = data?.tenant === tenant ? data : null;
  function ask(at: string, action: PilotAdminAction, label: string) {
    if (!visible || !tenant || busy) return;
    setError(""); setMessage(""); setReview({ tenant, action, label, at });
  }
  function invite() {
    const maxUses = Number(uses), expiresInDays = Number(days);
    if (!/^\d+$/.test(uses) || !/^\d+$/.test(days) || maxUses < 1 || maxUses > 100 || expiresInDays < 1 || expiresInDays > 30) { setError("Use 1–100 requests and an expiry of 1–30 days."); return; }
    ask("invite", { action: "create-invite", maxUses, expiresInDays }, `Create an invitation for ${maxUses} access request${maxUses === 1 ? "" : "s"}, valid for ${expiresInDays} day${expiresInDays === 1 ? "" : "s"}?`);
  }
  function allow() {
    const normalized = owner.trim().toLowerCase();
    if (!isOwner(normalized) || !visible) { setError("Enter the login owner wallet: 0x followed by 40 hexadecimal characters."); return; }
    ask("allow", { action: "set-admission", owner: normalized, status: "allowed", expectedRevision: visible.revision }, `Allow paper-pilot access for ${normalized}?`);
  }
  async function confirm() {
    if (!review || flight.current || !visible || tenant !== review.tenant) return;
    const chosen = review, guard = session.guard(chosen.tenant);
    const live = () => mounted.current && current.current?.tenant === chosen.tenant && current.current.admin;
    flight.current = true; setBusy(true); setError(""); setMessage("");
    try {
      await guard.verify(); guard.assertCurrent();
      if (!live()) throw new Error("Admin access changed. Refresh before making changes.");
      const result = await requestJson<unknown>(PILOT_ADMIN_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ expectedTenant: chosen.tenant, ...chosen.action }) });
      guard.assertCurrent(); await guard.verify(); guard.assertCurrent();
      if (!live()) return;
      if (chosen.action.action === "create-invite") {
        const raw = result as { code?: unknown; invite?: unknown } | null;
        if (!raw || typeof raw.code !== "string" || !raw.code || raw.code.length > 256) throw new Error("The invitation may have been created, but its code was not received. Refresh the list before creating another.");
        setCreated({ tenant: chosen.tenant, code: raw.code, invite: parsePilotInvite(raw.invite) });
        setMessage("Invitation created. Save the code now; it is not returned by the list.");
      } else {
        if ((result as { ok?: unknown } | null)?.ok !== true) throw new Error("The change was not confirmed. Refresh before trying again.");
        setMessage(chosen.action.action === "revoke-invite" ? "Invitation revoked. Submitted requests and existing admissions are unchanged." : "Admission updated. Permission signing and entry enablement remain owner actions.");
      }
      const refreshed = parsePilotAdmin(await requestJson(PILOT_ADMIN_URL), chosen.tenant);
      guard.assertCurrent(); await guard.verify(); guard.assertCurrent();
      if (live()) setData(refreshed);
    } catch (e) {
      if (live()) setError(`${pilotError(e)} The action was not automatically retried. Refresh to check its outcome.`);
    } finally { flight.current = false; if (mounted.current) { setBusy(false); setReview(null); } }
  }
  const admissions = visible?.admissions.filter(row => row.owner.includes(filter.trim().toLowerCase())) ?? [];
  /** The question itself, or the buttons that lead to it. */
  const asked = (at: string, buttons: ReactNode) => review && review.tenant === tenant && review.at === at
    ? <Asked label="Confirm pilot change"><YesCard title={review.label} lines={["No grant will be signed and no trade will be placed."]} yes={busy ? "Saving…" : "Confirm change"} no="Cancel" busy={busy} onYes={() => confirm()} onNo={() => setReview(null)}/></Asked>
    : <div className="o-acts o-acts-row">{buttons}</div>;

  return <PilotFrame title="Paper pilot access" first="Administration" who={session.access?.admin ? "think" : session.state === "error" ? "startle" : session.access ? "wrenPalms" : "lantern"}>
    <p>Review requests and choose which login owner wallets may join. Invitations only submit requests; approval is separate from wallet permissions and entry settings.</p>
    {session.state === "loading" && <Mist>Checking admin access…</Mist>}
    {session.state === "signed-out" && <section className="o-part"><h2>Sign in as an administrator</h2><SignIn onDone={session.refresh}/></section>}
    {session.state === "error" && <Trouble>{session.error}</Trouble>}
    {session.access && !session.access.admin && <section className="o-part"><h2>Admin access is required</h2><p>This account cannot view or change the pilot list.</p><a href="/perps/join">Check your access request</a></section>}
    {session.access && <section className="o-part"><p>Signed in as <code>{session.access.tenant}</code></p><SignOut className="mw-touch mw-aside o-out" onStart={() => { session.invalidate(); setData(null); setCreated(null); setReview(null); }} after={session.refresh} onError={setError}/></section>}
    <div className="o-acts"><Plate small busy={busy || loading} onPress={() => { session.refresh(); setReload(value => value + 1); }}>{loading ? "Loading pilot records…" : "Refresh access"}</Plate></div>
    {error && <Note tone="warn">{error}</Note>}{message && <Note>{message}</Note>}
    {visible && <>
      <p>{visible.admissions.filter(row => row.status === "allowed").length} of {visible.capacity} admission slots used. Worker capacity is managed separately.</p>
      <section className="o-part" aria-label="Pending requests"><h2>Pending requests</h2><p>{visible.requests.length} of {visible.requestLimit} review queue places used. Requests do not reserve admission slots. Use Refresh access to check for new requests.</p>
        {visible.requests.length ? <Rows label="Pending requests">{visible.requests.map(row => <Row key={row.owner} title={<code>{row.owner}</code>} under={<>Submitted {fullDateTime(row.submittedAt)} · Invitation <code>{row.inviteId}</code></>}>
          {asked(`request:${row.owner}`, <>
            <Plate small disabled={busy} onPress={() => ask(`request:${row.owner}`, { action: "set-admission", owner: row.owner, status: "allowed", expectedRevision: visible.revision }, `Approve paper-pilot access for ${row.owner}?`)}>Approve</Plate>
            <Aside disabled={busy} onPress={() => ask(`request:${row.owner}`, { action: "set-admission", owner: row.owner, status: "revoked", expectedRevision: visible.revision }, `Reject the request from ${row.owner}? Another invitation cannot override this decision.`)}>Reject</Aside>
          </>)}
        </Row>)}</Rows> : <p>No requests awaiting review.</p>}
        <p className="o-quiet">Approval lets the owner review a paper permission. Entries remain off until the owner enables them.</p>
      </section>
      <section className="o-part"><h2>Create an invitation</h2><p>A code submits a request for review. It does not approve access.</p>
        <form className="o-write" onSubmit={event => { event.preventDefault(); invite(); }}>
          <label htmlFor="invite-uses">Maximum requests</label><input id="invite-uses" inputMode="numeric" enterKeyHint="next" value={uses} disabled={busy} onChange={e => setUses(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); invite(); } }}/>
          <label htmlFor="invite-days">Expires after days</label><input id="invite-days" inputMode="numeric" value={days} disabled={busy} onChange={e => setDays(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); invite(); } }}/>
          {asked("invite", <Plate small disabled={busy} onPress={invite}>Review invitation</Plate>)}
        </form>
      </section>
      {created?.tenant === tenant && <section className="o-part" aria-label="New invitation"><Paper><h2 className="mw-paper-title">Save this invitation code</h2><p>Shown only now. Share it privately with the intended participants.</p><code className="o-token" translate="no">{created.code}</code><p>Expires {fullDateTime(created.invite.expiresAt)}.</p><Plate small onPress={() => setCreated(null)}>Hide code</Plate></Paper></section>}
      <section className="o-part"><h2>Allow an owner wallet</h2><p>Use the login owner address, not its Spot or Perps smart-account address.</p>
        <form className="o-write" onSubmit={event => { event.preventDefault(); if (!busy && owner.trim()) allow(); }}>
          <label htmlFor="pilot-owner">Login owner wallet</label><input id="pilot-owner" autoComplete="off" autoCapitalize="none" spellCheck={false} value={owner} disabled={busy} onChange={e => setOwner(e.target.value)}/>
          {asked("allow", <Plate small disabled={busy || !owner.trim()} onPress={allow}>Review wallet access</Plate>)}
        </form>
      </section>
      <section className="o-part"><h2>Owner wallets</h2>
        <div className="o-write"><label htmlFor="pilot-filter">Filter by wallet address</label><input id="pilot-filter" autoComplete="off" autoCapitalize="none" spellCheck={false} value={filter} onChange={e => setFilter(e.target.value)}/></div>
        {admissions.length ? <Rows label="Owner wallets">{admissions.map(row => <Row key={row.owner} title={<code>{row.owner}</code>} under={<><Tag tone={row.status === "allowed" ? "gold" : "quiet"}>{row.status}</Tag> Updated {fullDateTime(row.updatedAt)}</>}>
          {asked(`wallet:${row.owner}`, <Aside disabled={busy} onPress={() => ask(`wallet:${row.owner}`, { action: "set-admission", owner: row.owner, status: row.status === "allowed" ? "revoked" : "allowed", expectedRevision: visible.revision }, `${row.status === "allowed" ? "Remove" : "Restore"} pilot access for ${row.owner}?`)}>{row.status === "allowed" ? "Remove access" : "Restore access"}</Aside>)}
        </Row>)}</Rows> : <p>No matching owner wallets.</p>}
        <p className="o-quiet">Removing access stops new entries on worker refresh. Existing recovery remains available; storage failures hold the worker until entries-off can be delivered.</p>
      </section>
      <section className="o-part"><h2>Invitations</h2>
        {visible.invites.length ? <Rows label="Invitations">{visible.invites.map(row => <Row key={row.id} title={<code>{row.id}</code>} under={<><Tag tone={row.revoked || row.expiresAt <= Date.now() || row.uses >= row.maxUses ? "quiet" : "gold"}>{row.revoked ? "Revoked" : row.expiresAt <= Date.now() ? "Expired" : row.uses >= row.maxUses ? "Used" : "Active"}</Tag> Requests {row.uses} / {row.maxUses} · Expires {fullDateTime(row.expiresAt)}</>}>
          {asked(`invite:${row.id}`, <Aside disabled={busy || row.revoked} onPress={() => ask(`invite:${row.id}`, { action: "revoke-invite", id: row.id }, "Revoke this invitation? Submitted requests remain in the review queue and approved accounts keep their access.")}>Revoke invite</Aside>)}
        </Row>)}</Rows> : <p>No invitations created yet.</p>}
      </section>
    </>}
  </PilotFrame>;
}
