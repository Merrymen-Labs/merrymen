/**
 * WHICH KEY IT IS. A sign-in, a recovery key that is here, one that is somewhere else; and where nobody can say, that is
 * the answer. Nobody whose sign-in is the key is ever asked for one to paste, and nobody with a key is told there is none. Pure.
 */
import { isPrivyOwned, type Grant, type SavedWallet } from "@/lib/session";
import type { KnownAccount } from "../../logic/who-signs";
import type { SpotGrant } from "./spot";
import type { Who } from "./who";

export type Ring =
  | { kind: "reading" } | { kind: "unread" } | { kind: "none" }
  /** Made here, and nobody has written it down yet. */ | { kind: "write-down"; account: string }
  | { kind: "sign-in"; account: string } | { kind: "other-sign-in"; account: string; owner: string }
  | { kind: "key-here"; account: string; key: string } | { kind: "key-elsewhere"; account: string };
export const same = (a: string | null | undefined, b: string | null | undefined) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

export function ringOf({ who, phase, grant, known, saved, mine, backedUp, desynced }: { who: Who; phase: SpotGrant["phase"]; grant: Grant | null; /** The account our service names, also for somebody who has stopped. */ known: KnownAccount | null; saved: readonly SavedWallet[]; /** The email or X wallet that is here. */ mine: string | null; backedUp: boolean; desynced: boolean }): Ring {
  if (phase === "failed" || who === "unread") return { kind: "unread" }; if (phase === "checking" || who === "reading") return { kind: "reading" };
  const account = grant?.smartAccount ?? known?.smartAccount ?? null, owner = grant?.owner ?? known?.owner ?? null; if (!account) return { kind: who === "none" || who === "perps" || who === "out" ? "none" : "unread" };
  if (grant ? isPrivyOwned(grant) : known?.binding?.version === "privy-did-owner-v1") return owner && mine && !same(owner, mine) ? { kind: "other-sign-in", account, owner } : { kind: "sign-in", account };
  if (grant?.demoOwnerPrivateKey) return !backedUp && !desynced ? { kind: "write-down", account } : { kind: "key-here", account, key: grant.demoOwnerPrivateKey };
  const here = saved.find((w) => same(w.smartAccount, account) && w.ownerKey)?.ownerKey; return here ? { kind: "key-here", account, key: here } : { kind: "key-elsewhere", account };
}
