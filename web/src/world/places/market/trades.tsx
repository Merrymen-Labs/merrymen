"use client";
/** WHAT WAS JUST BOUGHT AND SOLD IN THE POOL, by anybody. Every line is a transaction and opens its record. And below it what the scout thinks. */
import { useState } from "react";
import { Gold, Paper, Say, Trouble } from "../../kit";
import { cut, seedOf } from "../../kit/hand";
import { Touch } from "../../kit/touch";
import type { CoinRow } from "../../logic/market-rows";
import { tokenActivity } from "../../logic/token-activity";
import { agoInFull, agoWords } from "../../logic/when";
import type { CoinPage } from "../../logic/useCoin";
import type { CoinWords } from "./facts";
import { price, short } from "./figures";

const MOST = 12, FEW = 5, RECORD = "https://robinhoodchain.blockscout.com/tx/";

export function Trades({ coin, curve, nowMs, say }: { coin: CoinPage; curve: boolean; nowMs: number; say: CoinWords }) {
  const it = tokenActivity(coin.activity), [all, setAll] = useState(false), list = it.phase === "ready" ? (it.trades?.data ?? []).slice(0, MOST) : [], failed = it.phase === "ready" && (it.trades?.failed ?? true);
  const most = Math.max(1, ...list.map((t) => t.usd ?? 0)), seen = it.phase === "ready" ? it.trades?.observedAt ?? null : null;
  return <section className="mk-sec" aria-labelledby="mk-trades"><Say as="h2" size="m" id="mk-trades">{say("trades")}</Say>
    {it.phase === "loading" ? <p className="mk-plainly" role="status">{say("tradesReading")}</p> : it.phase === "none" ? <p className="mk-plainly">{say("poolNone")}</p>
      : !list.length ? failed ? <Trouble onRetry={coin.retryHolders} retry={say("again")}>{say("tradesFailed")}</Trouble> : <p className="mk-plainly">{say("tradesNone")}</p>
        : <>
          {it.stale ? <p className="mk-plainly">{seen ? say("tradesOld", { ago: agoWords(seen, nowMs) }) : say("tradesOldNo")}</p> : null}
          <ul className="mk-trades">{(all ? list : list.slice(0, FEW)).map((t) => { const at = t.time * 1000, usd = short(t.usd), side = say(t.side === "buy" ? "bought" : "sold"), w = Math.round(74 + 62 * Math.sqrt(Math.max(0, t.usd ?? 0) / most));
            return <li key={t.id}><Touch href={RECORD + t.tx} className="mk-trade" label={say("tradeSaid", { side, usd, price: price(t.priceUsd), ago: agoInFull(at, nowMs) })}>
              <span className="mk-slip" data-side={t.side}><svg width={w} height={34} viewBox={`-2 -2 ${w + 4} 38`} aria-hidden="true"><path d={cut(w, 32, seedOf(t.id) % 40, 9)} /></svg><b>{usd}</b></span>
              <span className="mk-trade-t">{side} <i>{say("tradeAt", { price: price(t.priceUsd) })}</i></span><span className="mk-trade-w">{agoWords(at, nowMs)}</span></Touch></li>; })}</ul>
          {list.length > FEW ? <p className="mk-more"><Gold small expanded={all} onPress={() => setAll(!all)}>{all ? say("seeFew") : say("seeAll", { n: list.length })}</Gold></p> : null}
        </>}
    {it.phase === "ready" ? <p className="mk-small">{say("tradesNote")} {say(curve ? "curveNote" : "poolNote")}</p> : null}
  </section>;
}

/** What a machine that reads coins thought of this one. It has a sentence and a number, and never a button. */
export function Scout({ opinion, say }: { opinion: NonNullable<CoinRow["opinion"]>; say: CoinWords }) {
  const n = opinion.conviction;
  return <section className="mk-sec mk-scout" aria-label={say("scout")}><Paper title={say("scout")} seed={17}>
    {n === null ? null : <p className="mk-sure"><span aria-hidden="true">{say.with("scoutSure", { n: <b key="n">{n}</b> })}</span><span className="mw-sr">{say("scoutSureSaid", { n })}</span></p>}
    <p>{opinion.reason}</p><p className="mk-scout-n">{say("scoutNote")}</p></Paper></section>;
}
