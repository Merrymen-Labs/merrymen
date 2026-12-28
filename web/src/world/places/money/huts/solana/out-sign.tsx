"use client";
/** WHAT THE WALLET WOULD SIGN, read before it opens; and what is on its way, said as what it is. */
import type { RefObject } from "react";
import { displaySolanaAmount } from "@/lib/solana-amounts";
import { Aside, Gold, Plate, Say } from "../../../../kit";
import { KnownBow } from "../../../../parts/known-bow";
import { OWNER_MAX_PRIORITY_FEE_LAMPORTS, secondsUntil } from "../../../../logic/solana-permission";
import type { SolanaDesk } from "../../../../logic/useSolanaDesk";
import { ACTION_NAMES, kindName, OWNER_PENDING_STUCK_MS, reviewedEffect, type SolanaOwnerActionsState } from "../../../../logic/useSolanaOwnerActions";
import { useWords } from "../../../../words";
import { Golds } from "../drawn";
import { NoteLine } from "../perps/front";
import { Told } from "./told";
import { SOLANA_OUT } from "./words";

const tx = (signature: string) => `https://solscan.io/tx/${encodeURIComponent(signature)}`;
export function Review({ a, card }: { a: SolanaOwnerActionsState; card: RefObject<HTMLElement | null> }) {
  const say = useWords("solana-out", SOLANA_OUT), r = a.review!, max = displaySolanaAmount(OWNER_MAX_PRIORITY_FEE_LAMPORTS.toString(), 9);
  return <section ref={card} tabIndex={-1} className="hut-offer" aria-label={say("review")}>
    <Say>{say("review")}</Say><p className="hut-line hut-loud">{say("effect", { action: ACTION_NAMES[r.action], effect: reviewedEffect(r.request) })}</p>
    <p className="hut-line">{r.fee ? say("fee", { fee: r.fee, max }) : say("feeNone")}</p>
    {r.required && <p className="hut-line">{r.held ? say("needs", { n: r.required, held: r.held }) : say("needsOnly", { n: r.required })}</p>}
    <p className="hut-line hut-loud hut-secs" role="timer">{say("left", { time: secondsUntil(r.deadline) })}</p>
    <KnownBow what="out" onDraw={a.signReview} busy={a.busy} disabled={a.cannotSignReview && !a.busy}>{say("sign")}</KnownBow>
    <Told d={a} />
    <Aside onPress={a.discardReview} disabled={a.busy}>{say("discard")}</Aside>
  </section>;
}

/** Signed here, or saved on the server from another day: what it is, what it holds up, and how to look again. */
export function OnItsWay({ a, d }: { a: SolanaOwnerActionsState; d: SolanaDesk }) {
  const say = useWords("solana-out", SOLANA_OUT), s = a.serverPending, blind = d.ownerActions.confirmationUnavailable === true, help = d.recoveryOffer;
  const ended = (status: string) => (status === "pending" ? say("rPending") : status === "finalized" ? say("rFinal") : status === "failed" ? say("rFailed") : say("rOther", { status }));
  // Whoever signed something and left hears here how it ended, until something new is signed. What still waits is told above.
  const last = a.result || a.pending ? null : d.live?.ownerTransaction ?? null, told = (word: "last" | "lastBeside", kind: string, r: { signature: string; status: string } | null | undefined) => r && r.status !== "pending" && <p className={`hut-line ${r.status === "finalized" ? "hut-quiet" : "hut-loud"}`}>{say(word, { kind })} {ended(r.status)} <Gold small href={tx(r.signature)}>{say("view")}</Gold></p>;
  return <>
    {s && a.serverPendingPhase === "stuck" && <NoteLine art="warning">{blind ? say("stuckBlind", { kind: kindName(s.kind) }) : say("stuck", { kind: kindName(s.kind), n: OWNER_PENDING_STUCK_MS / 60_000 })} {say("stuckHolds", { holds: a.holds(s.kind) })} {say(help === "send" ? "helpSend" : help === "plan" ? "helpPlan" : "helpNone")} {help && <><Gold small href="/solana#key">{say("key")}</Gold> </>}<Gold small href={tx(s.signature)}>{say("view")}</Gold></NoteLine>}
    {s && a.serverPendingPhase === "waiting" && <NoteLine art="again">{say("waits", { kind: kindName(s.kind), holds: a.holds(s.kind) })} <Gold small href={tx(s.signature)}>{say("view")}</Gold></NoteLine>}
    {a.serverRevokeWaits && a.serverRevoke && <NoteLine art="again">{say("revokeWaits")} <Gold small href={tx(a.serverRevoke.signature)}>{say("view")}</Gold></NoteLine>}
    {a.pending && <><p className="hut-line hut-loud" role="status">{a.pendingSays}</p><div className="hut-boards"><Plate onPress={() => a.run(a.pending!.action)} busy={a.busy} disabled={a.cannotAct && !a.busy}>{say("check")}</Plate></div></>}
    {a.anyServerPending && !a.pending && <div className="hut-boards"><Plate small onPress={a.check} busy={a.busy} disabled={a.cannotAct && !a.busy}>{say("check")}</Plate></div>}
    {a.cleared && !a.pending && <Golds small><Gold small href={tx(a.cleared.signature)}>{say("cleared", { action: ACTION_NAMES[a.cleared.action] })}</Gold></Golds>}
    {a.result && <div role="status"><p className="hut-line hut-loud">{ended(a.result.status)}</p><Golds small><Gold small href={tx(a.result.signature)}>{say("view")}</Gold></Golds></div>}
    {told("last", kindName(last?.kind), last)}{told("lastBeside", kindName("revoke"), last?.revoke)}
  </>;
}
