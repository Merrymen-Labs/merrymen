"use client";
/** FOR EXPERTS: where he swaps, one test of the whole path, and what exists only on a computer of one's own. */
import { useEffect, useRef, useState } from "react";
import { Flip, Gold, Pegs, Plate, Quill, YesCard } from "../../../kit";
import { useNow } from "../../../frame/now";
import { useTent } from "../form";
import { Turn } from "../controls";
import { useWriting } from "../writing";
import { KeyHole } from "./mind";
import type { Word } from "../words";

export function Venue() { const { f, put, busy, say } = useTent(); return <Pegs options={[{ id: "uniswap", label: "Uniswap" }, { id: "rialto", label: "Rialto", disabled: f.hosted && f.v.swapVenue !== "rialto", why: say("venue_only") }]} value={String(f.v.swapVenue ?? "uniswap")} label={say("venue_n")} disabled={busy} onPick={(v) => put("swapVenue", v)} />; }

/** The worker is asked to try the whole path once. It may send a real transaction, so there is a yes before it. */
type Probe = { state: "none" | "queued" | "running" | "done"; id?: string; result?: string | null };
export function PathTest() {
  const { say } = useTent(), { s } = useNow(), checked = s.kind === "check", [asks, setAsks] = useState(false), [busy, setBusy] = useState(false), [mine, setMine] = useState<string | null>(null), [probe, setProbe] = useState<Probe | null>(null), [bad, setBad] = useState<string | null>(null), here = useRef(true); useEffect(() => { here.current = true; return () => { here.current = false; }; }, []);
  useEffect(() => { if (!mine) return; let n = 0; const look = async () => { try { const r = await fetch("/api/selftest", { cache: "no-store" }), b = r.ok ? ((await r.json()) as Probe) : null; if (here.current && b && b.id === mine) setProbe(b); if (b?.id === mine && b.state === "done") return; } catch { /* asked again below */ } if (here.current && ++n < 40) t = window.setTimeout(() => void look(), n < 6 ? 2500 : 6000); }; let t = window.setTimeout(() => void look(), 1200); return () => clearTimeout(t); }, [mine]);
  const go = async () => { if (busy) return; setBusy(true); setBad(null); try { const r = await fetch("/api/selftest", { method: "POST" }), b = (await r.json().catch(() => ({}))) as { id?: string; error?: string }; if (!here.current) return; if (r.ok && b.id) { setMine(b.id); setProbe({ state: "queued", id: b.id }); setAsks(false); } else setBad(b.error ?? say("test_not")); } catch { if (here.current) setBad(say("test_not")); } finally { if (here.current) setBusy(false); } };
  return <>{checked ? <p className="s-means s-guard">{say("test_check")}</p> : asks ? <YesCard title={say("selftest_n")} warn={say("test_real")} lines={[say("test_what")]} yes={busy ? say("test_asking") : say("test_yes")} no={say("test_no")} onYes={() => void go()} onNo={() => setAsks(false)} busy={busy} /> : <Plate onPress={() => setAsks(true)}>{say("selftest_n")}</Plate>}
    {probe ? <p className="s-means" role="status">{probe.state === "done" ? say("test_done", { result: probe.result ?? "" }) : say(probe.state === "running" ? "test_running" : "test_queued")}</p> : null}{bad ? <p className="s-means s-guard" role="alert">{bad}</p> : null}</>;
}

// ── only on a computer of one's own ─────────────────────────────────────────
function Plain({ field, ph }: { field: string; ph?: string }) { const { busy, say } = useTent(), [text, write] = useWriting(field); return <Quill quiet value={text} onChange={write} label={say(`k_${field}` as Word)} placeholder={ph} autoComplete="off" disabled={busy} />; }
export function Streams() { const { form, say } = useTent(); return <><Turn id="streams" /><KeyHole field="virtualsApiKey" view={form.view.virtualsApiKey} label={say("streams_key")} get="https://app.virtuals.io" /></>; }
export function ChainKeys() { const { form, say } = useTent(), v = form.view as unknown as Record<string, { set: boolean; hint: string | null }>; return <><KeyHole field="bundlerApiKey" view={v.bundlerApiKey} label={say("k_bundlerApiKey")} get="https://dashboard.pimlico.io" />{(["bundlerUrl", "rpcMainnet", "rpcTestnet"] as const).map((k) => <KeyHole key={k} field={k} view={v[k]} label={say(`k_${k}`)} />)}</>; }
export function MineKeys() { const { form, say } = useTent(), v = form.view as unknown as Record<string, { set: boolean; hint: string | null }>; return <>{(["bitqueryApiKey", "merrymenToken", "fomoApiKey", "rialtoApiKey"] as const).map((k) => <KeyHole key={k} field={k} view={v[k]} label={say(`k_${k}`)} />)}<Plain field="rialtoApiKeyHeader" /></>; }
export function VoiceNotes() { const { form, say } = useTent(); return <><KeyHole field="telegramTranscribeKey" view={form.view.telegramTranscribeKey} label={say("k_telegramTranscribeKey")} /><Plain field="telegramTranscribeBase" ph="https://…/v1" /></>; }

/** A list of words that somebody allows, one written after the other. */
function Allowed({ items, add, take, label, means, ph }: { items: readonly string[]; add(t: string): boolean | void; take(t: string): void; label: string; means: string; ph?: string }) { const { busy, say } = useTent(), [t, setT] = useState(""); return <section className="s-part" aria-label={label}><h3 className="s-part-t">{label}</h3><p className="s-means">{means}</p>{items.length ? <ul className="s-tags">{items.map((x) => <li key={x}><span className="s-tag" translate="no">{x}</span> <Gold small busy={busy} onPress={() => take(x)} label={say("computer_takeOut", { what: x })}>{say("clear")}</Gold></li>)}</ul> : null}<Quill quiet short value={t} onChange={setT} label={label} placeholder={ph} autoComplete="off" onSend={() => { if (t.trim() && add(t) !== false) setT(""); }} sendLabel={say("computer_add")} disabled={busy} /></section>; }
export function Computer() {
  const { form, f, put, busy, say } = useTent(), on = f.v.telegramPcControlEnabled === true, caps = form.capsVal as readonly string[];
  return <><p className="s-means s-guard">{say("computer_warn")}</p><Turn id="computer" />
    {on ? <><section className="s-part" aria-label={say("computer_caps")}><h3 className="s-part-t">{say("computer_caps")}</h3><p className="s-means">{say("computer_capsm")}</p>{form.PC_CAPS.map((c) => <Flip key={c.id} on={caps.includes(c.id)} onFlip={() => form.toggleCap(c.id)} label={c.label.replace(/^\P{L}+/u, "")} busy={busy} />)}{caps.includes("shell") || caps.includes("keyboard") ? <p className="s-means s-guard">{say("computer_sharp")}</p> : null}</section>
      <Flip on={f.v.telegramAgentEnabled === true} onFlip={(x) => put("telegramAgentEnabled", x)} label={say("computer_agent")} hint={say("computer_agentm")} busy={busy} />
      {f.v.telegramAgentEnabled === true ? <><Flip on={f.v.telegramAgentAutoShell === true} onFlip={(x) => put("telegramAgentAutoShell", x)} label={say("computer_shell")} hint={say("computer_shellm")} busy={busy} />{f.v.telegramAgentAutoShell === true ? <p className="s-means s-guard">{say("computer_shellwarn")}</p> : null}<Plain field="telegramAgentMaxSteps" /><p className="s-means">{say("computer_stepsm")}</p></> : null}
      {caps.includes("shell") ? <Allowed items={form.shellListVal as readonly string[]} add={form.addShellCommand} take={form.removeShellCommand} label={say("computer_cmds")} means={say("computer_cmdsm")} ph="git status" /> : null}
      {caps.includes("apps") ? <Allowed items={form.appListVal as readonly string[]} add={form.addApp} take={form.removeApp} label={say("computer_apps")} means={say("computer_appsm")} ph="Safari" /> : null}
      {caps.includes("files") ? <><Plain field="telegramFilesRoot" ph="/Users/…" /><p className="s-means">{say("computer_rootm")}</p></> : null}</> : null}</>;
}
