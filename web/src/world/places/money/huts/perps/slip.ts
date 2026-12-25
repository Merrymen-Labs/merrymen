/** WHAT CAME OF AN ORDER, as the slip shows it. Queued is not done, a lost answer is not a no, and a refusal is not a fault. Pure. */
import type { ReceiptState } from "../../../../kit/receipt";

export type Slip = { state: ReceiptState; text: string; id: string | null };
/** The sentences for an answer that never came (`submitPerpsAction`): the order may still run. */
const LOST = /could not be confirmed|may have been queued|may still run/i;

/** `sent` is the order that was known before the last press: while the desk still names that one, what it says now is about a press that brought no order. */
export function slipOf(message: string, command: { id?: string; state?: string } | null, sent: string | null, sending: boolean): Slip | null {
  if (sending || !message) return null;
  const id = command?.id ?? null;
  if (id === null || id === sent) return { state: LOST.test(message) ? "unknown" : "back", text: message, id: null };
  return { state: command?.state === "done" ? "done" : command?.state === "expired" ? "back" : "waiting", text: message, id };
}
