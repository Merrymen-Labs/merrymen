/**
 * THE SENTENCES SOMEBODY AGREES TO, WORD FOR WORD AS THEY WERE. A box is ticked for exactly these words and for no
 * friendlier ones; consents.test.ts holds each of them letter for letter. Everything around them may be said plainer.
 */
const NAMES: Record<number, string> = { 4663: "Robinhood Chain (4663)", 46630: "Robinhood Chain testnet (46630)" };
export const CONSENT = {
  /** Before a new permission is signed. */
  renew: "I authorize revoking earlier permissions on-chain before signing the replacement and understand network fees apply.",
  /** Before the old ones are ended and no new one follows. */
  revoke: "I understand revocation uses ETH for network fees on this network and stops all earlier permissions for this account.",
  /** The permission moves from the test network to the real one. */
  toReal: "I understand — real funds, a recovery key stored in this browser can bypass every cap. I must keep it private.",
  /** An old wallet is brought back on the real network. */
  realFunds: "I understand — real funds. Anyone with my owner recovery key can bypass every cap and control my funds.",
  /** The recovery key was written down. */
  saved: "I've saved my owner key somewhere safe. I understand losing it means losing the funds.",
} as const;
/** The one that names the networks it is about. */
export const restoreConsent = (networks: readonly number[]) => `I understand restore first stops the service and revokes earlier permissions on ${networks.map((n) => NAMES[n] ?? NAMES[46630]).join(" and ")}. The account needs ETH for network fees on ${networks.length > 1 ? "both networks" : "this network"} before a new permission can be signed.`;
