"use client";
/** WHO MAY COMMAND HIM IN TELEGRAM: a chat gets in with the code, or by its number; and one is put out with a tap. */
import { useState } from "react";
import { Art, Gold, Pegs, Quill, Row, Rows } from "../../../kit";
import { useTent } from "../form";

export function Chats() {
  const { form, busy, say } = useTent(), list = form.allowlistVal as readonly number[], [text, setText] = useState(""), bad = text.trim() !== "" && !/^-?\d{1,16}$/.test(text.trim());
  const add = () => { if (!bad && form.addChatId(text)) setText(""); };
  return <>{list.length > 0 && <Rows label={say("chats_n")}>{list.map((id) => <Row key={id} art={<Art name="key" size={30} />} title={<span translate="no">{id}</span>} right={<Gold small busy={busy} label={say("chats_out", { id })} onPress={() => form.removeChatId(id)}>{say("chats_outShort")}</Gold>} />)}</Rows>}
    <Quill value={text} onChange={setText} label={say("chats_add")} quiet inputMode="numeric" max={18} onSend={add} sendLabel={say("chats_do")} error={bad ? say("chats_bad") : undefined} disabled={busy} short /></>;
}

/** Every trade by itself, or together after so many minutes. */
export function Every() {
  const { f, put, busy, say } = useTent(), now = Number(f.v.telegramNotifyEveryMin ?? 0), steps = [0, 5, 15, 30, 60, 240];
  const all = [...new Set([...steps, now])].sort((a, b) => a - b).map((n) => ({ id: String(n), label: n ? say("every_p", { n }) : say("every_p0") }));
  return <>{f.v.telegramNotifyEnabled === true ? null : <p className="s-waits">{say("every_wait")}</p>}<Pegs options={all} value={String(now)} label={say("every_n")} disabled={busy} onPick={(v) => put("telegramNotifyEveryMin", Number(v))} /></>;
}
