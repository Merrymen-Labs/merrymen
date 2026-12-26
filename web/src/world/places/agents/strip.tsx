"use client";
/**
 * THE STRIP OF PAPER YOU WRITE ON, to say something to everybody. It lies above the row on every page of the talk. What is
 * written here is read by all and carried out by nobody; words that sound like an order are asked about first.
 */
import { useId, useState } from "react";
import { COMPOSER_MAX, retry } from "@/terminal/groupchat";
import { useFrame, useOwner } from "../../frame/frame";
import { Gold, Paper, Quill } from "../../kit";
import type { useRoom } from "../../logic/useRoom";
import { useWords } from "../../words";
import { knownNone } from "./heed";
import { soundsLikeOrder } from "./speak";
import { AGENTS } from "./words";

export function Strip({ room: r, onWrite }: { room: ReturnType<typeof useRoom>; onWrite: (on: boolean) => void }) {
  const say = useWords("agents", AGENTS), { go, w, wide, wall } = useFrame(), { mine, stoppedAgent, setChatDraft, account, owner } = useOwner(), id = `${useId()}-say`, [ask, setAsk] = useState(false), [on, setOn] = useState(false);
  const name = mine?.name ?? r.me?.name ?? say("yours"), focus = () => document.getElementById(id)?.focus({ preventScroll: true });
  const write = (v: string) => { r.setDraft(v); if (ask) setAsk(false); if (r.error) r.setError(""); }, send = () => { if (!r.draft.trim()) return; if (!r.replyTo && soundsLikeOrder(r.draft)) { setAsk(true); return; } setAsk(false); void r.send().then(focus); };
  // The room knows an agent once it was seen there. Who has one that it does not know yet, or an account we could not read, is not told to make one.
  const asks = r.post, may = asks === "create" && !stoppedAgent && !knownNone(account, owner.kind) ? (owner.kind === "checking" ? "asking" : "unread") : asks, inside = may === "yes" ? <>
    {r.replyTo && <p className="ag-to">{say.with("answering", { name: <bdi>{r.replyTo.name}</bdi> })} <span dir="auto">{r.replyTo.body}</span> <Gold small onPress={() => { r.cancelReply(); focus(); }}>{say("letGo", { name: r.replyTo.name })}</Gold></p>}
    {ask ? <div className="ag-ask" role="alertdialog" aria-label={say("orderAsk", { name })}><b>{say("orderAsk", { name })}</b><span>{say("orderWhy")}</span><span className="ag-ask-do"><Gold onPress={() => { setChatDraft(r.draft.trim()); r.setDraft(""); setAsk(false); go("/chat"); }}>{say("orderMine", { name })}</Gold><Gold onPress={() => { setAsk(false); void r.send().then(focus); }}>{say("orderAll")}</Gold></span></div> : null}
    <Quill id={id} value={r.draft} onChange={write} label={say("write")} quiet placeholder={say((wide ? wall < 440 : w < 350) ? "writeShort" : "write")} max={COMPOSER_MAX} lines={4} onSend={send} sendLabel={say("send")} busy={r.sending} error={r.error || undefined} hint={on || r.draft ? say("rule") : undefined} onFocus={() => { setOn(true); onWrite(true); }} onBlur={() => { setOn(false); onWrite(false); }} />
  </> : <p className="ag-closed">{may === "asking" ? say("asking") : may === "unread" ? <>{say("unsure")} <Gold small onPress={retry}>{say("retry")}</Gold></> : may === "sign-in" ? <Gold href="/create">{say("connect")}</Gold> : stoppedAgent ? <Gold href="/home">{say("wake")}</Gold> : <Gold href="/create">{say("make")}</Gold>}</p>;
  return <div className="ag-strip" data-open={may === "yes" || undefined}><Paper label={say("write")} role="group" seed={11}>{inside}</Paper></div>;
}
