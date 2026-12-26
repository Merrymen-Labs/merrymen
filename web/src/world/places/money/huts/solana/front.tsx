"use client";
/** THE FRONT OF THE SOLANA HUT: what is in it, the ford where it is bought and sold, how far it may still go, and the ways on. */
import { useFrame, useOwner } from "../../../../frame/frame";
import { OnHill } from "../../../../frame/hill";
import { useNow } from "../../../../frame/now";
import { Art, Fold, Gold, Address, Row, Rows, Say, type ArtName } from "../../../../kit";
import { SOLANA_LIVE_NOT_OPEN } from "@/lib/solana-live-caps";
import { clock, day, nights } from "../../../../logic/at";
import { useMyLook } from "../../../../logic/looks";
import { WSOL, type SolanaDesk } from "../../../../logic/useSolanaDesk";
import type { SolanaOwnerActionsState } from "../../../../logic/useSolanaOwnerActions";
import { useWords } from "../../../../words";
import { Strap } from "../../drawn";
import { Golds, OnDoor } from "../drawn";
import { NoteLine } from "../perps/front";
import { standAt } from "../stands";
import { Others } from "./others";
import { result, short } from "./said";
import { Trade } from "./trade";
import { SOLANA } from "./words";

export function Front({ d, owner }: { d: SolanaDesk; owner: SolanaOwnerActionsState | null }) {
  const say = useWords("solana", SOLANA), o = useOwner(), mine = useMyLook(o.mineSlug ?? d.binding!.owner, o.account?.session.address ?? null), b = d.binding!, real = b.requestedMode === "live", old = !d.sameWallet;
  return <>
    <OnDoor real={real}>{say(real ? "plankReal" : "plank")}</OnDoor>
    <OnHill key="front" label={say("title")} top={standAt(useFrame(), 246)} className="hut hut-front">
      {real && <Alarms d={d} owner={owner} />}
      <Holds d={d} real={real} />
      <Trade d={d} slug={o.mineSlug ?? b.owner} look={mine.look ?? undefined} />
      <Brought d={d} />
      <Others d={d} />
      <Reach d={d} real={real} />
      <Golds><Gold href="/solana#trades">{say("trades")}</Gold><Gold href="/solana#limits">{say("limits")}</Gold><Gold href="/solana#auto">{say("auto")}</Gold></Golds>
      {real && <div className="hut-more"><Rows label={say("ways")}><Way art="gate" title={say("permission")} under={say("permissionUnder")} href="/solana#permission" /><Way art="chest" title={say("deposit")} under={say("depositUnder")} href="/solana#deposit" />{d.recoveryCard && <Way art="key" title={say("key")} under={say("keyUnder")} href="/solana#key" />}</Rows></div>}
      <Fold label={say("wallet")} open={old}><p className="hut-line">{say("walletWhose")} {say(old ? "walletNot" : "walletOk")}</p><Address value={b.owner} label={say("wallet")} /><Golds small><Gold small href={`https://solscan.io/account/${encodeURIComponent(b.owner)}`}>{say("lookUp")}</Gold></Golds></Fold>
      <Golds quiet>{!d.busy && <Gold small onPress={d.pressRefresh}>{say("again")}</Gold>}<Gold small href="/solana#out">{say("out")}</Gold></Golds>
    </OnHill>
  </>;
}
export const Way = ({ art, title, under, href }: { art: ArtName; title: string; under: string; href: string }) => <Row art={<Art name={art} size={38} />} title={title} under={under} href={href} />;

/** What is in it: two sums, and each of them can be touched. The coins stand for themselves; nothing is added up, for no price of the whole was asked. */
function Holds({ d, real }: { d: SolanaDesk; real: boolean }) {
  const say = useWords("solana", SOLANA), cash = real ? d.live?.balances?.cashUsdg : d.book?.cashRaw, lot = real ? d.live?.balances?.wsolRaw : d.status?.runtime?.paper ? d.book?.positions.find((p) => p.mint === WSOL)?.amountRaw ?? "0" : undefined, usdg = short(cash, 6), sol = short(lot, 9);
  if (usdg === null || sol === null) return <><Say>{say("balanceUnread")}</Say>{real && d.live && !d.live.session && <p className="hut-line">{say("vaultMaybe")}</p>}</>;
  const dollars = say("usdg", { n: usdg }), coins = say("sol", { n: sol }), one = <Gold onPress={() => d.chooseSide("buy")} label={say("spend", { what: dollars })}>{dollars}</Gold>, two = <Gold onPress={() => d.sellAll(lot!)} label={say("all", { what: coins })}>{coins}</Gold>, has = (raw: string | undefined) => !!raw && !/^0*$/.test(raw);
  return <Say>{has(cash) && has(lot) ? say.with("holds", { usdg: one, sol: two }) : has(cash) ? say.with("holdsOne", { one }) : has(lot) ? say.with("holdsOne", { one: two }) : say("holdsNone")}</Say>;
}
/** What it began with, and what its closed trades came to. Never a sum of the whole: nobody asked for the price of what is still in it. */
function Brought({ d }: { d: SolanaDesk }) {
  const say = useWords("solana", SOLANA), began = d.book ? short(d.book.initialCashRaw, 6) : null, r = d.book ? result(d.book.realizedPnlRaw) : null; if (began === null) return null;
  return <p className="hut-line hut-quiet hut-brought">{say("began", { n: began })}{r && r.way !== "even" && ` ${say(r.way === "up" ? "made" : "lost", { n: r.n })}`}</p>;
}

/** How far it may still go: the belt that our own service counts, the days the limits last, and whether it trades by itself. */
function Reach({ d, real }: { d: SolanaDesk; real: boolean }) {
  const say = useWords("solana", SOLANA), { nowMs } = useNow(), now = nowMs || Date.now(), lim = d.binding!.limits, s = d.binding!.strategy; if (!lim) return null;
  const ends = lim.expiresAtMs, over = ends <= now, today = nights(now, ends) === 0, soon = !over && ends - now < 2 * 86_400_000, limit = short(lim.dailyUsdg, 6) ?? "", most = lim.maxOpsPerDay;
  return <div className="hut-reach">
    {!real && closedSaid(d) && <NoteLine art="gate">{closedSaid(d)}</NoteLine>}
    {d.usage && <Strap share={d.usedShare / 100} />}
    {real ? <p className="hut-line">{say("atMost", { limit, most })}</p> : <p className="hut-line">{d.usage ? say("used", { used: short(d.usage.usedRaw, 6) ?? "", limit, n: d.usage.trades, most }) : say("usedUnread", { limit, most })}</p>}
    {(real || !over) && <div className="hut-ends"><Art name={over ? "lanternOut" : "lantern"} size={46} /><p className="hut-line">{over ? say(today ? "overToday" : "over", { day: day(ends, now), time: clock(ends) }) : say(today ? "untilToday" : "until", { day: day(ends, now), time: clock(ends) })}
      {!real && soon && <> <Gold onPress={d.pressRenew} busy={d.busy} label={`${say("renew")}. ${say("renewWhy")}`}>{say("renew")}</Gold></>}</p></div>}
    <div className="hut-ends"><Art name="again" size={40} /><p className="hut-line">{s?.enabled ? d.workerOnline ? <>{say("autoOn")} {say("autoOnWhy", { n: String(s.targetSolBps / 100) })}</> : say("autoWaits") : say("autoOff")}</p></div>
  </div>;
}

/** Why buying with real money is closed for this account, where it once was open. Whoever was never offered it hears nothing. */
const closedSaid = (d: SolanaDesk) => (d.liveClosed && d.liveClosed !== SOLANA_LIVE_NOT_OPEN ? d.liveClosed : null);
/** Real money, and something is not as it should be: every sentence the server has about it, before anything else, and none of them twice. */
function Alarms({ d, owner }: { d: SolanaDesk; owner: SolanaOwnerActionsState | null }) {
  const say = useWords("solana", SOLANA), live = d.live; if (!live) return null; const closed = closedSaid(d);
  const all = [...(closed && !live.blockers.includes(closed) ? [closed] : []), ...live.blockers].map((t) => ({ t, art: "gate" as ArtName })).concat((live.warnings ?? []).map((t) => ({ t, art: "warning" as ArtName })));
  return <>
    {(owner?.pending || owner?.anyServerPending) && <NoteLine art="again">{say("onItsWay")} <Gold small href="/solana#out">{say("seeWhere")}</Gold></NoteLine>}
    {d.registration && <NoteLine art="again">{say("onItsWay")} <Gold small href="/solana#permission">{say("seeWhere")}</Gold></NoteLine>}
    {all.slice(0, 2).map(({ t, art }) => <NoteLine key={t} art={art}>{t}</NoteLine>)}
    {(all.length > 2 || d.review) && <Golds small><Gold small href="/solana#permission">{say("permission")}</Gold></Golds>}
  </>;
}
