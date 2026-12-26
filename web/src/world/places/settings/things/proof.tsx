"use client";
/** AN X NAME, PROVEN: one posts a sentence with a code in it and shows the post. Then the name stands with the agent as a link. */
import { useEffect, useState } from "react";
import { Address, Gold, Plate, Quill } from "../../../kit";
import { useTent } from "../form";
import { Line, useOpenLine } from "../line";

type Answer = { handle?: string | null; nonce?: string; message?: string; error?: string };
async function ask(method: string, body?: object, query = ""): Promise<{ ok: boolean; data: Answer }> {
  try { const r = await fetch(`/api/x-proof${query}`, { method, cache: "no-store", credentials: "same-origin", ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(25_000) }), data = (await r.json().catch(() => ({}))) as Answer; return { ok: r.ok, data }; } catch { return { ok: false, data: {} }; }
}
export function XProof() {
  const { say } = useTent(), open = useOpenLine() === "xproof", [proven, setProven] = useState<string | null | undefined>(undefined), [name, setName] = useState(""), [post, setPost] = useState<{ handle: string; nonce: string; message: string } | null>(null), [link, setLink] = useState(""), [busy, setBusy] = useState(false), [bad, setBad] = useState<string | null>(null);
  useEffect(() => { let here = true; void ask("PATCH").then((r) => { if (here) setProven(r.ok ? r.data.handle ?? null : undefined); }); return () => { here = false; }; }, []);
  const run = async (f: () => Promise<{ ok: boolean; data: Answer }>, done: (a: Answer) => void) => { if (busy) return; setBusy(true); setBad(null); const r = await f(); setBusy(false); if (r.ok) done(r.data); else setBad(r.data.error ?? say("proof_unread")); };
  const start = () => run(() => ask("GET", undefined, `?handle=${encodeURIComponent(name.replace(/^@/, "").trim())}`), (a) => { if (a.handle && a.nonce && a.message) { setPost({ handle: a.handle, nonce: a.nonce, message: a.message }); setLink(""); } else setBad(say("proof_unread")); });
  const check = () => run(() => ask("POST", { handle: post!.handle, nonce: post!.nonce, tweet: link.trim() }), (a) => { setProven(a.handle ?? null); setPost(null); setName(""); });
  const drop = () => run(() => ask("DELETE"), () => setProven(null));
  return <Line id="xproof" tale={proven ? { word: "xproof_s1", gold: `@${proven}` } : { word: "xproof_s", gold: say("xproof_v") }} say={say}>{!open ? null : proven && !post ? <><p className="s-means">{say("proof_stands")}</p><p className="s-means"><Gold small busy={busy} onPress={() => void drop()}>{say("proof_drop")}</Gold></p></>
    : !post ? <Quill value={name} onChange={setName} label={say("proof_name")} placeholder="@" max={16} short autoComplete="off" onSend={() => void start()} sendLabel={say("proof_start")} busy={busy} />
    : <><p className="s-means">{say("proof_post", { handle: `@${post.handle}` })}</p><p className="s-proof" translate="no">{post.message}</p><Plate small href={`https://x.com/intent/post?text=${encodeURIComponent(post.message)}`}>{say("proof_write")}</Plate><Address value={post.message} label={say("proof_copy")} /><Quill value={link} onChange={setLink} label={say("proof_link")} autoComplete="off" onSend={() => void check()} sendLabel={say("proof_check")} busy={busy} inputMode="url" /></>}
    {open && bad ? <p className="s-means s-guard" role="alert">{bad}</p> : null}</Line>;
}
