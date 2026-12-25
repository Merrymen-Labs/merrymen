"use client";
/**
 * STOPPING EVERYTHING A LOGIN RUNS: the agent, Perps and Solana. Two touches: the first opens the whole paragraph with the
 * login in it, the second sends it, once. No server switch and no unread wallet takes it away.
 */
import { OnHill } from "../../../../frame/hill";
import { Address, Aside, Gold, Mist, Note, Plate, Say, Why } from "../../../../kit";
import { Touch } from "../../../../kit/touch";
import { useStopAll, type StopAllSession } from "../../../../logic/useStopAll";
import { useWords } from "../../../../words";
import { Golds } from "../drawn";
import { PERPS_BACK } from "../words";

type Props = { session: StopAllSession | null; onSend?: () => void; onDone?: () => void };
/** Red, and nothing else in the huts is. The same board as on the frame's own Stop. */
const Red = ({ children, onPress, busy }: { children: string; onPress: () => void; busy: boolean }) => <Touch onPress={onPress} busy={busy} disabled={busy} sound="thud" className="mw-stopnow"><svg viewBox="0 0 300 92" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M9 15C70 6 214 5 288 11C295 34 294 58 291 76C214 86 92 85 13 81C6 60 4 36 9 15Z" fill="#120f12" transform="translate(0 6)" /><path d="M9 12C70 3 214 2 288 8C295 31 294 55 291 71C214 80 92 79 13 75C6 55 4 33 9 12Z" fill="#e8394a" stroke="#120f12" strokeWidth="4" vectorEffect="non-scaling-stroke" /></svg><span>{children}</span></Touch>;

export function StopAllPart(props: Props) {
  const say = useWords("perps-back", PERPS_BACK), s = useStopAll(props), who = s.session?.address ?? null;
  return <div className="hut-stopall">
    {s.shown && <Note>{s.shown}</Note>}
    {s.phase === "checking" ? <Mist>{say("stopChecking")}</Mist>
      : s.phase === "signed-out" ? <p className="hut-line">{say("stopOut")}</p>
      : s.phase === "failed" ? <><p className="hut-line">{say("stopFailed")}</p><Plate small onPress={s.checkLoginAgain}>{say("stopCheck")}</Plate></>
      : s.phase === "review" ? <section ref={s.panel} tabIndex={-1} role="region" aria-label={say("stopSay")} className="hut-stopall-ask">
        <p className="hut-line hut-loud">{s.question}</p>{s.review?.address ? <Address value={s.review.address} label={say("stopWho")} copy={false} /> : <p className="hut-line">{say("stopHere")}</p>}
        <Red onPress={() => void s.stop()} busy={s.stopBlocked}>{say(s.sending ? "stopSending" : "stopNow")}</Red>
        <Aside onPress={s.closeReview} disabled={s.stopBlocked}>{say("stopKeep")}</Aside>
      </section>
      : <><p className="hut-line">{s.what}</p><Plate small onPress={s.openReview} disabled={s.reviewBlocked}>{say("stopOpen")}</Plate></>}
  </div>;
}

export function StopAllPage(props: Props) {
  const say = useWords("perps-back", PERPS_BACK);
  return <OnHill key="stop-all" label={say("stopTitle")} title={say("stopShort")} className="hut">
    <Say>{say("stopSay")}</Say><StopAllPart {...props} />
    <Golds><Gold href="/perps">{say("back")}</Gold></Golds>
  </OnHill>;
}
