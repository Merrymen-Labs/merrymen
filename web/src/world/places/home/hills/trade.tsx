"use client";
/**
 * ONE TRADE, told whole: what and how much, what it made where that is proven, why, in the words written before it, when to
 * the second, and its proof on the chain. It is the same sentence as at Home, from the same decisions (said.ts).
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { explorerFor, MERRYMEN_TOKEN } from "@merrymen/core";
import type { Pose } from "../../../engine/api";
import { useFrame, useOwner } from "../../../frame/frame";
import { usePose } from "../../../frame/him";
import { OnHill } from "../../../frame/hill";
import { useNow } from "../../../frame/now";
import { useShow } from "../../../frame/show";
import { Address, Gold, Plate, Say, Why } from "../../../kit";
import { amount } from "../../../logic/amount";
import { exactly } from "../../../logic/at";
import type { OwnerTrade } from "../../../logic/owner-feed";
import { coinHref } from "../../../logic/place";
import { REFUSED, refusedKey, remedyFor } from "../../../logic/refusals";
import { poseAfter } from "../../../logic/stoppers";
import { useWords } from "../../../words";
import { short, whenWords } from "../lines";
import { amountOf, told } from "../said";
import { HOME } from "../words";
import { Shut, useAtHome, useBook, useTop } from "./book";
import { listedIn, uncoveredHelp } from "./may-sell";
import { pictureName, stacksOf } from "./one";
import { Picture } from "./picture";
import { Stacks } from "./stacks";
import { whatOf } from "./trades";
import { HILLS } from "./words";

export default function Trade() {
  const book = useBook(), say = useWords("hills", HILLS), { here } = useFrame(); return book === "open" ? <Open key={here.id ?? ""} id={here.id} /> : <Shut book={book} label={say("tradeLabel")} />;
}

function Open({ id }: { id: string | null | undefined }) {
  const say = useWords("hills", HILLS), { feed } = useNow(), found = feed?.trades.find((t) => t.id !== null && String(t.id) === id) ?? null, last = useRef<OwnerTrade | null>(null), top = useTop();
  // Newer ones may push it out of the list while somebody reads it: then it stays as it was last read.
  if (found) last.current = found; const t = found ?? last.current; useAtHome();
  return t ? <Told t={t} /> : <OnHill label={say("tradeLabel")} top={top} className="hl"><Say>{say("gone")}</Say><Why>{say("goneWhy")}</Why><div className="hl-do"><Gold href="/home#trades">{say("tradesLabel")}</Gold></div></OnHill>;
}

type Help = readonly [keyof typeof HOME, string];
const REMEDY: Record<Exclude<NonNullable<ReturnType<typeof remedyFor>>, "coins">, Help> = { permission: ["signNew", "/grant"], ether: ["addEther", "/deposit#ether"], money: ["addMoney", "/deposit"], "turn-on": ["turnOn", "/settings#real-money"] };
/** The permission did not cover it. Whether it is missing on the list too, only the owner's settings know: they are read for this alone, and until then no word stands there that could change under a finger. */
function useUncovered(on: boolean, token: string | null): Help | null {
  const { settings, refreshSettings } = useOwner().chat, asked = useRef(false), [over, setOver] = useState(false);
  useEffect(() => { if (!on || settings !== null) return; if (!asked.current) { asked.current = true; refreshSettings(); } const w = setTimeout(() => setOver(true), 4000); return () => clearTimeout(w); }, [on, settings, refreshSettings]);
  return on && (settings !== null || over) ? uncoveredHelp(token, listedIn(settings)) : null;
}
/** A transaction as the chain counts it. Anything else is not something a chain page can show. */
const HASH = /^0x[0-9a-f]{64}$/i;
const poseOf = (t: OwnerTrade): Pose | null => (t.outcome === "refused" ? poseAfter(t.rule) : t.outcome === "reverted" || t.outcome === "dropped" ? "shrug" : t.outcome === "pending" || t.outcome === "unknown" ? "wait" : null);

function Told({ t }: { t: OwnerTrade }) {
  const say = useWords("hills", HILLS), home = useWords("home", HOME), no = useWords("refused", REFUSED), o = useOwner(), { go } = useFrame(), top = useTop(), { nowMs } = useNow(), show = useShow(), [picture, setPicture] = useState(false);
  const d = told(t), trade = t.op === "trade", came = t.outcome === "landed" || t.outcome === "paper", paid = amountOf(t), name = t.symbol ?? t.name, plain = name ? short(name) : say("aCoin"), coin: ReactNode = t.token && name ? <Gold href={coinHref(t.token)}>{plain}</Gold> : plain, when = whenWords(t.atMs, nowMs, home);
  const what = paid === null ? coin : <>{home.with("of", { usd: amount(paid), coin })}</>;
  const head = !trade ? say(paid === null ? "movedWhen" : "moved", { what: whatOf(t, say), usd: amount(paid), when }) : came && t.side === null ? say.with(t.outcome === "paper" ? "tradedWhatP" : "tradedWhat", { what, when }) : t.outcome === "unknown" ? say.with("unknownYet", { coin }) : home.with(d.head, { what, coin, when });

  // They tell their reason when the page opens, about as long as it takes to read.
  const why = trade ? t.reason : null, [telling, setTelling] = useState(came && !!why); useEffect(() => { if (!telling) return; const s = setTimeout(() => setTelling(false), Math.min(7000, 1400 + (why?.length ?? 0) * 42)); return () => clearTimeout(s); }, [telling, why]);
  usePose(telling ? "talk" : poseOf(t));

  const stacks = useMemo(() => stacksOf(t), [t]), rule = d.refused ? refusedKey(d.rule) : null, remedy = d.refused && trade ? remedyFor(d.rule) : null, uncovered = useUncovered(remedy === "coins", t.token), help = remedy === "coins" ? uncovered : remedy ? REMEDY[remedy] : null, picked = pictureName(t);
  const again = trade && t.key !== null && t.outcome !== "pending" && t.outcome !== "unknown";
  // What became of it, where it did not simply go through.
  const fate = !trade ? null : d.refused ? (rule ? no(rule) : home("noRule")) : t.outcome !== "unknown" && d.why && d.why !== "noReason" ? home(d.why) : null;
  const asked = t.sizeUsdg, cash = t.cashUsdg, sums = !trade ? null : !came || cash === null ? (asked === null ? null : say(t.side === "sell" ? "askedSell" : "askedOnly", { asked: amount(asked) })) : t.side === "sell" ? (asked === null ? say("gotOnly", { got: amount(cash) }) : say("askedGot", { asked: amount(asked), got: amount(cash) })) : t.side === "buy" ? (asked === null ? say("paidOnly", { paid: amount(cash) }) : say("askedPaid", { asked: amount(asked), paid: amount(cash) })) : asked === null ? null : say("askedOnly", { asked: amount(asked) });
  const ask = () => { o.setChatDraft(say(!came ? (d.refused ? "askTurned" : "askOther") : t.side === "sell" ? "askSold" : t.side === "buy" ? "askBought" : "askOther", { coin: plain, when })); go("/agent"); };

  return <OnHill label={say("tradeLabel")} top={top} className="hl hl-one">
    <Say>{head}</Say>
    {fate && <p className="hl-as">{fate}{help ? <> <Gold small href={help[1]}>{home(help[0])}</Gold></> : null}</p>}
    {trade && d.made && <p className="hl-as">{d.made.key === "cost" ? home.with("cost", { more: <b key="m" className="hl-way" data-way={d.made.way}>{home(d.made.way, { usd: amount(d.made.usd) })}</b> }) : home(d.made.key)}</p>}
    {stacks && <Stacks s={stacks} />}
    {trade && (why ? <div className="hl-why-b"><Why lines={9}>“{why}”</Why><p className="hl-as">{say(came ? "before" : "beforeOrder")}</p></div> : came ? <p className="hl-as">{home("noReason")}</p> : null)}
    {trade && <div className="hl-do hl-do-1">{again && <Plate small onPress={() => show.again(t)}>{home("again")}</Plate>}<Gold onPress={ask}>{say("ask")}</Gold>{picked !== null && t.id !== null && <Gold onPress={() => setPicture(true)}>{say("picture")}</Gold>}</div>}
    <div className="hl-proof">
      {sums && <p>{sums}</p>}
      <p>{t.atMs === null ? say("undated") : exactly(t.atMs)}</p>
      {t.hash ? <><Address value={t.hash} label={say("proof")} />{HASH.test(t.hash) && <Gold href={`${explorerFor(o.account?.status.grant?.chainId ?? MERRYMEN_TOKEN.chainId)}/tx/${t.hash}`}>{say("seeIt")}</Gold>}</> : t.outcome === "landed" ? <p>{say("noHash")}</p> : null}
    </div>
    <div className="hl-do"><Gold href="/home#trades">{say("tradesLabel")}</Gold></div>
    {picture && picked !== null && t.id !== null && <Picture tradeId={t.id} name={picked} coin={plain} onClose={() => setPicture(false)} />}
  </OnHill>;
}
