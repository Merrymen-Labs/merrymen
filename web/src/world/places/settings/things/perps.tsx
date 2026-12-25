"use client";
/**
 * THE RULES OF THE PERPS HUT. They belong to a wallet of their own, so they are read and kept by themselves: keeping a
 * rule never opens the door for new trades, and that door has its own plank.
 */
import { useState } from "react";
import { LIGHTER_MARKETS_V1, PERPS_NUM_BOUNDS, SETTINGS_DEFAULTS } from "@merrymen/core";
import { Arrow, Art, Flip, Gold, Pegs, Plate, Ribbon, Trouble, type ArtName } from "../../../kit";
import { FIELDS, usePerpsSettings, type NumericKey } from "../../../logic/usePerpsSettings";
import { money, percent, type Speak } from "../figures";
import { Head } from "../line";
import type { Word } from "../words";

const RULES: Record<NumericKey, { art: ArtName; stops: readonly number[]; unit: "times" | "usd" | "count" | "pct" | "bps" }> = {
  perpsMaxLeverage: { art: "bow", stops: [1, 2, 3, 4, 5, 10], unit: "times" }, perpsPerTradeUsdg: { art: "dollar", stops: [10, 25, 50, 100, 250, 1000], unit: "usd" }, perpsMaxOpenNotionalUsdg: { art: "sack", stops: [50, 100, 250, 1000, 5000], unit: "usd" }, perpsMaxCollateralUsdg: { art: "chest", stops: [25, 50, 100, 250, 1000], unit: "usd" },
  perpsMaxOpensPerDay: { art: "arrow", stops: [1, 3, 6, 12, 24], unit: "count" }, perpsStopLossPct: { art: "net", stops: [1, 2, 3, 5, 10, 25], unit: "pct" }, perpsTakeProfitPct: { art: "target", stops: [0, 3, 5, 10, 25, 50], unit: "pct" }, perpsLiqBufferPct: { art: "wall", stops: [1, 3, 5, 10, 25], unit: "pct" }, perpsMaxSlippageBps: { art: "glass", stops: [10, 25, 50, 100, 300], unit: "bps" }, perpsStopSlipBps: { art: "stone", stops: [50, 100, 200, 300, 450], unit: "bps" },
};
type Got = ReturnType<typeof usePerpsSettings>;
export function PerpsRules({ say, offered }: { say: Speak; offered: boolean }) {
  const s = usePerpsSettings({ offered }), { ours, busy } = s, head = (word: Word, gold: Word) => <Head word={word} golds={{ v: { text: say(gold), line: "perps", href: "/perps" } }} say={say} />;
  const how = !ours ? (s.accountError || (s.account && !s.signedOut && s.message) ? "U" : "H") : s.account?.status.exists === false ? "None" : ours.values.perpsEnabled === true ? "1" : "0";
  return <>{head(`perps_s${how}`, `perps_v${how}`)}<div className="s-body"><Rules s={s} say={say} offered={offered} /></div></>;
}
function Rules({ s, say, offered }: { s: Got; say: Speak; offered: boolean }) {
  const { ours, busy } = s; if (s.accountError) return <Trouble onRetry={s.reload} busy={busy} retry={say("again")}>{s.accountError}</Trouble>; if (s.signedOut) return <p className="s-means">{say("perps_signin")}</p>;
  // Not offered here and not read: the door can be shut all the same, and why they were not read stands beside it, never in its place.
  const off = s.offOnly ? <><p className="s-means">{say("perps_offOnly")}</p><Plate onPress={() => void s.save(false)} busy={busy}>{say("perps_close")}</Plate></> : null;
  if (!ours) return s.account && s.message ? <><Trouble onRetry={s.reload} busy={busy} retry={say("again")}>{s.message}</Trouble>{off}</> : off ?? <p className="s-means" role="status">{say("reading")}</p>;
  const v = ours.values, on = v.perpsEnabled === true, kept = (k: NumericKey) => Number(v[k] ?? SETTINGS_DEFAULTS[k]), keptMarkets = [...(v.perpsMarkets ?? SETTINGS_DEFAULTS.perpsMarkets)].sort().join(), figures = FIELDS.filter(([k]) => s.text[k] !== undefined && Number(s.text[k]) !== kept(k)).length, dirty = figures + ([...s.markets].sort().join() !== keptMarkets ? 1 : 0) + (s.driver !== (v.perpsDriver ?? SETTINGS_DEFAULTS.perpsDriver) ? 1 : 0), odd = !["perp-trend", "manual"].includes(s.driver);
  return <div className="s-step">
    <Flip on={on} onFlip={(to) => void s.save(to)} busy={busy} disabled={!on && !offered} why={offered ? undefined : say("perps_out")} label={say("perps_l")} hint={say("perps_lh")} />
    {offered ? null : <p className="s-means s-guard">{say("perps_disabled")}</p>}
    <Pegs shown label={say("perps_driver")} disabled={busy || !offered} value={s.driver} options={[{ id: "perp-trend", label: say("perps_trend") }, { id: "manual", label: say("perps_manual"), hint: say("perps_manualh") }, ...(odd ? [{ id: s.driver, label: s.driver, disabled: true, why: say("perps_odd") }] : [])]} onPick={s.setDriver} />
    <section className="s-part" aria-label={say("perps_markets")}><h3 className="s-part-t">{say("perps_markets")}</h3><p className="s-tongues">{LIGHTER_MARKETS_V1.map((m) => <Gold key={m.key} busy={busy || !offered} current={s.markets.includes(m.key)} onPress={() => s.toggleMarket(m.key, !s.markets.includes(m.key))} label={say(s.markets.includes(m.key) ? "perps_marketOut" : "perps_marketIn", { market: m.key })}>{m.key}</Gold>)}</p>{s.markets.length ? null : <p className="s-means s-guard">{say("perps_noMarket")}</p>}</section>
    <div className="s-lines">{FIELDS.map(([k]) => <Rule key={k} k={k} s={s} kept={kept(k)} say={say} off={busy || !offered} />)}</div>
    {dirty ? <div className="s-own"><Ribbon count={dirty} state={busy ? "saving" : "open"} onKeep={() => void s.save()} onUndo={s.reload} /></div> : null}
    {s.message ? <p className="s-means" role="status">{s.message}</p> : null}<p className="s-means">{say("perps_never")}</p><Plate small href="/perps">{say("perps_go")}</Plate>
  </div>;
}
function Rule({ k, s, kept, say, off }: { k: NumericKey; s: Got; kept: number; say: Speak; off: boolean }) {
  const [open, setOpen] = useState(false), r = RULES[k], b = PERPS_NUM_BOUNDS[k], now = s.text[k] === undefined ? kept : Number(s.text[k]), as = (n: number) => (r.unit === "usd" ? money(n, say) : r.unit === "pct" ? (n === 0 ? say("perps_none") : percent(n, say)) : r.unit === "bps" ? percent(n / 100, say) : r.unit === "times" ? `${n}×` : String(n));
  return <div className={`s-line${open ? " is-open" : ""}${now !== kept ? " is-new" : ""}`}><span className="s-line-a" aria-hidden="true"><Art name={r.art} size={34} /></span><div className="s-line-b"><p className="s-line-t">{say.with(`pp_${k}` as Word, { v: <Gold onPress={() => setOpen(!open)} expanded={open} controls={`s-p-${k}`}>{as(now)}</Gold> })}</p>
    {open && <div className="s-under" id={`s-p-${k}`}><div className="s-under-in"><Arrow value={now} stops={[...r.stops]} min={b.min} max={b.max} decimals={b.decimals} other disabled={off} label={say(`pp_${k}` as Word, { v: "" })} format={as} onChange={(n) => { if (n !== null) s.typeField(k, String(n)); }} /></div></div>}</div></div>;
}
