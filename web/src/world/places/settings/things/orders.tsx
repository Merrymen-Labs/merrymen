"use client";
/** WHAT HE ALWAYS KEEPS IN MIND: a letter the owner writes to him. */
import { Quill } from "../../../kit";
import { useTent } from "../form";
import { useWriting } from "../writing";

export function Orders() { const { busy, say } = useTent(), [text, write] = useWriting("agentBrief"); return <div className="s-step s-letter"><Quill value={text} onChange={write} label={say("orders_f")} placeholder={say("orders_ph")} max={1600} lines={6} disabled={busy} /><p className="s-means">{say("orders_m")}</p></div>; }
