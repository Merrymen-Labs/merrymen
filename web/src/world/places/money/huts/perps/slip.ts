/** WHAT CAME OF AN ORDER, as the slip shows it. Queued is not done, finished is not closed, a lost answer is not a no, and a refusal is not a fault. Pure. */
import type { ReceiptState } from "../../../../kit/receipt";

export type Slip = { state: ReceiptState; text: string; id: string | null };
/** The sentences for an answer that never came (`submitPerpsAction`): the order may still run. */
const LOST = /could not be confirmed|may have been queued|may still run/i;
/** The worker's sentences for an order that did what was asked (worker/src/perps/lane.ts, and the reset in worker/src/index.ts). */
const DID = [/^\S+: the practice position was closed\.$/, /^Every practice perpetual position was closed\./, /^There were no practice perpetual positions open\./, /^paper book restarted at /];
/** Closed, but the halt may not hold; or nobody can tell what is still open. */
const UNSURE = /could not be saved|what remains could not be read|may still be open|may have (?:been|closed)|may be paused|never heard back|without an explanation/i;

/** The worker is finished with it. That is not yet good news: it also finishes an order with "nothing was sent". Only a sentence it says when it worked gets the tick. */
function finished(text: string, ok: boolean | null | undefined): ReceiptState {
  if (ok !== false && DID.some((d) => d.test(text)) && !/could not be saved/i.test(text)) return "done";
  return UNSURE.test(text) ? "unknown" : ok === true ? "done" : "back";
}

/** `sent` is the order that was known before the last press: while the desk still names that one, what it says now is about a press that brought no order. */
export function slipOf(message: string, command: { id?: string; state?: string; ok?: boolean | null } | null, sent: string | null, sending: boolean): Slip | null {
  if (sending || !message) return null;
  const id = command?.id ?? null;
  if (id === null || id === sent) return { state: LOST.test(message) ? "unknown" : "back", text: message, id: null };
  return { state: command?.state === "done" ? finished(message, command.ok) : command?.state === "expired" ? "back" : "waiting", text: message, id };
}
