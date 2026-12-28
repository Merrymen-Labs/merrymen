"use client";
/**
 * THE PERMISSION FOR REAL MONEY. Two steps, and between them it is read: first the page shows what the wallet would sign,
 * checked against the limits that were saved, and only then the bow. What was signed is held here and only ever sent again,
 * never signed anew. Everything the server says stands in the way is said in its own words.
 */
import { useRef } from "react";
import { displaySolanaAmount, displaySolanaAmountOrNull } from "@/lib/solana-amounts";
import { OnHill } from "../../../../frame/hill";
import { Address, Art, Aside, Fold, Gold, Hoops, Paper, Plate, Say } from "../../../../kit";
import { KnownBow } from "../../../../parts/known-bow";
import { OWNER_MAX_PRIORITY_FEE_LAMPORTS, permissionExpiry, secondsUntil } from "../../../../logic/solana-permission";
import { FEE_PAYER_LEVELS, type SolanaDesk } from "../../../../logic/useSolanaDesk";
import { SOLANA_UNRELEASED_PROGRAM } from "../../../../logic/useSolanaRecovery";
import { useWords } from "../../../../words";
import { useBring } from "../bring";
import { Golds, OnDoor } from "../drawn";
import { NoteLine } from "../perps/front";
import { result } from "./said";
import { Told } from "./told";
import { SOLANA, SOLANA_BACK } from "./words";

export function Permit({ d }: { d: SolanaDesk }) {
  const say = useWords("solana-back", SOLANA_BACK), front = useWords("solana", SOLANA), live = d.live, reg = d.registration, rev = d.review, saved = d.binding!.limits, ready = live?.ready === true;
  const shown = reg?.limits ?? rev?.limits ?? saved, blocked = !reg && !rev && saved ? d.registerBlock() : null, stops = (live?.blockers ?? []).filter((t) => t !== blocked);
  const top = useRef<HTMLDivElement>(null); useBring(top, rev ? rev.deadline : reg ? "signed" : null, top);
  const paper = shown && <Bounds limits={shown} title={say(reg ? "signedLimits" : rev ? "toSignNow" : ready ? "toSignNew" : "toSign")} />;
  const go = <>
    {reg && <p className="hut-line hut-loud">{say("finishWhy")}</p>}
    {!reg && d.reviewLapsed && <p className="hut-said" role="status">{say("lapsedWhy")}</p>}
    {/* Why the board below is dead, always: here nobody can sign who does not trade real money anyway. */}
    {blocked && <NoteLine art="gate">{blocked}</NoteLine>}
    {live?.programId && !d.programTrusted && <NoteLine art="gate">{SOLANA_UNRELEASED_PROGRAM}</NoteLine>}
    <div className="hut-boards"><Plate onPress={d.pressRegister} busy={d.busy} disabled={d.cannotRegister() && !d.busy}>{say(reg ? "finish" : ready ? "prepareNew" : "prepare")}</Plate></div>
    {!reg && !d.cannotRegister() && <p className="hut-line hut-quiet">{say("prepareWhy")}</p>}
  </>;
  return <>
    <OnDoor real>{front("plankReal")}</OnDoor>
    <OnHill key="permission" label={say("permitTitle")} title={say("permitShort")} className="hut hut-permit">
      {!reg && !rev && <span className="hut-lamp" data-lit={ready ? "" : undefined}><Art name={ready ? "gate" : "lock"} size={84} /></span>}
      <div ref={top} tabIndex={-1} className="hut-head"><Say>{say(reg ? "permitSigned" : rev ? "permitSee" : ready ? "permitReady" : "permitNot")}</Say>
      {(reg || rev) && <Hoops label={say("steps")} steps={[{ label: say("hPrepared"), state: "done" }, { label: say("hSigned"), state: reg ? "done" : "now" }, { label: say("hSettled"), state: reg ? "now" : "todo" }, { label: say("hReady"), state: "todo" }]} />}</div>
      {!rev && !reg && stops.map((t) => <NoteLine key={t} art="gate">{t}</NoteLine>)}
      {!rev && !reg && (live?.warnings ?? []).map((t) => <NoteLine key={t} art="warning">{t}</NoteLine>)}
      {/* Where nothing is in the way there is nothing to sign: a new one waits behind one touch. */}
      {ready && !reg && !rev ? <><Told d={d} /><Facts d={d} /><Fold label={say("anew")} open={d.reviewLapsed || undefined}>{paper}{go}</Fold></>
        : <>{paper}{rev ? <Review d={d} /> : go}<Told d={d} />{!rev && <Facts d={d} />}</>}
      <Golds>{!reg && !rev && !d.busy && <Gold onPress={d.pressRefresh}>{say("again")}</Gold>}<Gold href="/solana">{say("back")}</Gold></Golds>
    </OnHill>
  </>;
}

type Limits = NonNullable<NonNullable<SolanaDesk["binding"]>["limits"]>;
/** What it allows, line by line, as it was saved or as the prepared bytes say. */
function Bounds({ limits, title }: { limits: Limits; title: string }) {
  const say = useWords("solana-back", SOLANA_BACK), hours = (limits.expiresAtMs - Date.now()) / 3_600_000, when = permissionExpiry(limits.expiresAtMs);
  return <Paper title={title} seed={12}><ul className="hut-list">
    <li>{say("tTrade", { trade: displaySolanaAmount(limits.perTradeUsdg), day: displaySolanaAmount(limits.dailyUsdg) })}</li>
    {limits.perTradeWsol && limits.dailyWsol && <li>{say("tSell", { trade: displaySolanaAmount(limits.perTradeWsol, 9), day: displaySolanaAmount(limits.dailyWsol, 9) })}</li>}
    <li>{say("tOps", { n: limits.maxOpsPerDay })}</li>
    <li>{hours <= 0 ? say("tOver", { when }) : hours < 1 ? say("tSoon", { when }) : Math.round(hours) === 1 ? say("tHour", { when }) : say("tUntil", { when, hours: Math.round(hours) })}</li>
    <li>{say("tFall", { n: limits.maxDrawdownBps / 100 })}</li>
  </ul></Paper>;
}
/** The fee and what the wallet must hold, both read out of the prepared bytes or named by the server, the seconds left, and the bow. */
function Review({ d }: { d: SolanaDesk }) {
  const say = useWords("solana-back", SOLANA_BACK), r = d.review!, fee = displaySolanaAmountOrNull(r.terms.priorityFeeLamports, 9), need = displaySolanaAmountOrNull(r.requiredLamports, 9), held = displaySolanaAmountOrNull(r.ownerLamports, 9);
  return <section className="hut-offer" aria-label={say("permitSee")}>
    <p className="hut-line">{r.terms.priorityFeeLamports === "0" || !fee ? say("feeNone") : say("fee", { fee, most: displaySolanaAmount(OWNER_MAX_PRIORITY_FEE_LAMPORTS.toString(), 9) })}</p>
    {need && <p className="hut-line">{held ? say("needs", { need, held }) : say("needsOnly", { need })}</p>}
    <p className="hut-line hut-loud hut-secs" role="timer">{say("notSigned", { time: secondsUntil(r.deadline) })}</p>
    <KnownBow what="permission" onDraw={d.pressSign} busy={d.busy} disabled={d.cannotSign() && !d.busy}>{say("sign")}</KnownBow>
    <Aside onPress={d.discardReview} disabled={d.busy}>{say("discard")}</Aside>
  </section>;
}
/** What the books of real money say, each thing only when there is something to say about it. */
function Facts({ d }: { d: SolanaDesk }) {
  const say = useWords("solana-back", SOLANA_BACK), live = d.live, lim = d.binding!.limits, book = d.liveBook, sol = (raw: string) => displaySolanaAmountOrNull(raw, 9), r = book ? result(book.realizedPnlUsdgRaw) : null, fees = book ? sol(book.networkFeesLamports) : null, aside = book?.quarantinedWsolRaw && book.quarantinedWsolRaw !== "0" ? sol(book.quarantinedWsolRaw) : null, payer = live?.feePayer;
  return <div className="hut-reach">
    {lim?.perTradeWsol && lim.dailyWsol && <p className="hut-line">{say("salesCap", { trade: displaySolanaAmount(lim.perTradeWsol, 9), day: displaySolanaAmount(lim.dailyWsol, 9) })}</p>}
    {r && <p className="hut-line">{r.way === "even" ? say("evenReal") : say(r.way === "up" ? "madeReal" : "lostReal", { n: r.n })}{fees !== null && ` ${say("feesReal", { n: fees })}`}</p>}
    {aside && <p className="hut-line">{say("aside", { n: aside })}</p>}
    {book && (book.unresolvedFeeCount ?? 0) > 0 && <p className="hut-line">{say("feesOpen", { n: book.unresolvedFeeCount!, fee: sol(book.reservedUnknownFeeLamports ?? "0") ?? "0" })}</p>}
    {payer && Object.hasOwn(FEE_PAYER_LEVELS, payer.level) && <p className="hut-line">{say("payer", { level: FEE_PAYER_LEVELS[payer.level], sum: sol(payer.lamports) !== null ? ` (${sol(payer.lamports)} SOL)` : "" })}</p>}
    {!!live?.pending.length && <p className="hut-line hut-loud" role="status">{live.pending.length === 1 ? say("waitOne") : say("waitMany", { n: live.pending.length })}</p>}
    <p className="hut-line">{say("market")}</p>
    {live?.vault && <Fold label={say("where")}><Address value={live.vault} label={say("vault")} />{live.programId && <Address value={live.programId} label={say("program")} />}<Address value={d.binding!.owner} label={say("owner")} /></Fold>}
  </div>;
}
