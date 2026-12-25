/**
 * WHERE A NEW PERMISSION IS ON ITS WAY. Whoever signs it says in words what is being done; here those words become one of
 * five hoops, and nothing but those words lights one. If it breaks, the first words of the error say what still holds, so
 * they and not the last sentence decide which hoop is broken. Pure.
 */
/** Checked · stopped · the old one ended · signed · handed over. */
export const HOOPS = 5;
const ENDS = /revocation|invalidation/i, HANDS = /^handing the grant/i, /** Said only while the new one is made, never while everything is looked at. */ MAKES = /^(sealing|linking|re-deriving)/i;

/**
 * The hoop a sentence belongs to, given the one before it. Most of what is said for the new one is said once before, while
 * everything is looked at; and not every sentence is seen, two of them may come within one breath.
 */
export function hoopAt(status: string | null, was: number): number {
  if (status === null) return was; if (HANDS.test(status)) return 4; if (MAKES.test(status)) return Math.max(3, was); if (ENDS.test(status)) return Math.max(2, was);
  return was < 2 ? 0 : Math.max(3, was);
}
/** Which one broke. No first words at all: the stop got no answer, or, once there is a new one that our service does not hold, what was handed over was refused. */
export function brokeAt(error: string, was: number, refused = false): number {
  if (error.startsWith("This attempt kept your existing permission unchanged. ")) return 0;
  if (error.startsWith("The service accepted the stop request. ")) return 2;
  if (error.startsWith("Earlier permissions were revoked, but a replacement was not activated. ")) return Math.max(3, was);
  return refused ? 4 : was >= 3 ? was : 1;
}
/** What is said while it is there. Null: the sentence is not one of ours to put plainly, and is shown as it came. */
export type HoopWord = "hoChecking" | "hoFee" | "hoPreparing" | "hoSending" | "hoChain" | "hoSure" | "hoMaking" | "hoTying" | "hoHanding";
export function hoopWord(status: string | null, at: number): HoopWord | null {
  if (status === null) return null;
  if (/^refreshing network fees/i.test(status)) return "hoFee"; if (/^preparing an owner-authorized revocation/i.test(status)) return "hoPreparing";
  if (/^submitting the saved revocation/i.test(status)) return "hoSending"; if (/^waiting for the revocation receipt/i.test(status)) return "hoChain"; if (/^confirming permission invalidation/i.test(status)) return "hoSure";
  if (at === 0) return "hoChecking"; if (HANDS.test(status)) return "hoHanding"; if (/^linking this wallet/i.test(status)) return "hoTying";
  return /^(re-)?deriving|^sealing|^checking|^locating|^supported/i.test(status) ? "hoMaking" : null;
}
