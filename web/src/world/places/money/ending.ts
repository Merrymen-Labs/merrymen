/**
 * ENDED ON THE CHAIN, OR ONLY STOPPED. These are two different things, and each is said only when it is so. The hook tells
 * how far it has come in sentences; here they become two steps. Pure.
 */
export type Step = "todo" | "now" | "done" | "failed";
export interface Ending { /** Our service: it hands me nothing more to do. */ stop: Step; /** The chain: no earlier key works any more. */ end: Step; /** The transaction that ended them. */ tx: string | null }
export interface Said { busy: boolean; message: string | null; error: string | null }

export const BEGUN: Ending = { stop: "now", end: "todo", tx: null };
const TAKEN = /^Stop request accepted\./, NOT_TAKEN = /^The service stop was not confirmed: /, ENDED = /^Earlier permissions on .+ are revoked on-chain\. Transaction: (0x[0-9a-fA-F]+)\./;

/** What is known after this sentence, given what was known before it. Two sentences may come within one breath, so a later one settles what the earlier would have said. */
export function endingAfter(was: Ending, { busy, message, error }: Said): Ending {
  const stop: Step = was.stop === "done" || was.stop === "failed" ? was.stop : NOT_TAKEN.test(error ?? "") ? "failed" : TAKEN.test(message ?? "") ? "done" : message !== null ? "done" : busy ? "now" : "failed";
  const tx = message?.match(ENDED)?.[1] ?? null; if (tx) return { stop, end: "done", tx };
  return { stop, end: was.end === "done" ? "done" : !busy ? "failed" : stop === "now" ? "todo" : "now", tx: was.tx };
}
