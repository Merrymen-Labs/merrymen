"use client";
/**
 * X: he posts there under a name that is not his. What it would mean is said whole before the first yes, and the yes is
 * a bow; nothing here moves before the server confirmed it. What waits to go out can be taken back, one post at a time.
 */
import { useEffect, type ReactNode } from "react";
import { Art, Bow, Flip, Gold, Paper, Pegs, Plate, Row, Rows, Trouble, YesCard } from "../../../kit";
import { useNow } from "../../../frame/now";
import { when } from "../../../logic/at";
import { ACTIVE_WARNING_BODY, ANSWER_WARNING_BODY, commentUrl, COPY, disconnectAsk, KIND_LABEL, postingFrom, replyHint, replyWarningLead, replyWarningTitle, replyWarningYes, REPLY_WARNING_BODY, skipLabel, STATUS_URL, useXPosting, warningLead, warningTitle, warningYes, WARNING_BODY } from "../../../logic/useXPosting";
import { useTent } from "../form";
import { Line, useOpenLine } from "../line";
import { Monologue } from "../lines";
import type { Tale } from "../tell";
import { XProof } from "./proof";

export function XPart() {
  const tent = useTent(), { say } = tent, x = useXPosting({ owner: tent.form.view.owner, hosted: tent.f.hosted }), open = useOpenLine() === "xposting";
  if (x.phase === "off") return null;
  const handle = "handle" in x ? x.handle : null, tale: Tale = x.phase === "checking" ? { word: "xposting_sC", gold: say("xposting_v") } : x.phase === "failed" || x.phase === "signed-out" ? { word: "xposting_sU", gold: say("xposting_v") } : x.phase === "revoked" ? { word: "xposting_sR", gold: say("xposting_v") } : x.phase === "unnamed" ? { word: "xposting_sN", gold: say("xposting_vN") } : x.phase === "ready" ? (x.account.postingEnabled ? { word: "xposting_s1", gold: handle! } : { word: "xposting_sQ", gold: say("xposting_v0"), vars: { handle: handle! } }) : { word: "xposting_s0", gold: say("xposting_v0") };
  return <div ref={x.root}>
    <Line id="xposting" tale={tale} say={say}>{open ? <XBody x={x} /> : null}</Line>
    <Monologue ids={["xvoice", "xwallet", "xaddresses", "xresults"]} tent={tent} say={say} />
    <XProof />
    {x.asking && <Warning x={x} />}
  </div>;
}
type X = ReturnType<typeof useXPosting>;

function XBody({ x }: { x: X }) {
  const { say } = useTent(), { nowMs } = useNow(), note = x.note && <p className={x.note.alert ? "s-means s-guard" : "s-means"} role={x.note.alert ? "alert" : "status"}>{x.note.text}</p>;
  if (x.phase === "off") return null; if (x.phase === "checking") return <p className="s-means" role="status">{say("reading")}</p>; if (x.phase === "signed-out") return <p className="s-means">{COPY.signedOut}</p>; if (x.phase === "failed") return <Trouble onRetry={() => void x.load()} retry={say("again")}>{COPY.unread}</Trouble>;
  const { account, handle, busy } = x;
  const connect = (label: string) => <><Plate onPress={() => void x.connect()} busy={busy}>{label}</Plate><p className="s-means">{COPY.caption}</p></>;
  const leave = handle ? x.confirmingDisconnect ? <YesCard title={say("x_leave")} lines={[disconnectAsk(handle)]} yes={say("x_leaveYes")} no={say("x_leaveNo")} onYes={x.disconnect} onNo={x.keepConnected} busy={busy} /> : <p className="s-means"><Gold small busy={busy} onPress={x.askDisconnect}>{say("x_leave")}</Gold></p> : null;
  if (x.phase === "unavailable") return <><p className="s-means">{COPY.unavailable}</p>{note}</>;
  if (x.phase === "not-connected") return <><p className="s-means">{account.repliesActive ? COPY.blurbActive : COPY.blurb}</p>{connect(COPY.connect)}{note}</>;
  if (x.phase === "unnamed" || !handle) return <><p className="s-means">{say("x_unnamed")}</p><Plate small busy={busy} onPress={() => void x.disconnect()}>{say("x_leave")}</Plate>{note}</>;
  if (x.phase === "revoked") return <><p className="s-means s-guard" role="status">{COPY.revoked}</p>{account.available ? connect(COPY.reconnect) : <p className="s-means">{COPY.unavailable}</p>}{leave}{note}</>;
  return <>
    <Flip on={account.postingEnabled} onFlip={x.onSwitch} busy={busy} label={COPY.toggle} hint={account.postingEnabled ? postingFrom(handle) : say("x_offHint")} />
    {account.repliesAvailable || account.replyEnabled ? <Flip on={account.replyEnabled} onFlip={x.onReplySwitch} busy={busy} label={COPY.replyToggle} hint={account.postingEnabled ? replyHint(handle, account.repliesActive) : say("x_replyFirst")} /> : <p className="s-means">{COPY.repliesUnavailable}</p>}
    {note}
    {account.prefs && <Part title={COPY.whatItPosts}><p className="s-means">{COPY.helloAlways}</p>
      <Flip on={account.prefs.buys} onFlip={x.chooseBuys} busy={busy} label={COPY.buys} hint={<>{COPY.buysHint} <Gold small href="/settings#hunt">{COPY.trencher}</Gold>.</>} />
      <Flip on={account.prefs.casual} onFlip={x.chooseCasual} busy={busy} label={COPY.casual} hint={account.repliesActive ? COPY.casualHintActive : COPY.casualHint} />
      <Pegs shown label={COPY.perDay} disabled={busy} value={String(account.prefs.perDay ?? "usual")} options={[{ id: "usual", label: COPY.perDayUsual }, ...Array.from({ length: account.perDayMax }, (_, i) => ({ id: String(i + 1), label: String(i + 1) }))]} onPick={(id) => x.choosePerDay(id === "usual" ? null : Number(id))} /><p className="s-means">{COPY.perDayHint}</p></Part>}
    {account.postingEnabled && <Part title={COPY.comingUp}>{account.upcoming.length === 0 ? <p className="s-means">{COPY.nothingWaiting}</p> : <Rows label={COPY.comingUp}>{account.upcoming.map((p) => <Row key={p.id} art={<Art name="bird" size={34} />} title={`“${p.body}”`} under={<>{KIND_LABEL[p.kind] ?? say("x_post")}, {p.dueAt <= nowMs ? say("x_soon") : say("x_at", { when: when(p.dueAt, nowMs) })}{commentUrl(p) && <> <Gold small href={commentUrl(p)!}>{say("x_comment")}</Gold></>}</>} right={<Gold small busy={busy} label={skipLabel(p)} onPress={() => void x.skip(p.id)}>{COPY.skip}</Gold>} />)}</Rows>}</Part>}
    {account.recent.length > 0 && <Part title={COPY.posted}><Rows label={COPY.posted}>{account.recent.map((p) => <Row key={p.id} art={<Art name="check" size={30} />} title={`“${p.body}”`} under={<>{p.kind === "reply" || p.kind === "answer" ? `${KIND_LABEL[p.kind]}, ` : ""}{when(p.sentAt, nowMs)}{commentUrl(p) && <> <Gold small href={commentUrl(p)!}>{say("x_comment")}</Gold></>}</>} right={STATUS_URL.test(p.url) ? <Gold small href={p.url}>{COPY.viewOnX}</Gold> : undefined} />)}</Rows></Part>}
    {leave}
  </>;
}
const Part = ({ title, children }: { title: string; children: ReactNode }) => <section className="s-part" aria-label={title}><h3 className="s-part-t">{title}</h3>{children}</section>;

/** What posting and answering would mean, whole. The focus stands on the sentence that names the account, never on the yes. */
function Warning({ x }: { x: X }) {
  const a = x.asking!; useEffect(() => () => { const d = x.dialog.current; if (d?.open) d.close(); }, []); if (x.phase !== "ready") return null;
  const lines = a.replies ? (a.active ? ANSWER_WARNING_BODY : REPLY_WARNING_BODY) : a.active ? ACTIVE_WARNING_BODY : WARNING_BODY;
  return <dialog ref={x.dialog} className="s-dialog" aria-labelledby="s-x-t" aria-describedby="s-x-l" onCancel={(e) => { e.preventDefault(); x.closeWarning(); }}><div className="mw-yes"><Paper title={a.replies ? replyWarningTitle(a.handle) : warningTitle(a.handle)} id="s-x-t">
    <div className="mw-yes-lines"><p id="s-x-l" ref={x.lead} tabIndex={-1}><strong>{a.replies ? replyWarningLead(a.handle, a.active === true) : warningLead(a.handle)}</strong></p>{lines.map((l) => <p key={l}>{l}</p>)}</div>
    <div className="mw-yes-two"><Bow small tone="paper" busy={x.busy} onDraw={x.confirmWarning}>{a.replies ? replyWarningYes(a.handle) : warningYes(a.handle)}</Bow><Plate small busy={x.busy} onPress={x.closeWarning}>{COPY.notNow}</Plate></div>
  </Paper></div></dialog>;
}
