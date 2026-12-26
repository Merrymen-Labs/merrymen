"use client";
/**
 * THE SOLANA HUT: an account of its own beside the agent. Everything it knows, and every signature that is still on its
 * way, lives here above the hill, so that turning a page of the hut never loses one. Whose money it is stands on the door,
 * and only the server's own word decides that.
 */
import { privyEnabled } from "@/lib/privy-client";
import { useFrame, useOwner } from "../../../../frame/frame";
import { OnHill } from "../../../../frame/hill";
import { Gold, Mist, Say, Trouble, Why } from "../../../../kit";
import { useSolanaDesk, type SolanaDesk } from "../../../../logic/useSolanaDesk";
import { useSolanaOwnerActions, type SolanaOwnerActionsState } from "../../../../logic/useSolanaOwnerActions";
import { useWords } from "../../../../words";
import { useStay } from "../stay";
import { Golds, OnDoor } from "../drawn";
import { standAt } from "../stands";
import { Auto } from "./auto";
import { Deposit } from "./deposit";
import { Enter } from "./enter";
import { Front } from "./front";
import { OwnerKey } from "./key";
import { Limits } from "./limits";
import { Out } from "./out";
import { Permit } from "./permit";
import { SetUp, unfinished } from "./setup";
import { Trades } from "./trades";
import { SOLANA, SOLANA_BACK } from "./words";

export function SolanaHut() { const { epoch } = useOwner(); return privyEnabled() ? <Desk key={epoch} /> : <NoKey />; }

function Desk() {
  const o = useOwner(), { here } = useFrame(), say = useWords("solana-back", SOLANA_BACK), d = useSolanaDesk({ onSignedIn: o.invalidateOwnerView });
  // The signed bytes and the key of the session live in this component and nowhere else.
  useStay(!!d.registration, say("hold"));
  if (d.phase !== "account") return <Enter d={d} />;
  if (d.otherLogin) return <SetUp d={d} />;
  if (d.status === null) return <NotRead d={d} />;
  if (unfinished(d)) return <SetUp d={d} />;
  return d.ownerControls ? <Owned key={`owner-${d.signer.did}`} d={d} open={here.open} /> : <Room d={d} owner={null} open={here.open} />;
}
function Owned({ d, open }: { d: SolanaDesk; open: string | null }) {
  const say = useWords("solana-back", SOLANA_BACK), a = useSolanaOwnerActions(d.ownerActions); useStay(!!a.pending, say("hold"));
  return <Room d={d} owner={a} open={open} />;
}
/** Its pages. The ones about real money are there for an account that has to do with it; for everybody else the front stands in their place. */
function Room({ d, owner, open }: { d: SolanaDesk; owner: SolanaOwnerActionsState | null; open: string | null }) {
  const real = d.binding!.requestedMode === "live";
  switch (open) {
    case "limits": return <Limits d={d} />;
    case "auto": return <Auto key={`strategy-${d.signer.did}`} d={d} />;
    case "trades": return <Trades d={d} />;
    case "out": return <Out d={d} a={owner} />;
    case "permission": return real ? <Permit d={d} /> : <Front d={d} owner={owner} />;
    case "deposit": return real ? <Deposit d={d} /> : <Front d={d} owner={owner} />;
    case "key": return d.recoveryCard ? <OwnerKey d={d} /> : <Front d={d} owner={owner} />;
    default: return <Front d={d} owner={owner} />;
  }
}

/** Not read is not the same as nothing. */
function NotRead({ d }: { d: SolanaDesk }) {
  const say = useWords("solana", SOLANA), f = useFrame(), waits = !d.error && !d.notice;
  // While it is being read the hill already stands where the front will stand, so nothing jumps when the answer comes.
  return <><OnDoor quiet>{say("plankUnread")}</OnDoor><OnHill key="reading" label={say("title")} top={waits && !f.here.open ? standAt(f, 246) : "rest"} className="hut hut-in">
    {d.error || d.notice ? <Trouble onRetry={d.pressRefresh} busy={d.busy} retry={say("again")}>{d.error ? `${say("unread")} ${d.error}` : d.notice}</Trouble> : <Mist>{say("reading")}</Mist>}
    <Golds quiet><Gold small href="/money">{say("back")}</Gold></Golds>
  </OnHill></>;
}
function NoKey() {
  const say = useWords("solana", SOLANA);
  return <OnHill key="nokey" label={say("title")} className="hut hut-in"><Say>{say("noKey")}</Say><Why>{say("noKeyWhy")}</Why><Golds><Gold href="/money">{say("back")}</Gold></Golds></OnHill>;
}
