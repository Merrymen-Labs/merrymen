"use client";
/**
 * AN ORDER TO THE PERPS WORKER: the question first, whole, with the account it is about; then what came of it, in the
 * worker's own words. The desk sends it once. Queued is never said as done, and a lost answer is never sent again.
 */
import { useRef, useState } from "react";
import type { PerpsDeskState } from "../../../../logic/usePerpsDesk";
import { Address, Receipt, YesCard } from "../../../../kit";
import { clock } from "../../../../logic/at";
import { useWords } from "../../../../words";
import { useBring } from "../bring";
import { PERPS } from "../words";
import { slipOf, type Slip } from "./slip";
import { coinOf } from "./trade";

export type Order = { d: PerpsDeskState; confirm: () => void; slip: Slip | null; atMs: number | null };
/** Lives beside the desk, so that a slip is still there when somebody comes back from another page of the hut. */
export function useOrder(d: PerpsDeskState): Order {
  const before = useRef<string | null>(null), [atMs, setAt] = useState<number | null>(null);
  const confirm = () => { before.current = d.command?.id ?? null; setAt(Date.now()); void d.confirm(); };
  return { d, confirm, slip: slipOf(d.message, d.command, before.current, d.sending), atMs };
}

export function Ask({ order: { d, confirm } }: { order: Order }) {
  const say = useWords("perps", PERPS), r = d.review; useBring(d.reviewPanel, r); if (!r) return null; const a = r.action, address = r.account.status.grant?.smartAccount ?? null;
  const [title, lines, yes] = a.kind === "close" ? [say("askOne", { coin: coinOf(a.market) }), [say("askPrice"), say("askNoPromise")], say("yesOne")]
    : a.kind === "close-all" ? [say("askAll"), [say("askPrices"), say("askNoPromise"), say("askHalt")], say("yesAll")]
      : [say("askReset"), [say("askResetNew"), say("askResetLift"), say("askResetKept"), say("askResetElse")], say("yesReset")];
  return <section ref={d.reviewPanel} tabIndex={-1} role="region" aria-label={title} className="hut-ask" key={`${a.kind}:${a.kind === "close" ? a.market : ""}`}>
    <YesCard title={title} lines={lines} warn={a.kind === "close-all" && a.unread ? say("askUnread") : undefined} yes={yes} no={say("no")} onYes={confirm} onNo={d.cancelReview} busy={d.sending}>
      {address && <div className="hut-ask-acc"><Address value={address} label={say("account")} copy={false} /></div>}
    </YesCard>
  </section>;
}

/** What came of it. It stays until the next one. */
export function Asked({ order: { slip, atMs, d } }: { order: Order }) {
  const say = useWords("perps", PERPS); if (!slip || d.review) return null;
  return <div className="hut-asked"><Receipt label={say("order")} state={slip.state} lines={[{ t: atMs === null ? "" : clock(atMs), text: slip.text }]}>{slip.id && <p className="hut-asked-id">{say("orderId", { id: slip.id })}</p>}</Receipt></div>;
}
