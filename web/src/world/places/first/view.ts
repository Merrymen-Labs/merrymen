/**
 * WHICH PAGE OF THE FIRST VISIT STANDS THERE, from what is so and from what was asked for, in that order. What a
 * signature has already made goes before every wish; a page that needs something that is missing sends one back to the
 * page that asks for it. Pure: it opens pages and starts nothing.
 */
import type { CreatePhase } from "../../logic/useCreate";
import { dayOf, fits, listFault, type Asked, type Kept } from "./kept";

export type View =
  | "reading" | "failed"
  | "meet" | "connect"
  | "exists" | "stopped" | "resume" | "no-signer" | "check-failed" | "invalid" | "declined" | "setup"
  | "number" | "yes" | "coins"
  | "hoops" | "key" | "stones";

export interface Facts {
  phase: CreatePhase;
  /** Something is being signed or handed over at this moment. */
  busy: boolean;
  /** The permission that was signed in this browser, and whether our service has it. */
  grant: { account: string; armed: boolean; /** Its owner has said that they know what holds the key, or saved it. */ backedUp: boolean; /** The key is in this browser and nowhere else. */ ownKey: boolean } | null;
  /** This account had an agent and stopped it. */
  stopped: boolean;
  /** Whether it had one is still being read. */
  checking: boolean;
  /** The signing wallet came with the sign-in only a moment ago and may still be on its way. */
  waitForSigner: boolean;
  /** A face was chosen or met in this browser. */
  face: boolean;
  /** What the address or the person asks for. Null: where they were last. */
  asked: Asked | null;
  kept: Kept;
}

export function viewOf(f: Facts): View {
  const { grant, kept } = f, asked = f.asked ?? kept.step;
  if (grant) {
    if (f.busy || !grant.armed) return f.phase === "resume" && !f.busy ? "resume" : "hoops";
    // A key that lies only in this browser is saved first, whenever it was made. Otherwise somebody who made theirs long ago has nothing to do here.
    if (grant.ownKey && !grant.backedUp) return "key";
    if (kept.made !== grant.account.toLowerCase()) return "exists";
    return grant.backedUp ? "stones" : "key";
  }
  if (f.busy) return "hoops";
  switch (f.phase) {
    case "loading": return "reading";
    case "failed": return "failed";
    case "signed-out": return asked === "meet" ? "meet" : "connect";
    case "declined": return "declined";
    case "exists": return "exists";
    case "resume": return "resume";
    default:
  }
  if (f.stopped) return "stopped";
  if (f.checking) return "reading";
  if (f.phase === "no-signer") return f.waitForSigner ? "reading" : "no-signer";
  if (f.phase === "checking") return "reading";
  if (f.phase === "check-failed" || f.phase === "invalid") return f.phase;
  // Signed in, nothing made yet. Whoever came without a face meets one first.
  if (asked === "meet" || !f.face) return "meet";
  // Whoever was signed out before the bow, and had chosen by then, is back at the yes and not one page before it.
  const at = asked === "connect" ? "yes" : asked;
  // Nobody says yes to a list with nothing on it, or to one that is not what they left here: they look at it first.
  if ((at === "yes" || at === "coins") && fits(kept.number, dayOf(kept))) return listFault(kept) ? "coins" : at;
  return "number";
}

/**
 * WHERE THE SIGNING IS, from the words it says itself. It only ever goes forward, and words we do not know move nothing.
 * "stored" is said by our service taking the permission, and by nothing else.
 */
export const MOMENTS = ["saving", "writing", "signing", "linking", "handing", "stored"] as const;
export type Moment = (typeof MOMENTS)[number];
const SAID: readonly (readonly [RegExp, Moment])[] = [[/^handing the grant/i, "handing"], [/^linking this wallet/i, "linking"], [/^sealing the permission/i, "signing"], [/^(deriving your smart account|minting|checking the class|locating|class vault|no room)/i, "writing"]];
export function momentOf(status: string, before: Moment, stored: boolean): Moment {
  if (stored) return "stored"; const now = SAID.find(([is]) => is.test(status.trim()))?.[1] ?? "saving";
  return MOMENTS.indexOf(now) > MOMENTS.indexOf(before) && before !== "stored" ? now : before;
}
/** The four hoops: saved, written, signed (both signatures), handed over. How many the arrow has behind it. */
export const HOOPS = ["saved", "written", "signed", "handed"] as const;
export const BEHIND: Record<Moment, number> = { saving: 0, writing: 1, signing: 2, linking: 2, handing: 3, stored: 4 };
