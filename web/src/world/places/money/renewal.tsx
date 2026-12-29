"use client";
/**
 * MY NEXT PERMISSION. One sentence with the numbers in it, what this changes, what it costs, one box and one bow; then five
 * hoops, one for every step that really happens, and at the end what holds now. The hook does the signing, in its own
 * order; here nothing is signed by opening, by touching a number or by an address, only by the bow.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { FAUCET_URL } from "@/lib/session";
import { TRENCHER_FACTORY } from "@/lib/trencher-permission";
import { DEFAULT_PERMISSION_DAYS, grantTrencher, isWallTooWide } from "@merrymen/core";
import { useOwner } from "../../frame/frame";
import { useNow } from "../../frame/now";
import { Address, Flip, Fold, Gold, Hoops, Paper, Pegs, Plate, Say, Tick, Why } from "../../kit";
import { KnownBow } from "../../parts/known-bow";
import { PRESETS, sameCaps } from "../../logic/grant-presets";
import { backFromSigning, signedFrom } from "../../logic/signed-from";
import { MAINNET, TESTNET } from "../../logic/useSpotGrant";
import { useWords, Spoken } from "../../words";
import { Boards, Golds, Line } from "./bits";
import { changesOf, type Change } from "./changes";
import { CONSENT } from "./consents";
import { amount } from "./figures";
import { brokeAt, HOOPS, hoopAt, hoopWord } from "./hoops";
import { capText, Numbers, type Cap } from "./numbers";
import { ethText, pocketsOf } from "./pockets";
import type { SpotGrant } from "./spot";
import { MONEY } from "./words";

type Say_ = ReturnType<typeof useWords<typeof MONEY>>;
const LABELS = ["hpCheck", "hpStop", "hpEnd", "hpSign", "hpGive"] as const, FELL = ["fa0", "fa1", "fa2", "fa3", "fa4"] as const;
const netName = (n: number, say: Say_) => say(n === MAINNET ? "netReal" : "netTest");
export function changeText(c: Change, say: Say_): string {
  if (c.what === "coins") return say("chCoins", { names: c.names.join(", ") }); if (c.what === "fresh") return say(c.to ? "chFresh" : "chFreshNo"); if (c.what === "net") return say("chNet", { a: netName(c.from, say), b: netName(c.to, say) });
  const [k, word] = ({ each: ["perTradeUsdg", "chEach"], day: ["dailyUsdg", "chDay"], trades: ["maxOpsPerDay", "chTrades"], days: ["expiryDays", "chDays"], loss: ["maxDrawdownPct", "chLoss"] } as const)[c.what]; return say(word, { a: capText(k, c.from, say), b: capText(k, c.to, say) });
}

/** How far the signing has come, by the sentences it says. What broke stays known until the next try, also when the page was away meanwhile: so it is kept where the permission is. */
export function useSteps(g: Pick<SpotGrant, "status" | "renewing" | "error" | "desynced">) {
  const [at, setAt] = useState<number | null>(null), on = useRef(false), apart = useRef(false), [fell, setFell] = useState<{ at: number; error: string } | null>(null);
  useEffect(() => {
    if (g.renewing) { const first = !on.current; on.current = true; if (first) { setFell(null); apart.current = g.desynced; } setAt((was) => hoopAt(g.status, first ? 0 : was ?? 0)); return; }
    if (on.current) { on.current = false; if (g.error) setFell({ at: brokeAt(g.error, at ?? 0, g.desynced && !apart.current), error: g.error }); }
  }, [g.renewing, g.status, g.error]); // eslint-disable-line react-hooks/exhaustive-deps
  return { at: at ?? 0, fell: fell && fell.error === g.error ? fell : null };
}

export function Renewal({ g, steps, name, picked, onPick, edit, onEdit, onBack }: { g: SpotGrant; steps: ReturnType<typeof useSteps>; name: string; picked: Cap | null; onPick: (k: Cap | null) => void; /** The starting sets and the rest of what may be changed lie open. */ edit: boolean; onEdit: () => void; onBack: () => void }) {
  const say = useWords("money", MONEY), { at, fell } = steps, hoops = (n: number, broken: boolean) => <Hoops steps={Array.from({ length: HOOPS }, (_, i) => ({ label: say(LABELS[i]!, { name }), state: i < n ? "done" as const : i === n ? broken ? "failed" as const : "now" as const : "todo" as const }))} />;
  const word = hoopWord(g.status, at);
  if (g.renewing) return <Wrap><Say>{say("rnSigning")}</Say><Why>{word ? say(word) : g.status ?? say("reading")}</Why>{hoops(at, false)}<Why quiet>{say("rnStay")}</Why></Wrap>;
  if (g.renewed && !g.error) return <Wrap><Done g={g} /></Wrap>;
  return <Wrap>
    {g.error && <div className="mny-fell">{fell ? <><Say>{say(FELL[fell.at]!)}</Say>{hoops(fell.at, true)}</> : null}<p className="mny-told mny-told-no" role="alert"><Spoken>{g.error}</Spoken></p>{isWallTooWide(g.error) && <Why>{say("faWide")} <Gold small href="/settings#token">{say("faCoins")}</Gold></Why>}</div>}
    <Form g={g} name={name} picked={picked} onPick={onPick} edit={edit} onEdit={onEdit} onBack={onBack} />
  </Wrap>;
}
/** Signed. Whoever was asked something and went to sign for it is led back to that question; read once, so the board never changes under a hand. */
function Done({ g }: { g: SpotGrant }) {
  const say = useWords("money", MONEY), [from] = useState(signedFrom);
  return <><div id="renewal-complete" tabIndex={-1} role="status" className="mny-end"><Say>{say("rnDone", { days: capText("expiryDays", g.grant!.caps.expiryDays, say) })}</Say><Why>{say("rnDoneWhy")}</Why></div>
    <Boards><Plate href={from ?? "/home"} onPress={backFromSigning}>{say(from ? "takeBack" : "takeHome")}</Plate></Boards><Golds>{from && <Gold href="/home" onPress={backFromSigning}>{say("takeHome")}</Gold>}<Gold onPress={g.editPermissionsAgain}>{say("rnMore")}</Gold></Golds></>;
}
const Wrap = ({ children }: { children: ReactNode }) => <div id="resign" tabIndex={-1} className="mny-next">{children}</div>;

function Form({ g, picked, onPick, edit, onEdit, onBack }: Omit<Parameters<typeof Renewal>[0], "steps">) {
  const say = useWords("money", MONEY), o = useOwner(), { s } = useNow(), grant = g.grant!, off = g.renewing || g.securityBusy, was = !!grantTrencher(grant), moved = g.chainId !== grant.chainId, toReal = g.isMainnet && moved, nets = [grant.chainId, ...(moved ? [g.chainId] : [])];
  const changes = changesOf({ caps: g.caps, was: grant.caps, chainId: g.chainId, wasChain: grant.chainId, coins: g.uncoveredNames, fresh: g.autonomousTrencher, wasFresh: was }), set = PRESETS.find((p) => sameCaps(g.caps, p.caps))?.id ?? null, money = (n: number) => amount(n);
  // The account's own reading. What lies on another network was never read here, so nothing is said about it.
  const known = o.account?.status.grant?.chainId === grant.chainId ? pocketsOf(o.account.status).wei : null;
  const toOther = <Tick checked={moved} disabled={off} why={say("rnWait")} onChange={(on) => g.moveChain({ target: { checked: on } } as never)}>{say(grant.chainId === MAINNET ? "rnToTest" : "rnToReal")}{grant.chainId === MAINNET ? <>. {say(g.session?.hosted ? "rnToTestHosted" : "rnToTestWhy")}</> : null}</Tick>;
  const why = off ? "rnWait" : g.capsInputInvalid ? "rnFix" : toReal && !g.mainnetAck ? "rnTickReal" : "rnTick";
  return <>
    <Say>{say(g.desynced ? "rnAgain" : "rn")}</Say>{(s.kind === "picked" || s.kind === "picked-late") && <Line art="warning">{say("rnPicked")}</Line>}<Why>{say("rnHow")}</Why>
    <Paper className="mny-sheet" seed={7} label={say("rn")}><Numbers g={g} off={off} picked={picked} onPick={onPick} /></Paper>
    {!edit ? <p className="mny-side"><Gold small onPress={onEdit}>{say("pmEdit")}</Gold></p> : <div className="mny-edit">
      <Pegs label={say("rnSets")} shown value={set} disabled={off} why={say("rnWait")} onPick={(id) => { const p = PRESETS.find((x) => x.id === id); if (p) { g.choosePreset(p); onPick(null); } }} options={PRESETS.map((p) => ({ id: p.id, label: say("rnSet", { each: money(p.caps.perTradeUsdg), day: money(p.caps.dailyUsdg) }), hint: say("rnSetHint", { loss: p.caps.maxDrawdownPct, n: p.caps.maxOpsPerDay }) }))} />
      {TRENCHER_FACTORY || g.autonomousTrencher ? <Flip on={g.autonomousTrencher} label={say("rnFresh")} hint={say("rnFreshWhy")} disabled={off} why={say("rnWait")} onFlip={(on) => g.setAutonomousTrencher(on)} /> : <Why quiet>{say("rnFresh")}: {say("rnFreshNo")}</Why>}
      {grant.chainId === MAINNET && <Fold label={say("experts")}>{toOther}</Fold>}
    </div>}
    {typeof grant.caps.expiryDays === "number" && grant.caps.expiryDays < DEFAULT_PERMISSION_DAYS && <p className="mny-side">{g.monthlyChosen ? say("rnMonthSet") : <Gold small onPress={g.chooseMonthly}>{say("rnMonth")}</Gold>}</p>}
    {grant.chainId !== MAINNET && toOther}
    {toReal && <div className="mny-really"><Say as="h2" size="m">{say("rnRealSay")}</Say><Why>{say("rnRealWhy")} {say("rnRealStay")}</Why><Tick checked={g.mainnetAck} disabled={off} why={say("rnWait")} onChange={g.setMainnetAck}>{CONSENT.toReal}</Tick></div>}

    <div className="mny-changes" role="status">{changes.length ? <><p className="mny-sub">{say("rnChanges")}</p><ul>{changes.map((c) => <li key={c.what}>{changeText(c, say)}</li>)}</ul></> : <Line art="lantern">{say("rnOther", { days: capText("expiryDays", g.caps.expiryDays, say) })}</Line>}</div>
    <div className="mny-fees"><Line art="lamp">{say(nets.length > 1 ? "rnFeeTwo" : "rnFee")}{known !== null && <> {known === 0n ? say("rnFeeNone") : say("rnFeeNow", { eth: ethText(known) })}</>}</Line>
      {nets.map((n) => <div key={n} className="mny-to"><Address value={grant.smartAccount} label={say("etherOnly", { network: netName(n, say) })} />{n === TESTNET && <Gold small href={FAUCET_URL}>{say("rnFaucet")}</Gold>}</div>)}</div>
    <Tick checked={g.renewalAck} disabled={off} why={say("rnWait")} onChange={g.setRenewalAck}>{CONSENT.renew}</Tick>
    <KnownBow what="permission" busy={off} disabled={g.renewBlocked} why={say(why)} onDraw={() => g.renewKey()}>{say("rnSign")}</KnownBow>
    <Golds><Gold onPress={onBack}>{say("back")}</Gold></Golds>
  </>;
}
