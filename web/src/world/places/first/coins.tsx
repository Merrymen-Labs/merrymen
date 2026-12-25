"use client";
/** WHAT IT MAY BUY: new coins that it finds by itself, or a list its owner picks, by drawing a ring round the names. */
import { useState, type ReactNode } from "react";
import { Fold, Plate, Quill, Say, Why } from "../../kit";
import { dice, f1, seedOf, useSize } from "../../kit/hand";
import { Touch } from "../../kit/touch";
import type { Create } from "../../logic/useCreate";
import { useWords } from "../../words";
import { listFault, LIST_MOST } from "./kept";
import { STOCKS } from "./list";
import { coinWords } from "./readable";
import { FIRST } from "./words";

export type List = Pick<Create, "basket" | "toggleBasket" | "wizardTokens" | "newCoin" | "setNewCoin" | "addCoin" | "coinError">;

export function Coins({ c, name, listed, lost, onListed, onKeep }: { c: List; name: string; listed: boolean; /** Off their list, because it could not be read again. */ lost: string[]; onListed: (list: boolean) => void; onKeep: () => void }): ReactNode {
  const say = useWords("first", FIRST), n = c.basket.length, fault = listFault({ list: listed ? c.basket : null, lost: [] }), field = (k: "symbol" | "address" | "decimals") => (v: string) => c.setNewCoin((n) => ({ ...n, [k]: v }));
  return <>
    <Say size="m">{say("oHead", { name })}</Say>
    <div className="fi-ways" role="radiogroup" aria-label={say("oLabel")}>
      <Way on={!listed} onPick={() => onListed(false)} word={say("oNew")}>{say("oNewWhy", { name })}</Way>
      <Way on={listed} onPick={() => onListed(true)} word={say("oList")}>{say("oListWhy")}</Way>
    </div>
    {listed ? <section className="fi-list">
      {lost.length ? <p className="fi-text fi-warn" role="status">{say("oLost", { list: lost.join(", ") })}</p> : null}
      <Say as="h2" size="s">{say("oStocks")}</Say><p className="fi-small">{say("oStocksWhy")}</p>
      <div className="fi-rings" role="group" aria-label={say("oStocks")}>{STOCKS.map((t) => <Ring key={t.symbol} on={c.basket.includes(t.symbol)} onPress={() => c.toggleBasket(t.symbol)} label={t.name === t.symbol ? t.name : `${t.name}, ${t.symbol}`}>{t.name}</Ring>)}</div>
      <Say as="h2" size="s">{say("oCoins")}</Say>
      {c.wizardTokens.length ? <div className="fi-rings" role="group" aria-label={say("oCoins")}>{c.wizardTokens.map((t) => <Ring key={t.address} on={c.basket.includes(t.symbol)} onPress={() => c.toggleBasket(t.symbol)} label={t.symbol}>{t.symbol}</Ring>)}</div> : <p className="fi-small">{say("oCoinsNone")}</p>}
      <Fold label={say("oAdd")}><div className="fi-add">
        <Quill value={c.newCoin.address} onChange={field("address")} label={say("oAddress")} max={60} autoComplete="off" />
        <div className="fi-add-two"><Quill value={c.newCoin.symbol} onChange={field("symbol")} label={say("oSymbol")} max={12} short /><Quill value={c.newCoin.decimals} onChange={field("decimals")} label={say("oDecimals")} max={2} short inputMode="numeric" /></div>
        {c.coinError ? <p className="fi-warn" role="alert">{coinWords(say, c.coinError)}</p> : null}
        <Plate small onPress={c.addCoin}>{say("oAddGo")}</Plate>
      </div></Fold>
    </section> : null}
    <div className="fi-two"><Plate onPress={onKeep} disabled={!!fault} why={fault ? say(fault === "many" ? "oMany" : "oNothing", { name, n, most: LIST_MOST }) : undefined}>{say("oKeep")}</Plate></div>
  </>;
}

function Way({ on, onPick, word, children }: { on: boolean; onPick: () => void; word: string; children: ReactNode }): ReactNode {
  return <div className="fi-way"><Ring on={on} onPress={onPick} label={word} radio>{word}</Ring><Why>{children}</Why></div>;
}
/** A word with a ring of gold chalk round it when it is chosen. The hand goes round once, a little further than it had to. */
function Ring({ on, onPress, children, label, radio }: { on: boolean; onPress: () => void; children: string; label: string; radio?: boolean }): ReactNode {
  const [was] = useState(on), [word, { w, h }] = useSize<HTMLSpanElement>(), W = w + 28, H = h + 13, k = seedOf(label), j = (i: number) => (dice(k, i) - 0.5) * 0.09, p = (x: number, y: number, i: number) => `${f1((x + j(i) * 0.4) * W)} ${f1((y + j(i + 20)) * H)}`;
  return <Touch className="fi-ring" onPress={onPress} label={label} sound="scratch" {...(radio ? { role: "radio", checked: on } : { pressed: on })}><span ref={word}>{children}{on && w ? <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" focusable="false" data-new={was ? undefined : ""}><path pathLength={1} d={`M${p(0.1, 0.2, 1)}C${p(0.36, -0.05, 2)} ${p(0.9, -0.04, 3)} ${p(0.985, 0.36, 4)}C${p(1.03, 0.78, 5)} ${p(0.68, 1.02, 6)} ${p(0.38, 0.98, 7)}C${p(0.1, 0.95, 8)} ${p(-0.03, 0.74, 9)} ${p(0.015, 0.44, 10)}C${p(0.05, 0.16, 11)} ${p(0.3, 0.0, 12)} ${p(0.6, 0.06, 13)}`} fill="none" stroke="#ffc93c" strokeWidth={3} strokeLinecap="round" /></svg> : null}</span></Touch>;
}
