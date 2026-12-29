"use client";
/** ADDING REAL MONEY: one address, and only the one this page worked out by itself from the wallet and a program it trusts. While buying is closed there is none, for money sent then could not be traded. */
import { OnHill } from "../../../../frame/hill";
import { Address, Gold, Paper, Say, Why } from "../../../../kit";
import type { SolanaDesk } from "../../../../logic/useSolanaDesk";
import { useWords } from "../../../../words";
import { CoinFace } from "../../coins";
import { Golds, OnDoor } from "../drawn";
import { SOLANA, SOLANA_BACK } from "./words";

export function Deposit({ d }: { d: SolanaDesk }) {
  const say = useWords("solana-back", SOLANA_BACK), front = useWords("solana", SOLANA), to = d.depositAddress;
  return <>
    <OnDoor real>{front("plankReal")}</OnDoor>
    <OnHill key="deposit" label={say("depositTitle")} title={say("depositShort")} className="hut hut-permit">
      {to ? <><Say>{say("depositSay")}</Say><span className="hut-lamp" data-lit=""><CoinFace has="usdg" size={74} /></span><Paper label={say("depositAddress")} seed={9}><Address value={to} label={say("depositAddress")} /></Paper><Why>{say("depositWhy")}</Why><p className="hut-line hut-quiet">{say("market")}</p></>
        : d.depositPaused ? <><Say>{say("depositNone")}</Say><Why>{say("depositPaused")}</Why></>
        : <><Say>{say("depositNone")}</Say><Why>{say("depositNoneWhy")}</Why><Golds small><Gold small href="/solana#permission">{front("permission")}</Gold></Golds></>}
      <Golds><Gold href="/solana">{say("back")}</Gold></Golds>
    </OnHill>
  </>;
}
