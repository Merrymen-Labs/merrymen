"use client";
/** HOW HE TRADES: each way a slip on the line, his own words for it below, and what two of them need. */
import { isCircleStrategyId } from "@/terminal/strategy";
import { count } from "@/lib/format";
import { Gold, Pegs } from "../../../kit";
import { useTent } from "../form";
import { WAY_WORD, wayOf } from "../tell";

const ORDER = ["trencher", "steady-basket", "llm-strategist", "weekend-gap", "even-keel", "dip-hunter"];
export function Way() {
  const { form, f, put, busy, say } = useTent(), now = wayOf(f.v), k = WAY_WORD[now], { builtin, custom } = form.view.strategies, rank = (s: string) => { const i = ORDER.indexOf(s); return i < 0 ? 99 : i; }, all = [...[...builtin].sort((a, b) => rank(a) - rank(b)), ...custom], here = all.includes(now) ? all : [...all, now];
  const { tier } = form, short = isCircleStrategyId(now) && tier && tier.why !== "sign-in" && !tier.bonusStrategies, n = (x: number | null) => (x === null ? "–" : count(x));
  return <><Pegs options={here.map((id) => { const w = WAY_WORD[id]; return { id, label: w ? say(`w_${w}`) : id, hint: isCircleStrategyId(id) ? say("circle") : undefined }; })} value={now} label={say("way_f")} disabled={busy} onPick={(id) => put("strategy", id)} />
    <p className="s-means">{k ? <><b>{say(`o_${k}`)}.</b> {say(`d_${k}`)}</> : say("d_own")}</p>
    {short ? <p className="s-means s-guard" role="status"><b>{say("circleWont")}</b> {tier.why === "unreadable" ? say("circleUnread") : say("circleHeld", { need: n(tier.needTokens), held: n(tier.tokens) })}</p> : null}
    {now === "trencher" && !(f.saved.trencherLiveEnabled === true && f.saved.liveTradingEnabled === true) ? <p className="s-means">{say.with("hunted", { v: <Gold small href="/settings#coins">{say("huntedV")}</Gold> })}</p> : null}</>;
}
