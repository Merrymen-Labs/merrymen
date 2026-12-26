"use client";
/**
 * WHO CAN TALK TO HIM: every assistant the owner let in, what it may do, when it was last here, and one touch to put it
 * out again. That works on its next question. Unread is never "nobody".
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Art, Gold, Plate, Trouble, YesCard } from "../../../kit";
import { useNow } from "../../../frame/now";
import { when } from "../../../logic/at";
import { useTent } from "../form";
import { Head } from "../line";
import type { First } from "../tell";

export interface App { id: string; kind: "oauth" | "personal"; clientName: string | null; clientHost: string | null; scopes: { id: string; title: string; level: string }[]; createdAt: number; lastUsedAt: number | null; recent: { action: string; outcome: string; at: number }[] }
export type Apps = { kind: "reading" } | { kind: "unread" } | { kind: "none" } | { kind: "ended" } | { kind: "read"; list: App[] };

/** The apps, and putting one out. The server's own answer is shown afterwards, never what was hoped. */
export function useApps(on: boolean) {
  const [apps, setApps] = useState<Apps>({ kind: "reading" }), [busy, setBusy] = useState<string | null>(null), [bad, setBad] = useState<string | null>(null), here = useRef(true), turn = useRef(0);
  const read = useCallback(async () => {
    const mine = ++turn.current; try {
      const r = await fetch("/api/mcp/connections", { cache: "no-store", credentials: "same-origin", signal: AbortSignal.timeout(20_000) }), b = r.ok ? ((await r.json()) as { connections?: unknown }) : null; if (!here.current || mine !== turn.current) return;
      setApps(r.status === 401 ? { kind: "ended" } : r.status === 404 ? { kind: "none" } : b && Array.isArray(b.connections) ? { kind: "read", list: b.connections as App[] } : { kind: "unread" });
    } catch { if (here.current && mine === turn.current) setApps({ kind: "unread" }); }
  }, []);
  useEffect(() => { here.current = true; if (on) void read(); return () => { here.current = false; }; }, [on, read]);
  const takeBack = async (id: string): Promise<boolean> => {
    if (busy) return false; setBusy(id); setBad(null); let ok = false; try { const r = await fetch("/api/mcp/connections", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "revoke", id }), cache: "no-store", credentials: "same-origin", signal: AbortSignal.timeout(20_000) }); ok = r.ok; if (!ok) { const b = (await r.json().catch(() => ({}))) as { error_description?: unknown }; if (here.current) setBad(r.status === 401 ? "" : typeof b.error_description === "string" ? b.error_description : ""); } } catch { if (here.current) setBad(""); }
    if (here.current) { await read(); setBusy(null); } return ok;
  };
  return { apps, read, busy, bad, takeBack };
}

export const appName = (a: App, say: ReturnType<typeof useTent>["say"]) => a.clientName || a.clientHost || say(a.kind === "personal" ? "apps_token" : "apps_unknown");
/** His sentence about them, and the keys themselves below it. */
export function AppsPart({ on }: { on: boolean }) {
  const { say } = useTent(), state = useApps(on), a = state.apps, n = a.kind === "read" ? a.list.length : 0, one: First = { word: a.kind === "reading" ? "apps_sR" : a.kind === "read" || a.kind === "none" ? (n ? "apps_s1" : "apps_s0") : "apps_sU", golds: { v: { text: a.kind === "reading" ? say("apps_vR") : a.kind === "read" || a.kind === "none" ? (n === 0 ? say("apps_v0") : n === 1 ? appName((a as { list: App[] }).list[0]!, say) : say("apps_vN", { n })) : say("apps_vU"), line: "apps" } } };
  return <><Head {...one} say={say} /><div className="s-body"><AppsBody state={state} /></div></>;
}
export function AppsBody({ state }: { state: ReturnType<typeof useApps> }) {
  const { say } = useTent(), { nowMs } = useNow(), { apps, read, busy, bad, takeBack } = state, [asks, setAsks] = useState<string | null>(null); if (apps.kind === "reading") return <p className="s-means" role="status">{say("reading")}</p>;
  if (apps.kind === "unread") return <Trouble onRetry={() => void read()} retry={say("again")}>{say("apps_unread")}</Trouble>; if (apps.kind === "ended") return <p className="s-means">{say("apps_ended")}</p>; if (apps.kind === "none") return <p className="s-means">{say("apps_off")}</p>;
  const name = (a: App) => appName(a, say);
  return <div className="s-apps">{apps.list.map((a) => <article key={a.id} className="s-app" aria-label={name(a)}><span className="s-app-k" aria-hidden="true"><Art name="key" size={46} /></span><div>
      <p className="s-app-n"><b translate="no">{name(a)}</b>{a.clientHost && a.clientName ? <span className="s-addr"> {a.clientHost}</span> : null}</p>
      <p className="s-means">{say("apps_may", { list: a.scopes.map((s) => s.title).join(say("comma")) || say("apps_nothing") })}</p><p className="s-means">{a.lastUsedAt ? say("apps_used", { when: when(a.lastUsedAt * 1000, nowMs) }) : say("apps_never")}</p>
      {asks === a.id ? <YesCard title={say("apps_backQ", { name: name(a) })} lines={[say("apps_backWhy")]} yes={busy === a.id ? say("apps_busy") : say("apps_backYes")} no={say("apps_backNo")} onYes={() => { void takeBack(a.id).then((ok) => { if (ok) setAsks(null); }); }} onNo={() => setAsks(null)} busy={busy === a.id} /> : <Gold small onPress={() => setAsks(a.id)} busy={busy !== null} label={say("apps_backQ", { name: name(a) })}>{say("apps_back")}</Gold>}</div></article>)}
    {bad !== null ? <p className="s-means s-guard" role="alert">{bad || say("apps_stays")}</p> : null}
    {apps.list.length === 0 ? <><p className="s-means">{say("apps_none")}</p><Plate href="/connect/mcp">{say("connect_go")}</Plate></> : <p className="s-more"><Gold small href="/connect/apps">{say("apps_all")}</Gold></p>}
  </div>;
}
