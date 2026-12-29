"use client";
/**
 * FROM A WALLET OR AN EXCHANGE: which network it leaves from, then one address, and what became of everything that was
 * sent. The address, the coins, the smallest sum and the cost are Relay's, by way of our server. What it does not say is
 * said to be missing, and "here" is only what was seen on our own chain.
 */
import { useState, type ReactNode } from "react";
import { explorerFor } from "@merrymen/core";
import { isAddressOf, NETWORK_IDS, NETWORKS, networkOf, type DepositNetwork, type DepositRow, type NetworkId } from "@/lib/deposit-networks";
import { ROBINHOOD_CHAIN_ID } from "@/lib/relay-deposit";
import { Gold, Mist, Plate, Quill, Say, Trouble, Why, type ArtName } from "../../kit";
import type { Deposits } from "../../logic/useDeposits";
import { useWords } from "../../words";
import { AddressSheet } from "./address-sheet";
import { Back, Boards, Golds, Line } from "./bits";
import { amount, lasts, when } from "./figures";
import { MONEY } from "./words";

/** An address that is only pointed at, in its own letters: on Solana a large one is another than a small one. */
const ends = (address: string) => `${address.slice(0, 6)}…${address.slice(-4)}`;
const FETCH_URL = "https://relay.link/withdraw", HELP_URL = "https://support.relay.link";
/** The network by its name, and by the word an exchange may have for it. */
const called = (n: DepositNetwork) => (n.also ? `${n.name} (${n.also})` : n.name);

export function WhichNetwork() {
  const say = useWords("money", MONEY);
  return <>
    <Say size="m">{say("whichFrom")}</Say><Why>{say("whichFromWhy", { network: NETWORKS.base.name })}</Why>
    <div className="mny-nets">{NETWORK_IDS.map((id) => <Plate key={id} href={`/deposit#send-${id}`}>{called(NETWORKS[id])}</Plate>)}</div>
    <Golds><Gold href="/deposit#usdg">{say("onOurs")}</Gold><Back /></Golds>
  </>;
}

export function SendHere({ id, d, name, nowMs, fee }: { id: NetworkId; d: Deposits; name: string; nowMs: number; /** What the network takes from trades, where that is the owner's to bring. */ fee: ReactNode }) {
  const say = useWords("money", MONEY), network = NETWORKS[id], { terms, address, refundTo } = d, [other, setOther] = useState(false), [wallet, setWallet] = useState("");
  const golds = <Golds><Gold href="/deposit#send">{say("otherNetwork")}</Gold><Back /></Golds>,
    // What is still going on stands above the address, because that is what somebody waits for. What is over stands under it.
    going = <Came rows={d.rows?.filter((r) => r.state !== "here") ?? null} lost={d.lost} nowMs={nowMs} />, came = <Came rows={d.rows?.filter((r) => r.state === "here") ?? []} lost={false} nowMs={nowMs} />;
  if (d.no && d.no !== "deposits-no-wallet") return <><Trouble onRetry={d.no === "deposits-enough" ? undefined : () => d.make(wallet.trim() || undefined)} busy={d.making} retry={say("retry")}>{say(d.no === "deposits-enough" ? "enoughNow" : "noAddressNow")}</Trouble>{going}{came}{golds}</>;
  if (d.lost && terms === undefined) return <><Trouble onRetry={d.look} retry={say("retry")}>{say("cameUnread")}</Trouble>{golds}</>;
  if (terms === undefined || (network.kind === "evm" && !address)) return <><Mist>{say("askingAddress")}</Mist>{golds}</>;
  if (!address || other || d.no) {
    const typed = wallet.trim(), right = isAddressOf(network.kind, typed), wrong = (typed !== "" && !right) || d.no !== null;
    return <>
      <Say size="m">{say("solBack")}</Say><Why>{say("solBackWhy")}</Why>
      <div className="mny-ask"><Quill code label={say("solWallet")} value={wallet} onChange={setWallet} placeholder={say("likeSolWallet")} autoComplete="off" error={wrong ? say("solWrong") : undefined} /></div>
      <Boards><Plate busy={d.making} disabled={!right} onPress={() => { setOther(false); d.make(typed); }}>{say("showAddress")}</Plate></Boards>
      <Why quiet>{say("solOnlyExchange")}</Why>{golds}
    </>;
  }
  const coins = terms?.coins?.length ? terms.coins : null, missing = say("notSaid");
  const time = terms?.seconds == null ? missing : lasts(say, terms.seconds);
  return <>
    <Say size="m">{say("sendOn", { network: network.name })}</Say>{going}
    {coins ? <AddressSheet value={address} name={name} label={say("sendTo")} only={say("takes", { coins: coins.join(", "), network: called(network) })} foot={terms?.leastUsd == null ? say("takesNot") : say("takesNotLess", { usd: amount(terms.leastUsd) })} /> : <Trouble onRetry={d.look} retry={say("retry")}>{say("coinsUnsaid")}</Trouble>}
    {coins && <>
      <ul className="mny-costs">
        <li><span>{say("leastSum")}</span><b>{terms?.leastUsd == null ? missing : amount(terms.leastUsd)}</b></li>
        <li><span>{say("ofThat", { usd: amount(terms!.ofUsd) })}</span><b>{terms?.comesUsd == null ? missing : amount(terms.comesUsd)}</b></li>
        <li><span>{say("afterThat")}</span><b>{time}</b></li>
      </ul>
      <Line art="map">{say("inExchange", { coin: coins[0]!, network: called(network) })}</Line>
    </>}
    {fee}<div className="mny-send">{refundTo && <p>{say.with(network.kind === "solana" ? "goesBackSol" : "goesBack", { address: <b key="a" className="mny-raw">{refundTo}</b> })} {network.kind === "solana" && <Gold small onPress={() => setOther(true)}>{say("otherWallet")}</Gold>}</p>}
    <p>{say("relayBrings", { name })}</p>
    {/* Relay lists neither a coin it does not take nor one on another network: without this line nobody would hear of it. */}
    {d.rows?.every((r) => r.state === "here") && <p>{say("notSeen")} <Gold small href={HELP_URL}>{say("askRelay")}</Gold></p>}</div>{came}{golds}
  </>;
}

const DOLLARS = new Set(["USDC", "USDT", "USDG"]), ART: Record<DepositRow["state"], ArtName> = { seen: "basket", way: "basket", here: "coin", held: "warning", back: "letter", stuck: "warning", little: "warning" };
/** Everything that was sent, the newest first: how much, where it is now, and both of its transactions. */
export function Came({ rows, lost, nowMs }: { rows: DepositRow[] | null; lost: boolean; nowMs: number }) {
  const say = useWords("money", MONEY);
  if (!rows) return lost ? <Line art="warning">{say("cameUnread")}</Line> : null;
  return <>{rows.slice(0, 5).map((r) => {
    const from = networkOf(r.chainId), network = from?.name ?? say("itsNetwork"), sum = r.sum === null ? NaN : Number(r.sum);
    // A digital dollar is counted as what it is called. What another coin was worth is Relay's word.
    const worth = r.coin && DOLLARS.has(r.coin) && Number.isFinite(sum) ? amount(sum) : r.usd !== null ? amount(r.usd) : r.sum && r.coin ? `${r.sum} ${r.coin}` : null, usd = worth ?? say("aDeposit"), address = ends(r.backTo);
    const [what, more] = ((): [string, string] => {
      switch (r.state) {
        case "seen": case "way": return [say("isComing", { usd }), say("isComingWhy", { network })];
        case "here": return [say("hasCome", { usd: amount(r.got!) }), when(r.atMs, nowMs)];
        case "held": return [say("notThrough", { usd }), say("notThroughWhy", { network, address })];
        case "back": return [say("sentBack", { usd }), say("sentBackWhy", { network, address })];
        case "little": return [say("tooLittle", { usd }), say("tooLittleWhy", { network })];
        case "stuck": return [say("stillThere", { usd, network }), say("stillThereWhy", { address })];
      }
    })();
    const out = !r.txOut ? null : r.state === "here" ? `${explorerFor(ROBINHOOD_CHAIN_ID)}/tx/${r.txOut}` : r.state === "back" && from ? `${from.tx}${r.txOut}` : null;
    return <Line key={r.id} art={ART[r.state]} sways={r.state === "seen" || r.state === "way"} live={r.state !== "here"}>
      <b>{what}</b> {more}{" "}
      {r.txIn && from && <Gold small href={`${from.tx}${r.txIn}`}>{say("theSending")}</Gold>}{" "}{out && <Gold small href={out}>{say(r.state === "back" ? "theReturn" : "theArrival")}</Gold>}{r.state === "stuck" && <Gold small href={FETCH_URL}>{say("fetchIt")}</Gold>}
    </Line>;
  })}</>;
}
