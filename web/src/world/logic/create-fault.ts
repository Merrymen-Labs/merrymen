/**
 * WHY THERE IS NO AGENT YET, BY NAME AND NOT IN WORDS. The logic speaks no language: a page says it with its own words
 * (places/first/words.ts has a sentence for each name, `f_…`; `faultWords` in places/first/readable.ts puts the two
 * together), so it is translated with everything around it. What a wallet, a library or our own service said by itself
 * has no name here and goes along as it came.
 */
export type PlainFault =
  // Before anything is sent.
  | "signer" | "name" | "vault" | "empty" | "order" | "consent"
  // Another tab made something, or somebody else signed in.
  | "account" | "exists" | "wallet" | "resume"
  // What an assistant prepared.
  | "setup" | "review" | "login" | "loginNo"
  // Signed, and on its way to our service, for the first time or once more.
  | "notTaken" | "ended" | "unverified" | "replaced" | "another" | "whoSigns" | "loginRetry"
  // Something broke and nothing was said about it.
  | "other";
/** Which of the two limits it is about. */
export type AmountField = "trade" | "day";
export type CreateFault =
  | { why: PlainFault }
  /** "1.000" is a thousand in Berlin and one in Boston. */
  | { why: "twoWays"; field: AmountField; a: number; b: number }
  | { why: "range"; field: AmountField; min: number; max: number }
  | { why: "amount"; field: AmountField }
  /** The settings that our service did not save. */
  | { why: "leftOut"; keys: string[] }
  | { why: "said"; words: string };

/** What `status` says while an assistant's setup is approved. Whatever else stands there was said by the library that signs. */
export const SETUP_STATUS = { approving: "setup:approving", checking: "setup:checking" } as const;

/** Thrown on the way to a signature, so that everything after it does not happen. */
export class CreateError extends Error {
  constructor(readonly fault: CreateFault) { super(fault.why); this.name = "CreateError"; }
}
export const because = (why: PlainFault): CreateError => new CreateError({ why });
/** What was thrown, as something a page can say. */
export const faultOf = (e: unknown): CreateFault => (e instanceof CreateError ? e.fault : e instanceof Error && e.message.trim() ? { why: "said", words: e.message } : { why: "other" });
