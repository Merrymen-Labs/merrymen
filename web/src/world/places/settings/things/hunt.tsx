"use client";
/**
 * HUNTING NEW COINS WITH REAL MONEY: one bow for all that belongs to it. What it turns on stands above it, and with it
 * the same words that stand at the gate, because it opens the gate too. Setting it up without real money goes through
 * the ribbon like everything else.
 */
import { Spoken } from "../../../words";
import { useState } from "react";
import { liveTradingWords } from "@/lib/live-trading-words";
import { Bow, Fold, Gold } from "../../../kit";
import { useFrame, useOwner } from "../../../frame/frame";
import { useTent } from "../form";
import { lookUp } from "../glide";
import { Alone } from "./alone";

export function Hunt() {
  const { form, f, say, hunt, waits, busy } = useTent(), { wide, calm } = useFrame(), { agentDown, stoppedAgent } = useOwner(), [works, setWorks] = useState(false), [went, setWent] = useState(false), s = f.saved, gate = s.liveTradingEnabled === true, at = s.strategy === "trencher" && gate && s.trencherLiveEnabled === true, w = liveTradingWords(gate, f.hold, s.paperTradingEnabled !== false);
  const go = async () => { if (works) return; setWorks(true); const kept = await hunt(); setWent(kept); setWorks(false); if (kept && !wide) lookUp(calm); };
  // What keeps the agent from trading at all is said before the bow and after it: a hunt that was just switched on doesn't lift it.
  const down = agentDown ? <p className="s-means s-guard">{say(agentDown === "recovery" ? "hunt_recovery" : "hunt_down")}</p> : null;
  return <div className="s-step">
    {at ? <>{f.hold ? <><p className="s-gate-s"><Spoken>{w.state}</Spoken></p><p className="s-means"><Spoken>{w.hint}</Spoken></p></> : f.theirs && !agentDown && !stoppedAgent ? <p className="s-means">{say("hunt_on")}</p> : null}{down}</> : <><ul className="s-list">{(["hunt_1", "hunt_2", "hunt_3", "hunt_4", "hunt_5"] as const).map((k) => <li key={k}>{say(k)}</li>)}</ul>
      {!gate && <p className="s-oath"><strong><Spoken>{w.beforeSave.lead}</Spoken></strong> <Spoken>{w.beforeSave.rest}</Spoken></p>}
      {down}
      <Bow busy={works} disabled={busy || !!waits} why={waits ?? undefined} onDraw={() => void go()}>{works ? say("hunt_working") : say("hunt_bow")}</Bow>
      {f.v.strategy === "trencher" ? (s.strategy === "trencher" ? null : <p className="s-means" role="status">{say("hunt_setup")}</p>) : <p className="s-more"><Gold small busy={busy} onPress={form.prepareTrencher}>{say("hunt_try")}</Gold></p>}</>}
    {(went && agentDown !== "recovery") || (at && !agentDown && !stoppedAgent) ? <p className="s-means" role="status">{say.with("hunt_sign", { v: <Gold small href="/grant#resign">{say("hunt_signV")}</Gold> })}</p> : null}
    <Alone />
    <Fold label={say("hunt_how")}>{(["hunt_h1", "hunt_h2", "hunt_h3", "hunt_h4", "hunt_h5"] as const).map((k) => <p key={k} className="s-means">{say(k)}</p>)}</Fold>
  </div>;
}
