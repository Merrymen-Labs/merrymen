"use client";
/** WHAT IS NEEDED ONCE IN A WHILE, one line each: what it is, and what it is for. */
import type { ReactNode } from "react";
import { useFrame, useOwner } from "../../frame/frame";
import { Art, Row, Rows, type ArtName } from "../../kit";
import { planOf } from "../../logic/plan";
import { useWords } from "../../words";
import type { Who } from "./who";
import { MONEY } from "./words";

export function More({ who }: { who: Who }) {
  const say = useWords("money", MONEY), s = useOwner(), { offered } = useFrame();
  const signed = who !== "out" && who !== "unread" && who !== "reading", had = who === "own" || who === "stopped" || who === "check";
  const line = (art: ArtName, title: string, under: string, href: string): ReactNode => <Row key={href} art={<Art name={art} size={38} />} title={title} under={under} href={href} />;
  return <div className="mny-more"><Rows label={say("more")}>
    {signed && line("key", say("keys"), say("keysUnder"), "/you#keys")}
    {signed && line("coin", say("token"), say("tokenUnder"), "/you#merrymen")}
    {who === "own" && planOf(s.account?.status) && line("bowl", say("plMore"), say("plMoreUnder"), "/money#energy")}
    {line("lamp", say("lookup"), say("lookupUnder"), "/lookup")}
    {signed && line("chestShut", say("oldWallet"), say("oldWalletUnder"), "/you#old-wallet")}
    {had && line("rope", say("end"), say("endUnder"), "/grant#permission-security")}
    {s.modeOffered && signed && line("door", say("perps"), say("perpsUnder"), "/perps")}
    {line("sack", say("perpsOut"), say("perpsOutUnder"), "/withdraw?wallet=perps")}
    {offered.solana && signed && line("door", say("solana"), say("solanaUnder"), "/solana")}
  </Rows></div>;
}
