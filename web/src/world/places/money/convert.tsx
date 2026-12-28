"use client";
/**
 * ETH OR SOL THAT BECOMES DOLLARS ON THE WAY: where it is, how much of it, what arrives at least, and then the page where
 * its owner signs. That page is another company's. Nothing is signed or sent from here.
 */
import { useState } from "react";
import { usd } from "@/lib/format";
import { DEPOSIT_SOURCES, ETH_SOURCES, formatAmount, type SourceId } from "@/lib/deposit-math";
import type { DepositQuote } from "@/lib/relay-deposit";
import { useOwner } from "../../frame/frame";
import { Address, Fold, Gold, Mist, Paper, Pegs, Plate, Quill, Say, Trouble, Why } from "../../kit";
import { useConvert } from "../../logic/useConvert";
import { useWords } from "../../words";
import { Back, Boards, Golds, Line } from "./bits";
import { lasts } from "./figures";
import { MONEY } from "./words";

const FEE = { relay: "feeRelay", app: "feeApp", network: "feeNetwork" } as const;

const SOL: readonly SourceId[] = ["sol-solana"];
/** What Relay delivers, in whole cents and never more than it said. */
const cents = (units: bigint) => usd(Number(units / 10_000n) / 100);

export function Convert({ coin, agent, name, onLeave }: { coin: "eth" | "sol"; agent: string; name: string; onLeave: (quote: DepositQuote) => void }) {
  const say = useWords("money", MONEY), o = useOwner(), status = o.account?.status, session = o.account?.session.address ?? "", what = say(coin);
  const c = useConvert({ sources: coin === "eth" ? ETH_SOURCES : SOL, agent, balances: status?.balances, gasSponsored: status?.gasSponsored, defaultFrom: "", onLeave });
  // Nobody is given a network they did not name: the wrong one is a link to an empty wallet.
  const [at, setAt] = useState<SourceId | null>(coin === "sol" ? "sol-solana" : null), [all, setAll] = useState(false), { source, priced } = c;
  const wrong = c.amountInvalid ? say("amountOdd") : c.tooMuch ? say("amountMuch") : c.intoReserve ? say("amountRest", { rest: formatAmount(c.reserve, source.decimals, source.inputDecimals), coin: what }) : undefined;
  const golds = <Golds><Gold href="/deposit">{say("otherWay")}</Gold><Back /></Golds>;
  if (!at) return <>
    <Say size="m">{say("whereIsIt", { coin: what })}</Say><Why>{say("turnsToo")}</Why>
    <div className="mny-ask"><Pegs label={say("whereIsIt", { coin: what })} value={at} onPick={(id) => { setAt(id as SourceId); c.setSourceId(id as SourceId); }} options={ETH_SOURCES.map((id) => ({ id, label: DEPOSIT_SOURCES[id].network }))} /></div>{golds}
  </>;
  return <>
    <Say size="m">{coin === "sol" ? say("howMuch", { coin: what }) : say.with("howMuchFrom", { coin: what, network: <Gold key="n" onPress={() => setAt(null)} title={say("otherNetwork")}>{source.network}</Gold> })}</Say>
    <div className="mny-ask">
      <Quill short inputMode="decimal" label={what} value={c.amountText} onChange={c.setAmountText} placeholder={say(coin === "eth" ? "likeEth" : "likeSol")} error={wrong} autoComplete="off" />
      {!all && !c.amountText && <p className="mny-side"><Gold small onPress={() => { setAll(true); if (coin === "eth" && !c.fromText) c.setFromText(session); }}>{say("sendAll")}</Gold></p>}
    </div>
    {all && <div className="mny-ask">
      <Quill label={say("whichWallet", { coin: what })} value={c.fromText} onChange={c.setFromText} placeholder={say(coin === "eth" ? "likeWallet" : "likeSolWallet")} autoComplete="off" error={c.maxError || undefined} hint={c.balanceText} />
      <Boards><Plate small onPress={() => void c.onMax()} busy={c.maxBusy} disabled={c.maxBlocked}>{say("max")}</Plate></Boards><Why quiet>{c.reserveText}</Why>
    </div>}
    {c.phase === "loading" && <Mist>{say("asking")}</Mist>}
    {c.phase === "error" && c.current?.status === "error" && <Trouble onRetry={c.priceAgain} retry={say("retry")}>{c.current.reason}</Trouble>}
    {priced && c.relayHref && <>
      <Paper className="mny-code mny-deal" seed={11} live="polite" label={say("deal")}>
        <p className="mny-deal-n">{say.with("arrives", { usd: <b key="usd">{cents(priced.expectedOut)}</b> })}</p>
        <p>{say("least", { usd: cents(priced.minOut) })} {say("usually", { eta: lasts(say, priced.etaSeconds) })}</p>
        <Address value={agent} label={say("addressOf", { name })} copy={false} />
        <p>{say("compare")} {say("slip", { n: String(source.slippageBps / 100) })}</p>
      </Paper>
      <Boards><Plate href={c.relayHref} onPress={c.leave}>{say("goRelay")}</Plate></Boards>
      {c.gasAsk && <Line art="lamp">{say(c.agentGas.kind === "empty" ? "roadToo" : "feeUnread")} <Gold small href="/deposit#ether">{say("noFeeAct")}</Gold></Line>}
      <Why quiet>{say("relayIs")}</Why>
      <Fold label={say("costs")}><ul className="mny-costs">
        <li><span>{say("youSend")}</span><b>{say("amountOn", { n: formatAmount(priced.amountIn, source.decimals), coin: what, network: source.network })}</b></li>
        {priced.fees.map((x) => <li key={x.kind}><span>{say(FEE[x.kind], { network: source.network })}</span><b>{formatAmount(x.amount, x.decimals, 6)} {x.symbol}</b></li>)}
        <li><span>{say("slipCap")}</span><b>{priced.slippageBps / 100}%</b></li>
        {priced.impactPercent !== null && <li><span>{say("impact")}</span><b>{priced.impactPercent}%</b></li>}
        <li><span>{say("route")}</span><b>{what} ({source.network}) → USDG (Robinhood Chain)</b></li>
      </ul><p className="mny-side"><Gold small onPress={c.priceAgain}>{say("askAgain")}</Gold></p></Fold>
    </>}
    {golds}
  </>;
}
