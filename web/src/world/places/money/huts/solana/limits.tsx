"use client";
/**
 * ITS LIMITS: how much, how often, until when. They are read back from the server before they are said to be kept. Whoever
 * may trade real money chooses here whose money it is; nobody else hears a word of it. The box is never ticked for anybody.
 */
import { displaySolanaAmount } from "@/lib/solana-amounts";
import { SOLANA_LIVE_NOT_OPEN, solanaLiveCapsText } from "@/lib/solana-live-caps";
import { OnHill } from "../../../../frame/hill";
import { useNow } from "../../../../frame/now";
import { Art, Fold, Gold, Pegs, Plate, Say, Tick, Why } from "../../../../kit";
import { clock, day, nights } from "../../../../logic/at";
import type { SolanaDesk } from "../../../../logic/useSolanaDesk";
import { useWords } from "../../../../words";
import { Strap } from "../../drawn";
import { Golds, OnDoor } from "../drawn";
import { NoteLine } from "../perps/front";
import { Numbers, type Cap } from "./numbers";
import { short, spanOf, typed } from "./said";
import { Told } from "./told";
import { SOLANA, SOLANA_BACK } from "./words";

export function Limits({ d }: { d: SolanaDesk }) {
  const say = useWords("solana-back", SOLANA_BACK), front = useWords("solana", SOLANA), { nowMs } = useNow(), now = nowMs || Date.now(), b = d.binding!, saved = b.limits, real = b.requestedMode === "live", live = d.mode === "live";
  const ends = saved?.expiresAtMs ?? 0, over = !!saved && ends <= now, today = nights(now, ends) === 0, closed = d.liveClosed && d.liveClosed !== SOLANA_LIVE_NOT_OPEN ? d.liveClosed : null, changed = !d.formMatchesSaved(), when = { day: day(ends, now), time: clock(ends) };
  // Exactly what was read, put back into the fields. Nothing is asked and nothing is sent.
  const undo = () => { if (!saved) return; d.chooseMode(b.requestedMode); d.setPerTrade(displaySolanaAmount(saved.perTradeUsdg)); d.setDaily(displaySolanaAmount(saved.dailyUsdg)); d.setOps(String(saved.maxOpsPerDay)); d.setDrawdown(String(saved.maxDrawdownBps / 100)); if (d.savedDuration !== null) d.setDuration(d.savedDuration); if (saved.perTradeWsol && saved.dailyWsol) { d.setPerTradeSol(displaySolanaAmount(saved.perTradeWsol, 9)); d.setDailySol(displaySolanaAmount(saved.dailyWsol, 9)); } };
  return <>
    <OnDoor real={real}>{front(real ? "plankReal" : "plank")}</OnDoor>
    <OnHill key="limits" label={say("limitsTitle")} title={say("limitsShort")} className="hut hut-permit">
      <span className="hut-lamp" data-lit={saved && !over ? "" : undefined}><Art name={over ? "lanternOut" : "lantern"} size={74} /></span>
      <Say>{!saved ? say("limitsAsk") : over ? front(today ? "overToday" : "over", when) : say(today ? "untilToday" : "until", when)}</Say>
      {d.limitsExpired && <><Why>{front("renewWhy")}</Why><div className="hut-boards"><Plate onPress={d.pressRenew} busy={d.busy}>{say("renew")}</Plate></div></>}
      {closed && <NoteLine art="gate">{closed}</NoteLine>}
      {d.offersLive && <Pegs options={[{ id: "paper", label: say("practice"), hint: say("practiceHint") }, { id: "live", label: say("real"), hint: say("realHint") }]} value={d.mode} onPick={(id) => d.chooseMode(id === "live" ? "live" : "paper")} label={say("mode")} disabled={d.busy} />}
      <Terms d={d} live={live} />
      {live && <Real d={d} />}
      {(changed || !saved || live) && <div className="hut-boards"><Plate onPress={d.pressSaveLimits} busy={d.busy} disabled={d.cannotSaveLimits && !d.busy} why={live && !d.consent ? say("tickFirst") : undefined}>{say(d.offersLive ? "keepMode" : "keep")}</Plate></div>}
      {saved && changed && !d.busy ? <Golds small><Gold small onPress={undo}>{say("undo")}</Gold></Golds> : saved && !over && !changed && <p className="hut-line hut-quiet">{say("kept")}</p>}
      <Told d={d} />
      {d.offersLive && saved && <p className="hut-line">{say(real ? "savedLive" : "savedPaper")}{real && <> <Gold small href="/solana#permission">{front("permission")}</Gold></>}</p>}
      {d.usage && <div className="hut-reach"><Strap share={d.usedShare / 100} /><p className="hut-line">{front("used", { used: short(d.usage.usedRaw, 6) ?? "", limit: short(saved?.dailyUsdg, 6) ?? "", n: d.usage.trades, most: saved?.maxOpsPerDay ?? "" })}</p></div>}
      <Golds><Gold href="/solana">{say("back")}</Gold></Golds>
    </OnHill>
  </>;
}

/** The limits as one sentence. Selling is bounded in SOL as well, but only where the money is real. */
function Terms({ d, live }: { d: SolanaDesk; live: boolean }) {
  const say = useWords("solana-back", SOLANA_BACK), usdg = (t: string) => say("usdg", { n: typed(t) ?? t }), sol = (t: string) => say("sol", { n: typed(t) ?? t });
  const span = (t: string) => { const s = spanOf(t); if (!s) return t; const a = s.days === 1 ? say("dayOne") : say("days", { n: s.days }), b = s.hours === 1 ? say("hour") : say("hours", { n: s.hours }); return !s.days ? b : !s.hours ? a : say("both", { a, b }); };
  const caps: Cap[] = [
    { id: "trade", label: say("capTrade"), text: d.perTrade, set: d.setPerTrade, say: usdg, stops: [5, 10, 25, 50, 100], min: live ? 1 : 0.01, max: 1_000_000, decimals: 2 },
    { id: "perDay", label: say("capDay"), text: d.daily, set: d.setDaily, say: usdg, stops: [25, 50, 100, 250, 500], min: live ? 1 : 0.01, max: 10_000_000, decimals: 2 },
    { id: "ops", label: say("capOps"), text: d.ops, set: d.setOps, say: String, stops: [5, 10, 20, 48, 96], min: 1, max: 96, told: say("between", { least: "1", most: "96" }) },
    { id: "fall", label: say("capFall"), text: d.drawdown, set: d.setDrawdown, say: (t) => `${t}%`, stops: [5, 10, 20, 30, 50], min: 0.01, max: 100, decimals: 2, told: say("fallWho", { n: d.drawdown }) },
    { id: "hours", label: say("capHours"), text: d.duration, set: d.setDuration, say: span, stops: [24, 72, 120, 168], min: 1, max: 168, told: say("hoursWhy") },
    { id: "tradeSol", label: say("capTradeSol"), text: d.perTradeSol, set: d.setPerTradeSol, say: sol, stops: [0.05, 0.1, 0.25, 0.5, 1], min: 0.0001, max: 100_000, decimals: 4 },
    { id: "perDaySol", label: say("capDaySol"), text: d.dailySol, set: d.setDailySol, say: sol, stops: [0.25, 0.5, 1, 2.5, 5], min: 0.0001, max: 1_000_000, decimals: 4 },
  ];
  return <Numbers caps={caps} disabled={d.busy} hint={say("touch")} untyped={say("untyped")}>{(w) => <>{say.with("limitsSay", { trade: w("trade"), perDay: w("perDay"), ops: w("ops"), fall: w("fall"), hours: w("hours") })}{live && <> {say.with("limitsSell", { tradeSol: w("tradeSol"), perDaySol: w("perDaySol") })}</>}</>}</Numbers>;
}
/** What real money means for these numbers, open to be read, and the box. */
function Real({ d }: { d: SolanaDesk }) {
  const say = useWords("solana-back", SOLANA_BACK);
  return <><Fold label={say("fineLive")} open>{d.liveCaps && <p className="hut-line">{say("caps", { caps: solanaLiveCapsText(d.liveCaps) })}</p>}<p className="hut-line">{say("sellBack")}</p><p className="hut-line">{say("least")}</p><p className="hut-line">{say("fallWho", { n: d.drawdown })}</p></Fold>
    <div className="hut-tick"><Tick checked={d.consent} onChange={d.setConsent} disabled={d.busy}>{say("consent")}</Tick></div></>;
}
