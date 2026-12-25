"use client";
/** WHO HE THINKS WITH, the key that opens it, and which model. A key goes into a hole: it is never shown again. */
import { useMemo, useState, type ChangeEvent } from "react";
import { count } from "@/lib/format";
import { Art, Gold, Pegs, Plate, Quill, Row, Rows } from "../../../kit";
import { useTent } from "../form";

const typed = (value: string) => ({ target: { value } }) as ChangeEvent<HTMLInputElement>;
export function Ai() {
  const { form, busy, say } = useTent(), p = form.prov; if (form.hosted === null) return null;
  return <><Pegs options={form.providers.map((x) => ({ id: x.id, label: <span translate="no">{x.label}</span>, hint: x.holder ? say("ai_holder") : x.needsKey === false ? say("ai_keyless") : x.free ? say("ai_free") : undefined }))} value={form.llmProviderVal} label={say("ai_f")} disabled={busy} onPick={(id) => form.chooseProvider(id)} />
    {form.hosted === false && p.id === "custom" ? <Base /> : null}</>;
}
function Base() { const { form, busy, say } = useTent(); return <Quill value={form.v("llmBaseUrl")} onChange={(t) => form.set("llmBaseUrl")(typed(t))} label={say("k_llmBaseUrl")} placeholder="https://…/v1" autoComplete="off" disabled={busy} hint={say("ai_base")} />; }

/** One key hole. Left empty, the saved key stays; "Take it out" clears it, and that too waits for Keep. */
export function KeyHole({ field, view, label, get, back }: { field: string; view: { set: boolean; hint: string | null } | undefined; label: string; get?: string; /** What taking it out means, in a word. */ back?: string }) {
  const { form, put, busy, say } = useTent(), text = (form.draft as Record<string, string | undefined>)[field];
  return <div className="s-token"><Quill secret value={text ?? ""} onChange={(t) => put(field, t.trim() || undefined)} label={label} placeholder={view?.set ? say("saved", { hint: view.hint ?? "" }) : say("paste")} autoComplete="new-password" disabled={busy} hint={view?.set ? say("keepBlank") : undefined} />
    {text === "" ? <p className="s-means s-guard">{say("keyOut")} <Gold small onPress={() => put(field, undefined)}>{say("undo")}</Gold></p> : <p className="s-more">{get ? <Gold small href={get}>{say("aikey_get")}</Gold> : null} {view?.set || text ? <Gold small busy={busy} onPress={() => put(field, view?.set ? "" : undefined)}>{back ?? say("clear")}</Gold> : null}</p>}</div>;
}
export function AiKey() {
  const { form, say } = useTent(), p = form.prov; if (form.hosted === null) return null; if (!form.providerNeedsKey) return <p className="s-means">{say("aikey_none")}{p.keyUrl ? <> <Gold small href={p.keyUrl}>{say("aikey_install")}</Gold></> : null}</p>;
  return <KeyHole field={form.providerKeyField} view={form.providerKeyView} label={say("aikey_label", { name: p.label })} get={p.keyUrl || undefined} back={form.hosted ? say("aikey_shared") : undefined} />;
}

/** A model by its name, found in the provider's own list where there is one. */
export function Model() {
  const { form, busy, say } = useTent(), now = form.providerModelVal, all = form.availableModels, [q, setQ] = useState(now), hits = useMemo(() => { const t = q.trim().toLowerCase(); return all.filter((m) => m.toLowerCase().includes(t === now.toLowerCase() ? "" : t)).slice(0, 7); }, [all, q, now]);
  const pick = (m: string) => { setQ(m); form.setProviderModel(typed(m)); }, no = form.modelsError;
  return <><Quill value={q} onChange={pick} label={say("model_n")} placeholder={form.prov.defaultModel || say("model_ph")} autoComplete="off" disabled={busy} hint={say("model_m", { name: form.prov.label })} />
    {form.modelsLoading ? <p className="s-means" role="status">{say("model_loading")}</p> : all.length ? <Rows label={say("model_n")}>{hits.map((m) => <Row key={m} art={<Art name="lamp" size={26} />} title={<span translate="no">{m}</span>} current={m === now} onPress={() => pick(m)} />)}</Rows> : no === "missing_key" ? <p className="s-means">{say("model_nokey")}</p> : no ? <p className="s-means">{say("model_unread", { why: `${no.charAt(0).toUpperCase()}${no.slice(1)}.` })}</p> : null}
    {now && all.length > 0 && !all.includes(now) ? <p className="s-means s-guard">{say("model_gone")}</p> : null}{now ? <p className="s-more"><Gold small busy={busy} onPress={() => pick("")}>{say("model_own", { name: form.prov.label })}</Gold></p> : null}</>;
}

/** Where his $MERRYMEN is counted. Linking another wallet is a signature, and has a page of its own. */
export function Holder() {
  const { form, say } = useTent(), t = form.tier;
  // My thinking is limited by it only where the service limits thinking at all; said elsewhere, it would be a false reason to buy any.
  return <><p className="s-means">{say(t?.energyGate ? "holder_mThink" : "holder_mWays")}</p><p className="s-means">{t === null || t.why === "sign-in" ? null : t.why === "unreadable" || t.tokens === null ? say("holder_unread") : say("holder_count", { n: count(t.tokens) })}</p><Plate small href="/you#merrymen">{say("holder_go")}</Plate></>;
}
