"use client";
/** THE SECOND POCKET: a little ETH, because the network takes its fee in nothing else. Without it dollars lie there and nothing happens. */
import { useEffect, useRef, useState } from "react";
import { DEPOSIT_SOURCES, ETH_SOURCES, type SourceId } from "@/lib/deposit-math";
import { useWorld } from "../../frame/frame";
import { Address, Gold, Mist, Paper, Pegs, Plate, Say, Trouble, Why } from "../../kit";
import { useWords } from "../../words";
import { AddressSheet } from "./address-sheet";
import { Back, Boards, Golds, Line } from "./bits";
import { ethText } from "./pockets";
import { useTopUp } from "./top-up";
import { MONEY } from "./words";

/** Robinhood Chain first: there it goes straight to the address. */
const FROM: readonly SourceId[] = ["eth-robinhood", ...ETH_SOURCES.filter((id) => id !== "eth-robinhood"), "sol-solana"];

export function Ether({ agent, name, network, converts, wei, sponsored, homePaid, chain }: { agent: string; name: string; network: string; converts: boolean; wei: bigint | null; sponsored: boolean; /** Sending money home is paid for as well. */ homePaid?: boolean; chain: string }) {
  const say = useWords("money", MONEY), world = useWorld(), [from, setFrom] = useState<SourceId | null>(converts ? null : "eth-robinhood"), top = useTopUp({ from: from === "eth-robinhood" ? null : from, agent }), [gone, setGone] = useState(false);
  // Trading only ever takes from this pocket, so more in it than at the first look is somebody's ETH that came.
  const had = useRef<bigint | null>(null); if (had.current === null && wei !== null) had.current = wei; const came = had.current !== null && wei !== null && wei > had.current;
  useEffect(() => { if (came) { world.hold("drop:eth"); world.hold(null); } }, [came, world]);
  if (came) return <><div role="status"><Say size="m">{say("etherIn")}</Say></div><Why>{say("etherNow", { eth: ethText(wei) })}</Why><Boards><Plate href="/home">{say("takeHome")}</Plate></Boards><Golds><Back /></Golds></>;
  const source = from ? DEPOSIT_SOURCES[from] : null, there = wei !== null && wei > 0n ? ` ${say("etherNow", { eth: ethText(wei) })}` : "", golds = <Golds>{from && converts ? <Gold onPress={() => { setGone(false); setFrom(null); }}>{say("elsewhere")}</Gold> : <Gold href="/deposit">{say("moreDollars")}</Gold>}<Back /></Golds>;
  if (!from) return <>
    <Say size="m">{say(sponsored ? "feePaidShort" : "etherSay")}</Say><Why>{say(sponsored ? (homePaid ? "feePaidOut" : "feePaidWhy") : wei === 0n ? "noFee" : "etherWhy")}{there}</Why>
    <div className="mny-ask"><Pegs shown label={say("whereIsIt", { coin: say("eth") })} value={null} onPick={(id) => setFrom(id as SourceId)} options={FROM.map((id) => ({ id, label: id === "sol-solana" ? say("onlySol") : DEPOSIT_SOURCES[id].network }))} /></div>{golds}
  </>;
  if (from === "eth-robinhood") return <><Say size="m">{say("etherHere")}</Say><Line art="basket" sways live>{say("watching")}</Line><AddressSheet value={agent} name={name} only={say("etherOnly", { network })} not={say("etherAbout")} /><p className="mny-side"><Gold small href={chain}>{say("onChain")}</Gold></p>{golds}</>;
  return <>
    {top.phase === "loading" && <Mist>{say("asking")}</Mist>}
    {top.phase === "error" && <Trouble onRetry={top.again} retry={say("retry")}>{top.reason ?? say("noPrice")}</Trouble>}
    {top.phase === "ok" && source && <>
      <Say size="m">{say("etherSend", { n: top.text!, coin: say(from === "sol-solana" ? "sol" : "eth"), network: source.network })}</Say><Why>{say("etherTurns")}</Why>
      <Paper className="mny-code mny-deal" seed={13} label={say("deal")}><Address value={agent} label={say("addressOf", { name })} copy={false} /><p>{say("compare")} {say("slip", { n: String(source.slippageBps / 100) })}</p></Paper>
      <Boards><Plate href={top.href!} onPress={() => setGone(true)}>{say("goRelay")}</Plate></Boards>{gone && <Line art="basket" sways live>{say("watching")} {say("afterSign")}</Line>}<Why quiet>{say("relayIs")}</Why></>}
    {golds}
  </>;
}
