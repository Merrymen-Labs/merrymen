"use client";
/**
 * YOUR $MERRYMEN. How many we count and where, then an oak with what they give today, and he sits as high as you stand.
 * Whoever keeps them in another wallet proves it with a signature that moves nothing. The one word about its price is that nobody promises any.
 */
import { useEffect, useState } from "react";
import { MERRYMEN_TOKEN } from "@merrymen/core";
import { energyRemedies } from "@/terminal/energy-view";
import { isCircleStrategyId } from "@/terminal/strategy";
import { loadTier } from "@/terminal/tier";
import type { TierView } from "@/app/api/tier/route";
import { count } from "@/lib/format";
import { useFrame, useOwner } from "../../frame/frame";
import { OnHill } from "../../frame/hill";
import { Address, Fold, Gold, Mist, Plate, Say, Trouble, Why } from "../../kit";
import { useMyLook } from "../../logic/looks";
import { useHolderLink } from "../../logic/useHolderLink";
import { useWords } from "../../words";
import { Boards, Golds, useAgentName, useFromTop } from "./bits";
import { Holder } from "./holder";
import { LEVELS, levelOf, Oak } from "./oak";
import { MONEY } from "./words";

const many = (n: number) => count(Math.floor(n));
/** `from`: the page they came from, where Back goes. */
export function Token({ from, open }: { from: "/money" | "/you"; open: string | null }) {
  const say = useWords("money", MONEY), { here } = useFrame(), h = useHolderLink(), [tier, setTier] = useState<TierView | null>(null), [turn, setTurn] = useState(0), other = open === "other-wallet"; useFromTop(here.open ?? "");
  useEffect(() => { let on = true; void loadTier().then((t) => { if (on) setTier(t); }); return () => { on = false; }; }, [turn]);
  // A wallet that was linked or let go counts from then on, so it is counted again. While one is only being signed for, nothing changed yet.
  useEffect(() => { if (h.note && h.phase === "name") setTurn((n) => n + 1); }, [h.note, h.phase]);
  return <OnHill label={say("token")} className="mny">{other ? <Holder h={h} back={`${from}#merrymen`} own={tier?.source === "settings"} /> : <Count tier={tier} h={h} from={from} onAgain={() => { setTier(null); setTurn((n) => n + 1); }} />}</OnHill>;
}

function Count({ tier: t, h, from, onAgain }: { tier: TierView | null; h: ReturnType<typeof useHolderLink>; from: "/money" | "/you"; onAgain: () => void }) {
  const say = useWords("money", MONEY), o = useOwner(), name = useAgentName(), slug = o.mine?.slug ?? o.mineSlug ?? o.stoppedAgent?.slug ?? null, { look } = useMyLook(slug, o.account?.session.address ?? null), own = o.account?.session.hosted === false;
  const back = <Golds><Gold href={from}>{say("back")}</Gold></Golds>, tree = (at: number | null) => <><p className="mny-sub">{say("tkToday")}</p><Oak at={at} thinks={!!t?.energyGate} face={{ slug, look: look ?? undefined }} /><Why quiet>{say("tkOnly")}</Why><Later /></>;
  if (!t) return <><Mist>{say("reading")}</Mist>{back}</>;
  if (t.why === "sign-in") return <><Say>{say("tkOut")}</Say><Boards><Plate href="/you">{say("signIn")}</Plate></Boards>{tree(null)}{back}</>;
  if (t.why === "unreadable") return <><Trouble onRetry={onAgain} retry={say("retry")}>{say("tkUnread")} {say("tkUnreadWhy")}</Trouble>{tree(null)}<Other h={h} own={own} from={from} />{back}</>;
  const parts = [t.holderTokens !== null && t.source ? { what: say(t.source === "linked" ? "tkLinked" : t.source === "settings" ? "tkFile" : "tkLogin"), n: t.holderTokens } : null, t.agentTokens !== null ? { what: say("tkAgent", { name }), n: t.agentTokens } : null].filter((p) => p !== null);
  return <><Say>{t.tokens === null ? say("tkNobody") : t.tokens < 1 ? say(t.holderTokens === null ? "tkNoneHere" : "tkNone") : say("tkHave", { n: many(t.tokens) })}</Say>
    {parts.length > 0 && <ul className="mny-goes mny-counted">{parts.map((p) => <li key={p.what}><span>{p.what}</span><b>{many(p.n)}</b></li>)}</ul>}
    {h.reads === "none" && <Why>{say("tkBack")}</Why>}{t.tokens !== null && !t.bonusStrategies && isCircleStrategyId(o.mine?.glance.id ?? "") && <Helps have={Math.floor(t.tokens)} need={t.needTokens} />}{tree(t.tokens === null ? null : levelOf(t.tokens))}<Other h={h} own={own} from={from} />{back}</>;
}
/** Whoever chose a way of trading that needs them was sent here to see how: how many are missing, and where they count. Nobody else is told that any are missing. */
function Helps({ have, need }: { have: number; need: number }) {
  const say = useWords("money", MONEY), o = useOwner(), grant = o.account?.status.grant ?? null, there = energyRemedies(o.account?.status.energy, grant?.chainId).sendToAgent;
  return <><p className="mny-sub">{say("egHelps")}</p><Why>{say("egNeed", { full: many(need) })} {say("egHave", { n: many(have), short: many(need - have) })}</Why>
    {grant && there ? <div className="mny-to"><Address value={grant.smartAccount} label={say("egTo")} /></div> : <Why>{say(grant ? "egElsewhere" : "egKeep")}</Why>}</>;
}
/** The way to count another wallet. On one's own machine it stands in a file, and nobody has to prove anything. */
function Other({ h, own, from }: { h: ReturnType<typeof useHolderLink>; own: boolean; from: string }) {
  const say = useWords("money", MONEY); if (own) return <Why quiet>{say("tkOwn")}</Why>;
  return <><p className="mny-side"><Gold href={`${from}#other-wallet`}>{say(h.linked ? "tkLinkedGo" : "tkOther")}</Gold></p>{h.note && h.phase === "name" && <p className="mny-told" role="status">{h.note}</p>}</>;
}
function Later() {
  const say = useWords("money", MONEY), off = LEVELS.filter((l) => l.feeDiscountBps > 0).map((l) => `${l.feeDiscountBps / 100}%`);
  return <div className="mny-fold"><Fold label={say("tkLater")}><p>{say("tkLaterFee", { a: off[0] ?? "", b: off[1] ?? "", c: off[2] ?? "" })}</p><p>{say("tkLaterVoice")}</p><p><Gold small href={`/t/${MERRYMEN_TOKEN.address.toLowerCase()}`}>{say("tkCoin")}</Gold></p></Fold></div>;
}
