/**
 * A WITHDRAWAL FAILED: MAY THE MONEY HAVE GONE ALL THE SAME?
 *
 * It is signed, sent, and then waited for, and an error can come from any of
 * the three. The sentences below only ever come before anything was sent to the
 * address, or after the chain itself refused it. Everything else, a lost
 * connection above all, is "I don't know if it went. Look before you try
 * again": a screen may say "Nothing was sent" only when this says no.
 * may-have-gone.test.ts holds each sentence to the place that throws it.
 */
export const NOTHING_LEFT = [
  // the site's challenge, before the engine is called (lib/recover-client.ts)
  "could not start recovery",
  "no owner signer: ",
  "the site would not issue a recovery ticket",
  "this key does not control the account shown",
  // the engine, before it sends to the address (worker/src/recover.ts)
  "recovery needs an owner that can sign",
  "this owner controls ",
  "refusing to recover: ",
  "refusing to continue: the class vault sweep you approved failed",
  // and while it still brings coins out of a vault into the account
  "a first step was sent, operation ",
  "refusing to sweep: ",
  // the chain took it and refused it
  "recovery UserOp reverted on-chain: ",
] as const;

export function mayHaveGone(e: unknown): boolean {
  const said = e instanceof Error ? e.message : typeof e === "string" ? e : "";
  return !NOTHING_LEFT.some((start) => said.startsWith(start));
}
