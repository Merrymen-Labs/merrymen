"use client";
/** COINS BY THEIR ADDRESS, and for each the three things that must be true before he buys it: in his list, kept, signed. */
import { useState } from "react";
import { uncoveredBasketSymbols, type CustomToken } from "@merrymen/core";
import { Art, Gold, Plate, Quill, Tick } from "../../../kit";
import { useTent } from "../form";
import { savedOf } from "../keep";

/** Why a coin was not put on the table, in the words for it. */
const FAULT = { form: "token_fForm", energy: "token_fEnergy", twice: "token_fTwice", name: "token_fName" } as const;

export function OwnCoins() {
  const { form, f, busy, say } = useTent(), own = form.activeTokens, kept = (f.saved.customTokens ?? []) as CustomToken[], keptList = (savedOf(form, "basketSymbols") ?? []) as string[], [writes, setWrites] = useState(own.length === 0), n = form.newToken, set = (k: "symbol" | "address" | "decimals") => (t: string) => { form.setTokenError(null); form.setNewToken((was) => ({ ...was, [k]: t.trim() })); };
  const add = () => { const before = form.activeTokens.length; form.addToken(); if (before) setWrites(true); };
  return <div className="s-coins">
    {own.map((c) => { const same = (x: CustomToken) => x.address.toLowerCase() === c.address.toLowerCase(), on = form.activeSymbols.includes(c.symbol), saved = kept.some(same) && keptList.includes(c.symbol), signed = form.storedGrant ? uncoveredBasketSymbols([c.symbol], form.storedGrant, own).length === 0 : null;
      return <article key={c.address} className="s-coin" aria-label={c.symbol}><Art name="coin" size={44} text={c.symbol.slice(0, 1)} /><div><b translate="no">{c.symbol}</b> <span className="s-addr" translate="no">{c.address}</span><p className="s-three"><Tick3 yes={on} word={say("token_1")} not={say("token_not")} /><Tick3 yes={saved} word={say("token_2")} not={say("token_not")} /><Tick3 yes={signed} word={say("token_3")} not={say(signed === null ? "token_dark" : "token_not")} /></p>
        <p className="s-more">{on ? null : <Gold small busy={busy} onPress={() => form.toggleSymbol(c.symbol)}>{say("token_in")}</Gold>} {on && saved && signed === false ? <Gold small href="/grant">{say("basket_sign")}</Gold> : null} <Gold small busy={busy} onPress={() => { form.removeToken(c.address); if (form.activeSymbols.includes(c.symbol)) form.toggleSymbol(c.symbol); }}>{say("token_takeOut", { coin: c.symbol })}</Gold></p></div></article>; })}
    {own.length > 0 && form.storedGrant === null ? <p className="s-means">{say("token_unknown")}</p> : null}
    {writes ? <div className="s-coin-new"><Quill short quiet value={n.symbol} onChange={set("symbol")} label={say("token_symbol")} placeholder="CATE" max={12} autoComplete="off" disabled={busy} /><Quill quiet value={n.address} onChange={set("address")} label={say("token_address")} placeholder="0x…" max={42} autoComplete="off" disabled={busy} /><Quill short quiet value={n.decimals} onChange={set("decimals")} label={say("token_decimals")} hint={say("token_dhint")} inputMode="numeric" max={2} autoComplete="off" disabled={busy} />
      <Tick checked={form.tradeNewToken} onChange={form.setTradeNewToken}>{say("token_trade")}</Tick>{form.tokenError ? <p className="s-means s-guard" role="alert">{say(FAULT[form.tokenError], { coin: n.symbol })}</p> : null}<Plate small onPress={add} busy={busy}>{say("token_do")}</Plate></div> : <p className="s-more"><Gold onPress={() => setWrites(true)}>{say("token_more")}</Gold></p>}
  </div>;
}
/** One of the three: a drawn tick, an empty ring, or a question where nobody can tell. */
function Tick3({ yes, word, not }: { yes: boolean | null; word: string; not: string }) { return <span className="s-t3" data-yes={yes || undefined}><svg viewBox="0 0 26 26" width="24" height="24" aria-hidden="true"><path d="M13 2.6C20 2.2 24 7 23.6 13C23.4 19.6 19 23.8 13 23.6C6.6 23.6 2.4 19 2.6 13C2.6 7 6.4 3 13 2.6Z" />{yes && <path d="M7 13.4L11.4 18L20 7.6" pathLength={1} />}</svg><span className="mw-sr">{yes ? "" : `${not}: `}</span>{word}</span>; }
