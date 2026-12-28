"use client";
/** WHO MAY OPEN THIS CHEST. Before anything is looked at: whose hand signs. Nobody is asked for a key that does not exist, and nobody is sent away. */
import { useEffect, useState, type ReactNode } from "react";
import { useOwner } from "../../frame/frame";
import { Address, Fold, Gold, Mist, Pegs, Plate, Quill, Say, Trouble, Why } from "../../kit";
import { MAINNET, TESTNET, type useRecover } from "../../logic/useRecover";
import { useSignOut } from "../../logic/useSignOut";
import { Spoken, useWords } from "../../words";
import { Back, Boards, Golds } from "./bits";
import type { Handed } from "./key-over";
import { SignIn } from "./sign-in";
import { MONEY } from "./words";
import { saidOf } from "./bag";

export type Recover = ReturnType<typeof useRecover>;
/** The sign-in may still be on its way into this browser: that is waited for this long before anybody is asked to connect again. */
const SOON_MS = 4000;

export function Door({ r, ready, byKey, handed, visitor, onKey, entering, onEntering }: {
  r: Recover; /** The sign-in service has said what is here. */ ready: boolean; byKey: boolean; /** A key that came along from the page that keeps it. */ handed?: Handed | null; /** Nobody is signed in. */ visitor: boolean;
  /** "I have a recovery key", or back from it. */ onKey: (on: boolean) => void;
  /** A sign-in is under way in here: until it is done nothing else takes its place. */ entering: boolean; onEntering: (on: boolean) => void;
}) {
  const say = useWords("money", MONEY), o = useOwner(), [signing, setSigning] = useState(false), [late, setLate] = useState(false), hand = r.hand;
  useEffect(() => { const t = setTimeout(() => setLate(true), SOON_MS); return () => clearTimeout(t); }, []);
  const back = <Back />, key = !byKey && <Gold onPress={() => onKey(true)}>{say("haveKey")}</Gold>, done = () => { setSigning(false); o.refreshAccount(); };
  if (r.openError) return <><Trouble onRetry={() => void r.expand()} busy={r.loadingCtx} retry={say("retry")}>{say("cantOpen")} {saidOf(r.openError, say)}</Trouble><Golds>{back}</Golds></>;
  if (r.phase === "reading" || r.phase === "closed" || !hand) return <><Mist>{say("reading")}</Mist><Golds>{back}</Golds></>;
  // One place in the page for both, so that it stays the same one while the sign-in changes what is known around it.
  const connect = !signing && hand.hand === "connect"; if (connect && !ready && !late && !entering) return <><Mist>{say("findHand")}</Mist><Golds>{key}{back}</Golds></>;
  if (signing || connect || entering) return <><Say>{say(visitor ? "signIn" : "onceMore")}</Say><Why>{say(visitor ? "signInSame" : "onceMoreWhy")}</Why><SignIn onDone={done} onBusy={onEntering} />{!entering && <Golds>{key}{signing ? <Gold onPress={() => setSigning(false)}>{say("back")}</Gold> : back}</Golds>}</>;
  if (hand.hand === "other-sign-in") return <OtherSignIn owner={hand.account.owner ?? ""} mine={r.privyOwner?.account.address ?? ""} golds={<>{key}{back}</>} />;
  // A key box only where a key can open it. Whoever came without signing in is asked first which of the two they have.
  if (visitor && !byKey && !hand.account) return <><Say>{say("whose")}</Say><Why>{say("whoseWhy")}</Why><Boards><Plate onPress={() => setSigning(true)}>{say("signIn")}</Plate></Boards><Golds><Gold onPress={() => onKey(true)}>{say("haveKey")}</Gold>{back}</Golds></>;
  if (!r.askForKey) return r.error && r.busy === null ? <><Trouble onRetry={r.check} busy={r.checkBlocked} retry={say("retry")}>{saidOf(r.error, say)}</Trouble><Golds>{key}{back}</Golds></> : <><Mist>{say("looking")}</Mist><Golds>{back}</Golds></>;
  const named = hand.account?.smartAccount;
  // A key that came along is in no field, since a secret is never drawn: so it is said that it is here, and only looking is left.
  if (handed && r.ownerKey === handed.key) return <>
    <Say>{say("keyHere")}</Say><Why>{say("owWhy")}{handed.chainId !== MAINNET && <> {say("netTest")}.</>}</Why>{r.error && <p className="mny-told mny-told-no" role="alert">{saidOf(r.error, say)}</p>}
    <Boards><Plate disabled={!r.canLook} why={say("keyShort")} busy={r.checkBlocked} onPress={r.check}>{say("look")}</Plate></Boards><Golds><Gold onPress={() => onKey(true)}>{say("owOther")}</Gold>{back}</Golds>
  </>;
  return <>
    <Say>{say("whichKey")}</Say><Why>{say(named ? "keyMade" : "keyAny")}</Why>{named && <Address value={named} label={say("address")} copy={false} />}
    <Quill value={r.ownerKey} onChange={r.setOwnerKey} label={say("keyLabel")} secret autoComplete="off" onSend={r.canLook ? r.check : undefined} sendLabel={say("look")} error={r.error ? saidOf(r.error, say) : undefined} hint={say(r.clientSide ? "keyStays" : "keyInstall")} />
    <Boards><Plate disabled={!r.canLook} why={r.ownerKey ? say("keyShort") : say("keyNone")} busy={r.checkBlocked} onPress={r.check}>{say("look")}</Plate></Boards>
    {!named && <Fold label={say("experts")}><Pegs label={say("whichNet")} shown value={String(r.chainId)} onPick={(id) => r.setChainId(Number(id))} options={[{ id: String(MAINNET), label: say("netReal") }, { id: String(TESTNET), label: say("netTest"), hint: say("netTestWhy") }]} /></Fold>}
    <Golds>{byKey ? <Gold onPress={() => { if (visitor) setSigning(true); onKey(false); }}>{say(visitor ? "signIn" : "noKey")}</Gold> : null}{back}</Golds>
  </>;
}

/** The account was made with another email or X than the one here. Both are named, and either will do. */
export function OtherSignIn({ owner, mine, golds }: { owner: string; mine: string; golds: ReactNode }) {
  const say = useWords("money", MONEY), o = useOwner(), [error, setError] = useState(""), out = useSignOut({ after: () => o.refreshAccount(), onError: setError });
  return <><Say>{say("otherHand")}</Say><Why>{say("otherHandWhy")}</Why><Address value={owner} label={say("madeWith")} copy={false} /><Address value={mine} label={say("hereIs")} copy={false} />
    <Boards><Plate busy={out.busy} onPress={out.signOut}>{say("useOther")}</Plate></Boards>{error && <p className="mny-told mny-told-no" role="alert"><Spoken>{error}</Spoken></p>}<Golds>{golds}</Golds></>;
}
