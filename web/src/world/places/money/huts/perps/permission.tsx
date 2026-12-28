"use client";
/**
 * THE PERPS PERMISSION: made, renewed, switched on again. The order of every step and every check is the hook's; this only
 * shows them. While it signs, the page is held: taking it away would break the signature off. The same page stands where
 * Perps is not offered: nothing can be signed there, and stopping and getting money out still work.
 */
import { useEffect, useState, type ReactNode } from "react";
import { RENEW_EVERY_TIP } from "@merrymen/core";
import { PRIVY_BETA } from "@/terminal/HostedControls";
import { usePrivyOwner } from "@/terminal/usePrivyOwner";
import { useFrame, useOwner } from "../../../../frame/frame";
import { OnHill } from "../../../../frame/hill";
import { useNow } from "../../../../frame/now";
import { Address, Arrow, Fold, Gold, Mist, Note, Plate, Say, Tick, Trouble, Why } from "../../../../kit";
import { KnownBow } from "../../../../parts/known-bow";
import { amount } from "../../../../logic/amount";
import { day } from "../../../../logic/at";
import { CAP_FIELDS, usePerpsGrant, type PerpsGrantState } from "../../../../logic/usePerpsGrant";
import { useWords, Spoken } from "../../../../words";
import { Golds, OnDoor } from "../drawn";
import { SignIn } from "../sign-in";
import { PERPS, PERPS_BACK } from "../words";
import { NoteLine } from "./front";
import { StopAllPart } from "./stop-all";

export const Permission = (p: { offered: boolean }) => (PRIVY_BETA ? <WithPrivy {...p} /> : <Paper {...p} signer={null} />);
const WithPrivy = (p: { offered: boolean }) => <Paper {...p} signer={usePrivyOwner()} />;

type Key = (typeof CAP_FIELDS)[number][0];
/** The notches of each arrow. Whatever else the limits allow can be typed. */
const STOPS: Partial<Record<Key, number[]>> = { perTradeUsdg: [10, 25, 50, 100, 250], dailyUsdg: [50, 100, 250, 500, 1000], maxOpsPerDay: [12, 24, 48, 96, 200], maxDrawdownPct: [5, 10, 15, 20, 30], expiryDays: [7, 14, 30, 60, 90] };

function Paper({ offered, signer }: { offered: boolean; signer: Parameters<typeof usePerpsGrant>[0]["signer"] }) {
  const say = useWords("perps-back", PERPS_BACK), front = useWords("perps", PERPS), g = usePerpsGrant({ offered, signer }), o = useOwner(), { lock } = useFrame(), { nowMs } = useNow(), now = nowMs || Date.now();
  useEffect(() => (g.busy ? lock(say("hold")) : undefined), [g.busy]); // eslint-disable-line react-hooks/exhaustive-deps
  // A stop holds this page wherever it was pressed. Its fold opens with it and stays open, so that its answer is read here too.
  const [stopOpen, setStopOpen] = useState(g.stopPending); useEffect(() => { if (g.stopPending) setStopOpen(true); }, [g.stopPending]);
  const ends = typeof g.saved?.expiresAt === "number" ? g.saved.expiresAt * 1000 : null, inside = !!g.account && !g.signedOut;
  const title = ends === null ? say("permitNew") : say(ends <= now ? "permitEnded" : "permitHeld", { day: day(ends, now) });
  return <>
    <OnDoor>{front("plank")}</OnDoor>
    <OnHill key="permission" label={say("permitTitle")} title={say("permitShort")} className="hut hut-permit">
      {!offered && <NoteLine art="lamp">{say("permitShut")}</NoteLine>}
      {g.readError ? <Trouble onRetry={g.refresh} busy={g.reading} retry={say("again")}>{say("permitUnread")} {g.readError}</Trouble>
        : !g.account ? <Mist>{say("permitReading")}</Mist>
        : g.signedOut ? <><Say>{say("permitOut")}</Say><Why>{say("permitWhat")}</Why><SignIn onDone={() => { void o.refreshAccount(); g.refresh(); }} /></>
        : <><Say>{title}</Say>{!g.saved && <Why>{say("permitWhat")} {say("permitInvite")}</Why>}{!g.saved && <Golds small><Gold small href="/perps/join">{say("permitCode")}</Gold></Golds>}</>}
      {inside && !signer && <NoteLine art="key">{say(PRIVY_BETA ? "signerWaits" : "signerNone")}</NoteLine>}
      {inside && <Terms g={g} offered={offered} signer={!!signer} />}
      {g.message && <Note>{g.message}</Note>}
      {inside && g.saved && <Fold label={say("permitWhere")}><Address value={g.saved.smartAccount} label={say("permitAccount")} /><Address value={g.saved.owner} label={say("permitOwner")} /></Fold>}
      {(g.account || g.readError) && !g.signedOut && <Fold label={say("stopTitle")} open={stopOpen}><StopAllPart session={g.account?.session ?? null} onSend={g.stopSent} /></Fold>}
      <Golds>{offered && <Gold href="/perps">{say("noDepositBack")}</Gold>}<Gold href="/withdraw?wallet=perps">{say("out")}</Gold></Golds>
    </OnHill>
  </>;
}

/** The five limits as one sentence, the box, and the bow. */
function Terms({ g, offered, signer }: { g: PerpsGrantState; offered: boolean; signer: boolean }) {
  const say = useWords("perps-back", PERPS_BACK), [at, setAt] = useState<Key | null>(null), off = g.busy || !offered;
  const number = (k: Key) => { const t = (g.caps[k] ?? "").trim(), n = Number(t); return t && Number.isFinite(n) ? n : null; };
  const shown: Partial<Record<Key, (n: number) => string>> = { perTradeUsdg: amount, dailyUsdg: amount, maxOpsPerDay: String, maxDrawdownPct: (n) => `${n}%`, expiryDays: (n) => (n === 1 ? say("dayOne") : say("days", { n })) };
  const named: Partial<Record<Key, string>> = { perTradeUsdg: say("capTrade"), dailyUsdg: say("capDay"), maxOpsPerDay: say("capOps"), maxDrawdownPct: say("capFall"), expiryDays: say("capDays") };
  const write = (k: Key, n: number | null) => (n === null ? say("untyped") : (shown[k] ?? String)(n)), word = (k: Key): ReactNode => <Gold onPress={() => setAt(at === k ? null : k)} expanded={at === k} controls="hut-cap" label={`${named[k]}: ${write(k, number(k))}`}>{write(k, number(k))}</Gold>;
  const [, , least, most] = CAP_FIELDS.find(([k]) => k === at) ?? [null, "", 0, 0];
  const why = !offered ? say("permitShut") : !signer ? say(PRIVY_BETA ? "signerWaits" : "signerNone") : g.stopPending ? say("stopFirst") : !g.savedRead ? say("whyWait") : !g.ack ? say("whyAck") : undefined;
  return <div className="hut-terms">
    <Say as="p" size="s">{say.with("permitRules", { trade: word("perTradeUsdg"), perDay: word("dailyUsdg"), ops: word("maxOpsPerDay"), fall: word("maxDrawdownPct"), days: word("expiryDays") })}</Say>
    {at === null ? <p className="hut-pull">{say("capNow")}</p> : <div id="hut-cap" className="hut-cap"><Arrow key={at} value={number(at)} stops={STOPS[at] ?? []} onChange={(n) => g.typeCap(at, n === null ? "" : String(n))} format={shown[at] ?? String} label={named[at] ?? ""} min={least} max={most} other decimals={at === "perTradeUsdg" || at === "dailyUsdg" ? 2 : 0} disabled={off} /><p className="hut-line hut-quiet">{say("capBetween", { least: write(at, least), most: write(at, most) })}</p></div>}
    {g.offerMonthly && <p className="hut-line">{g.monthlyNote} {!g.monthlyChosen && !off && <Gold small onPress={g.renewMonthly}>{say("month")}</Gold>}</p>}
    <p className="hut-line hut-quiet">{RENEW_EVERY_TIP}</p>
    <div className="hut-tick"><Tick checked={g.ack} onChange={g.setAck} disabled={off}>{say(g.saved ? "ackRenew" : "ackNew")}</Tick></div>
    {g.stopPending && <p className="hut-said" role="status">{say("stopFirst")}</p>}
    <KnownBow what="permission" onDraw={g.sign} busy={g.busy} disabled={g.cannotSign && !g.busy} why={why}>{say(g.busy ? "working" : g.saved ? "renew" : "make")}</KnownBow>
    <div role="status" aria-live="polite">{g.status && <p className="hut-said"><Spoken>{g.status}</Spoken></p>}</div>
    {g.retryOffered && <div className="hut-boards"><p className="hut-line">{say("retryWhy")}</p><Plate small onPress={() => void g.activate()} disabled={g.cannotActivate} busy={g.busy}>{say("retry")}</Plate></div>}
  </div>;
}
