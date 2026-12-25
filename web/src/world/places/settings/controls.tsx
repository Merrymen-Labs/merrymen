"use client";
/**
 * WHAT CHANGES A SETTING. Figures are measured on the arrow, yes and no is a plank that turns over, one of a few hangs on
 * pegs. They put the new value into the form and nothing else: the ribbon keeps it.
 */
import { useMemo, type ReactNode } from "react";
import { RISK_PROFILES, type RiskLevel } from "@merrymen/core";
import { Arrow, Flip, Gold, Pegs, Quill } from "../../kit";
import { figureText, keptOf, notchText, shownOf } from "./figures";
import { useTent } from "./form";
import { unreadable } from "./keep";
import { isWay, levelChanges, WAYS } from "./reads";
import { lineOf, type LineId } from "./table";
import { wayOf } from "./tell";
import type { Word } from "./words";

/** A figure: pulled along the arrow, or written beside it. Its zero, where zero means something of its own, is a word. */
export function Measure({ id }: { id: LineId }) {
  const { form, f, put, busy, say } = useTent(), l = lineOf(id), fig = l.figure!, key = l.keys[0]!, stops = useMemo(() => fig.stops.filter((s) => s > 0), [fig]), kept = Number(f.v[key] ?? 0), bad = key in form.numError, way = wayOf(f.v);
  return <div className="s-measure"><Arrow value={bad ? null : shownOf(fig, kept)} stops={stops} label={say(`${id}_n` as Word)} min={fig.min} max={fig.max} decimals={fig.decimals ?? 2} other disabled={busy} format={(n) => notchText(fig, n, say)} onChange={(v) => (v === null ? unreadable(form, key, say("badFigure")) : put(key, keptOf(fig, v)))} />
    {fig.unit === "sec" || fig.unit === "min" ? <p className="s-means s-unit">{say(fig.unit === "sec" ? "inSec" : "inMin")}</p> : null}
    {fig.zero && <p className="s-zero"><Gold current={!bad && kept === 0} onPress={() => put(key, 0)} busy={busy}>{figureText(fig, 0, say)}</Gold></p>}{id === "profit" && isWay(way) && WAYS[way].sells === "up" ? <p className="s-means s-zeros">{say("profit_only")}</p> : ZERO[id] && kept === 0 ? <p className="s-means s-zeros">{say(ZERO[id]!)}</p> : null}</div>;
}
/** What a zero does where that is easily missed. */
const ZERO: Partial<Record<LineId, Word>> = { profit: "profit_m", impact: "impact_m", scoutall: "scout_zero", launchsize: "launches_zero" };

/** Yes and no. */
export function Turn({ id, hint, why, off }: { id: LineId; hint?: ReactNode; off?: boolean; why?: ReactNode }) { const { f, put, busy, say } = useTent(), key = lineOf(id).keys[0]!; return <Flip on={f.v[key] === true} onFlip={(on) => put(key, on)} label={say(`${id}_l` as Word)} hint={hint} disabled={busy || off} why={off ? why : undefined} />; }

/** One of a few. */
export function OneOf({ id, value, options, onPick }: { id: LineId; value: string; options: readonly { id: string; label: ReactNode; hint?: ReactNode; disabled?: boolean; why?: ReactNode }[]; onPick?: (id: string) => void }) { const { put, busy, say } = useTent(), list = useMemo(() => [...options], [options.map((o) => `${o.id}${String(o.label)}${String(o.hint)}`).join()]); return <Pegs options={list} value={value} label={say(`${id}_n` as Word)} disabled={busy} onPick={onPick ?? ((v) => put(lineOf(id).keys[0]!, v))} />; }

/** An address of a contract, or nothing: the default is then used. */
export function ContractLine({ id }: { id: LineId }) { const { form, f, put, busy, say } = useTent(), key = lineOf(id).keys[0]!, text = String((form.draft as Record<string, unknown>)[key] ?? f.v[key] ?? ""), wrong = text !== "" && !/^0x[0-9a-fA-F]{40}$/.test(text.trim()); return <Quill value={text} onChange={(t) => put(key, t.trim())} label={say(`${id}_n` as Word)} quiet placeholder={say("address_ph")} max={42} autoComplete="off" disabled={busy} error={wrong ? say("address_bad") : undefined} />; }

/** How bold he is: one of three belts, or none of them when somebody set the six by hand. */
export function Level() {
  const { f, put, busy, say } = useTent(), way = wayOf(f.v), moves = levelChanges(way), now = levelNow(f.v), all = useMemo(() => (["careful", "balanced", "bold"] as const).map((id) => ({ id, label: say(`level_p${id}`) })), [say]);
  return <><Pegs options={all} value={now} label={say("level_n")} disabled={busy} onPick={(id) => { const to = RISK_PROFILES[id as RiskLevel].settings as unknown as Record<string, number>; for (const [key, v] of Object.entries(to)) put(key, v); }} />
    {!now && <p className="s-means">{say("level_s").replace("{v}", say("level_hand"))}</p>}<p className="s-means">{moves.length <= 2 ? say("level_only") : say("level_m")}</p><p className="s-means">{say("level_two")}</p></>;
}
export function levelNow(v: Readonly<Record<string, unknown>>): RiskLevel | null { for (const id of ["careful", "balanced", "bold"] as const) { const to = RISK_PROFILES[id].settings as unknown as Record<string, number>; if (Object.entries(to).every(([k, n]) => Number(v[k]) === n)) return id; } return null; }

