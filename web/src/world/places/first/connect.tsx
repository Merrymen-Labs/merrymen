"use client";
/**
 * CONNECTING. Two boards, mail or X, and in plain words what happens while a window is open, a wallet is made and one
 * sentence is signed. However it hangs or fails, the page says how, and what to press.
 *
 * IT STAYS WHERE IT IS from the first press until it is done: taking it off the page would cancel what is running.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { privyEnabled } from "@/lib/privy-client";
import { announceSignedIn } from "@/lib/resign-anchor";
import { Aside, Fold, Gold, Plate, Say, Why } from "../../kit";
import { startReason, usePrivySignIn } from "../../logic/usePrivySignIn";
import { useWalletSignIn } from "../../logic/useWalletSignIn";
import { useWords, Spoken } from "../../words";
import { FIRST } from "./words";

/** Everybody else on the page hears of the sign-in first, then this one goes on. */
export function Connect({ name, back, signer, onDone, onMeet }: { name: string; /** They said that they have one already. */ back: boolean; /** Signed in, but the wallet that signs is not in this browser: the same way in brings it. */ signer: boolean; onDone: () => void; onMeet: (() => void) | null }): ReactNode {
  const say = useWords("first", FIRST), done = () => { announceSignedIn(); onDone(); };
  return <>
    <Say size="m">{signer ? say("dSigner") : back ? say("cHeadBack") : !name ? say("cHeadAny") : say("cHead", { name })}</Say>
    {privyEnabled() ? <WithPrivy onDone={done} back={back || signer} why={say(signer ? "dSignerWhy" : back ? "cWhyBack" : !name ? "cWhyAny" : "cWhy")} onMeet={signer ? null : onMeet} met={back || !!name} /> : <><WithWallet onDone={done} />{onMeet ? <Back onMeet={onMeet} met={back || !!name} /> : null}</>}
    {signer ? <p className="fi-golds"><Gold small href="/grant">{say("dPermission")}</Gold></p> : null}
  </>;
}

/** Back to the one they met. Whoever came straight to this page has met nobody yet, and is asked over. */
function Back({ onMeet, met }: { onMeet: () => void; met: boolean }) { const say = useWords("first", FIRST); return <p className="fi-golds"><Gold small onPress={onMeet}>{say(met ? "vBack" : "cMeet")}</Gold></p>; }
/** While something is going on, the page stays as high as it was before: the hill lies still under the words that change on it. */
function Hold({ on, children }: { on: boolean; children: ReactNode }): ReactNode {
  const ref = useRef<HTMLDivElement>(null), high = useRef(0), least = on ? high.current : 0;
  useEffect(() => { const e = ref.current; if (!e) return; const read = () => { high.current = on ? Math.max(high.current, e.offsetHeight) : e.offsetHeight; }; read(); const o = new ResizeObserver(read); o.observe(e); return () => o.disconnect(); }, [on]);
  return <div style={least ? { minHeight: least } : undefined}><div ref={ref} className="fi-hold">{children}</div></div>;
}
const Line = ({ children }: { children: ReactNode }) => <p className="fi-text">{children}</p>;
/** What is happening right now, said when it changes. */
const Now = ({ children }: { children: ReactNode }) => <div className="fi-now" role="status" aria-live="polite">{children ? <p>{children}</p> : null}</div>;

function WithPrivy({ onDone, back, why, onMeet, met }: { onDone: () => void; back: boolean; why: string; onMeet: (() => void) | null; met: boolean }) {
  const say = useWords("first", FIRST), s = usePrivySignIn({ onDone }), [way, setWay] = useState<"email" | "x" | null>(null);
  if (s.start === "loading") return <><Line>{why}</Line><div className="fi-two"><Plate disabled>{say("cEmail")}</Plate><Plate disabled>{say("cX")}</Plate></div><Now>{say("cStarting")}</Now></>;
  if (s.start === "stuck") return <>
    {s.startError ? <p className="fi-text fi-warn" role="alert">{say("cStuck", { reason: startReason(s.startError) })}</p> : <p className="fi-text fi-warn" role="status">{say("cSlow")}</p>}
    <Line>{say("cStuckWhy")}</Line>
    <div className="fi-two"><Plate busy={s.restarting} onPress={s.tryAgain}>{say("cTry")}</Plate><Aside disabled={s.restarting} onPress={s.resetSignIn}>{say("cReset")}</Aside></div>
    <p className="fi-small">{say("cResetWhy")}</p>
  </>;
  const now = s.phase === "authorising" ? say(way === "x" ? "cAuthX" : way === "email" ? "cAuthEmail" : "cAuth") : s.phase === "provisioning" ? say("cMaking") : s.phase === "proving" ? say("cProving") : s.phase === "resetting" ? say("cResetting") : s.phase === "done" ? say("cDone") : null;
  return <><Hold on={!s.choosing}>
    {s.error ? <p className="fi-text fi-warn" role="alert"><Spoken>{s.error}</Spoken></p> : s.choosing ? <Line>{why}</Line> : null}
    {s.choosing
      ? <div className="fi-two" role="group" aria-label={say("cLabel")}><Plate onPress={() => { setWay("email"); s.signInWithEmail(); }}>{say("cEmail")}</Plate><Plate onPress={() => { setWay("x"); s.signInWithX(); }}>{say("cX")}</Plate></div>
      : <div className="fi-two">{s.phase === "error" || s.phase === "idle" ? <Plate onPress={s.continueSignIn}>{say(s.phase === "error" ? "cTry" : "cGoOn")}</Plate> : <Plate busy>{say("cBusy")}</Plate>}</div>}
    <Now>{now}</Now>
    {s.canStartOver ? <div className="fi-one"><Aside disabled={s.phase === "resetting"} onPress={() => void s.startOver()}>{say("cOver")}</Aside></div> : null}
    </Hold>
    {s.choosing && !back ? <div className="fi-fold"><Fold label={say("cQHave")}><Why>{say("cAHave")}</Why></Fold></div> : null}
    {s.choosing && onMeet ? <Back onMeet={onMeet} met={met} /> : null}
  </>;
}

/** Without Privy the wallet in this browser is the way in, as it always was. */
function WithWallet({ onDone }: { onDone: () => void }) {
  const say = useWords("first", FIRST), s = useWalletSignIn({ onDone });
  return <>{s.error ? <p className="fi-text fi-warn" role="alert"><Spoken>{s.error}</Spoken></p> : <Line>{say("cWalletWhy")}</Line>}<div className="fi-two"><Plate busy={s.busy} onPress={() => void s.signIn()}>{say(s.busy ? "cBusy" : "cWallet")}</Plate></div></>;
}
