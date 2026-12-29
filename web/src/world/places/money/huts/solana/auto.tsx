"use client";
/** TRADING BY ITSELF: a share it keeps in SOL. It is started with a bow and stopped with one touch. Kept is not the same as running: whether somebody carries it out is always said, and why a trade was made is not told, because nobody writes it down. */
import { useEffect, useState } from "react";
import { displaySolanaAmount } from "@/lib/solana-amounts";
import { useOwner } from "../../../../frame/frame";
import { OnHill } from "../../../../frame/hill";
import { Gold, Plate, Say } from "../../../../kit";
import { KnownBow } from "../../../../parts/known-bow";
import { useMyLook } from "../../../../logic/looks";
import { useSolanaAutomation } from "../../../../logic/useSolanaAutomation";
import type { SolanaDesk } from "../../../../logic/useSolanaDesk";
import { useWords } from "../../../../words";
import { Golds, OnDoor } from "../drawn";
import { Numbers, type Cap } from "./numbers";
import { typed } from "./said";
import { Seesaw } from "./seesaw";
import { Told } from "./told";
import { SOLANA, SOLANA_BACK } from "./words";

export function Auto({ d }: { d: SolanaDesk }) {
  const say = useWords("solana-back", SOLANA_BACK), front = useWords("solana", SOLANA), o = useOwner(), mine = useMyLook(o.mineSlug ?? d.binding!.owner, o.account?.session.address ?? null), real = d.binding!.requestedMode === "live", a = useSolanaAutomation({ binding: d.binding!, api: d.api, refresh: d.refresh, workerOnline: d.workerOnline }), s = a.saved, on = s?.enabled === true;
  // Saving reads what stands in the form, so switching it on or off is written there first and sent with the next drawing.
  const [press, setPress] = useState(0); useEffect(() => { if (press) a.save(); }, [press]); // eslint-disable-line react-hooks/exhaustive-deps
  const keep = (enabled: boolean) => { a.setEnabled(enabled); setPress((n) => n + 1); };
  const target = Number(a.target.trim()), share = a.target.trim() && Number.isFinite(target) ? Math.max(0, Math.min(100, target)) : null, seconds = (t: string) => { const n = Number(t); return n === 60 ? say("minute") : Number.isInteger(n / 60) && n > 0 ? say("minutes", { n: n / 60 }) : say("seconds", { n: t }); };
  const back = s ?? { targetSolBps: 5000, rebalanceBps: 500, tradeUsdgRaw: "1000000", intervalSeconds: 60 }, changed = Number(a.target) * 100 !== back.targetSolBps || Number(a.threshold) * 100 !== back.rebalanceBps || a.size.trim() !== displaySolanaAmount(back.tradeUsdgRaw) || Number(a.interval) !== back.intervalSeconds;
  const undo = () => { a.setTarget(String(back.targetSolBps / 100)); a.setThreshold(String(back.rebalanceBps / 100)); a.setSize(displaySolanaAmount(back.tradeUsdgRaw)); a.setInterval(String(back.intervalSeconds)); };
  const caps: Cap[] = [
    { id: "target", label: say("autoTarget"), text: a.target, set: a.setTarget, say: (t) => `${t}%`, stops: [10, 25, 50, 75, 90], min: 0, max: 100, decimals: 2 },
    { id: "threshold", label: say("autoThreshold"), text: a.threshold, set: a.setThreshold, say: (t) => `${t}%`, stops: [2, 5, 10, 20], min: 0.01, max: 100, decimals: 2 },
    { id: "size", label: say("autoSize"), text: a.size, set: a.setSize, say: (t) => say("usdg", { n: typed(t) ?? t }), stops: [1, 5, 10, 25], min: real ? 1 : 0.01, max: 1_000_000, decimals: 2, told: real ? say("autoLeast") : undefined },
    { id: "interval", label: say("autoInterval"), text: a.interval, set: a.setInterval, say: seconds, stops: [30, 60, 300, 900, 3600], min: 30, max: 86_400, told: say("between", { least: say("seconds", { n: 30 }), most: say("minutes", { n: 1440 }) }) },
  ];
  return <>
    <OnDoor real={real}>{front(real ? "plankReal" : "plank")}</OnDoor>
    <OnHill key="auto" label={say("autoTitle")} title={say("autoShort")} className="hut hut-auto">
      <Say>{on ? say(d.workerOnline ? "autoOn" : "autoWaits", { n: String(s!.targetSolBps / 100) }) : say("autoOff")}</Say>
      <Seesaw share={share} live={on && d.workerOnline} left={share === null ? "USDG" : `${Math.round((100 - share) * 100) / 100}% USDG`} right={share === null ? "SOL" : `${share}% SOL`} slug={o.mineSlug ?? d.binding!.owner} look={mine.look ?? undefined} />
      <p className="hut-line" role="status">{say(!on ? "autoRests" : !d.workerOnline ? "autoNobody" : real ? "autoRunsReal" : "autoRuns")}</p>
      <Numbers caps={caps} disabled={a.busy} hint={say("touch")} untyped={say("untyped")}>{(w) => say.with("autoSay", { target: w("target"), threshold: w("threshold"), size: w("size"), interval: w("interval") })}</Numbers>
      {!on ? <KnownBow what="permission" onDraw={() => keep(true)} busy={a.busy} disabled={a.busy}>{say("autoStart")}</KnownBow>
        : <div className="hut-boards">{changed && <Plate onPress={() => keep(true)} busy={a.busy}>{say("autoKeep")}</Plate>}<Plate onPress={() => keep(false)} busy={a.busy}>{say("autoStop")}</Plate></div>}
      {on && changed && !a.busy && <Golds small><Gold small onPress={undo}>{say("autoUndo")}</Gold></Golds>}
      <Told d={a} />
      <p className="hut-line hut-quiet">{say("autoWhat")}{d.offersLive ? ` ${say("autoSwitch")}` : ""}</p>
      <Golds><Gold href="/solana">{say("back")}</Gold></Golds>
    </OnHill>
  </>;
}
