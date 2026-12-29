"use client";
/** THE LAST TRADES, newest first, on one path. An amount stands there only where it is known. With real money it is what was asked for, and only the chain's word makes it a trade. */
import { Fragment } from "react";
import { useOwner } from "../../../../frame/frame";
import { OnHill } from "../../../../frame/hill";
import { useNow } from "../../../../frame/now";
import { Art, Face, Gold, Row, Rows, Say, Why } from "../../../../kit";
import { clock, day, nights } from "../../../../logic/at";
import { useMyLook } from "../../../../logic/looks";
import type { SolanaDesk } from "../../../../logic/useSolanaDesk";
import { useWords } from "../../../../words";
import { CoinFace } from "../../coins";
import { Golds, OnDoor } from "../drawn";
import { byDay, nameOfMint, toldOf, type Leg, type Told } from "./said";
import { SOLANA, SOLANA_BACK } from "./words";

const MOST = 20;
export function Trades({ d }: { d: SolanaDesk }) {
  const say = useWords("solana-back", SOLANA_BACK), front = useWords("solana", SOLANA), { nowMs } = useNow(), now = nowMs || Date.now(), o = useOwner(), mine = useMyLook(o.mineSlug ?? d.binding!.owner, o.account?.session.address ?? null), real = d.binding!.requestedMode === "live";
  const all = d.book?.trades ?? [], shown = all.slice(0, MOST).map((t) => ({ id: t.requestId, ...toldOf(t, d.paperLots) })), asked = d.live?.history ?? [], n = all.length;
  return <>
    <OnDoor real={real}>{front(real ? "plankReal" : "plank")}</OnDoor>
    <OnHill key="trades" label={say("tradesTitle")} title={say("tradesShort")} top="half" className="hut hut-happened">
      {!real && (n ? <><Say>{n > MOST ? say("tradesLatest", { n: MOST }) : n === 1 ? say("tradesOne") : say("tradesMany", { n })}</Say>
        <div className="hut-path"><span className="hut-path-top"><Face slug={o.mineSlug ?? d.binding!.owner} look={mine.look ?? undefined} size={56} /></span>
          {byDay(shown, now, nights).map((g) => { const name = g.atMs === null ? say("noTime") : g.ago <= 0 ? say("today") : g.ago === 1 ? say("yesterday") : day(g.atMs, now); return <Fragment key={name}><h2 className="hut-day">{name}</h2><Rows label={name}>{g.list.map((t) => <One key={t.id} t={t} />)}</Rows></Fragment>; })}</div>
        <p className="hut-line hut-quiet">{say("results")}</p></> : !asked.length && <><Say>{say("tradesNone")}</Say><Why>{say("tradesNoneWhy")}</Why></>)}
      {real && !asked.length && <><Say>{say("tradesNone")}</Say><Why>{say("tradesNoneWhy")}</Why></>}
      {asked.length > 0 && <>{real ? <Say>{say("requestsTitle")}</Say> : <h2 className="hut-day hut-mid">{say("requestsTitle")}</h2>}
        <div className="hut-more"><Rows label={say("requestsTitle")}>{asked.slice(0, MOST).map((t, i) => <Asked key={t.requestId ?? i} t={t} />)}</Rows></div></>}
      <Golds><Gold href="/solana">{say("back")}</Gold></Golds>
    </OnHill>
  </>;
}

const useLeg = () => { const say = useWords("solana-back", SOLANA_BACK); return (l: Leg | null) => (!l ? null : l.n === null ? nameOfMint(l.mint) : nameOfMint(l.mint) === "USDG" ? say("usdg", { n: l.n }) : nameOfMint(l.mint) === "SOL" ? say("sol", { n: l.n }) : front(l)); };
const front = (l: Leg) => `${l.n} ${nameOfMint(l.mint)}`;
function One({ t }: { t: Told }) {
  const say = useWords("solana-back", SOLANA_BACK), leg = useLeg(), got = leg(t.to), gave = leg(t.from), buy = t.side === "buy";
  const title = t.side === null ? say("some") : buy ? (got ? say("bought", { what: got }) : say("boughtBare")) : gave ? say("sold", { what: gave }) : say("soldBare"), other = buy ? gave : got;
  return <Row art={<span className="hut-row-coin"><CoinFace has={buy ? "sol" : "usdg"} size={34} /></span>} title={title} under={[t.atMs === null ? null : clock(t.atMs), t.side !== null && other ? say("forWhat", { what: other }) : null].filter(Boolean).join(", ") || undefined} />;
}
type Request = NonNullable<NonNullable<SolanaDesk["live"]>["history"]>[number];
const SAID: Readonly<Record<string, "sPending" | "sFinal" | "sFailed" | "sExpired">> = { pending: "sPending", finalized: "sFinal", failed: "sFailed", expired: "sExpired" };
/** One request with real money: the word the server has for it, and where to look it up. */
function Asked({ t }: { t: Request }) {
  const say = useWords("solana-back", SOLANA_BACK), status = t.status ?? "", known = SAID[status];
  return <Row art={<Art name={status === "finalized" ? "check" : status === "pending" ? "again" : "question"} size={32} />} title={known ? say(known) : status || say("some")} under={t.requestId ? say("request", { id: t.requestId }) : undefined} note={t.signature ? <Gold small href={`https://solscan.io/tx/${encodeURIComponent(t.signature)}`}>{say("lookUp")}</Gold> : undefined} />;
}
