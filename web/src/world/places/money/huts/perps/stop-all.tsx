"use client";
/**
 * STOPPING EVERYTHING A LOGIN RUNS: the agent, Perps and Solana. Two touches: the first opens the whole paragraph with the
 * login in it, the second sends it, once. No server switch and no unread wallet takes it away.
 */
import { useStay } from "../../../../frame/frame";
import { OnHill } from "../../../../frame/hill";
import { StopNow } from "../../../../frame/stop-board";
import { Address, Aside, Gold, Mist, Note, Plate, Say, Why } from "../../../../kit";
import { STOP } from "../../../../logic/stop-words";
import { useStopAll, type StopAllSession } from "../../../../logic/useStopAll";
import { useWords } from "../../../../words";
import { Golds } from "../drawn";
import { PERPS_BACK } from "../words";

type Props = { session: StopAllSession | null; onSend?: () => void; onDone?: () => void };
/** It stands where the press that opened it stood: a second tap of the same finger stops nothing. */
const DEAF_MS = 700;

export function StopAllPart(props: Props) {
  const say = useWords("perps-back", PERPS_BACK), stop = useWords("stop", STOP), s = useStopAll(props), who = s.session?.address ?? null;
  // Whoever sent it reads how it ended: until then nothing leads away from here.
  useStay(s.sending, say("stopSending"));
  return <div className="hut-stopall">
    {s.shown && <Note>{s.shown}</Note>}
    {s.phase === "checking" ? <Mist>{say("stopChecking")}</Mist>
      : s.phase === "signed-out" ? <p className="hut-line">{say("stopOut")}</p>
      : s.phase === "failed" ? <><p className="hut-line">{say("stopFailed")}</p><Plate small onPress={s.checkLoginAgain}>{say("stopCheck")}</Plate></>
      : s.phase === "review" ? <section ref={s.panel} tabIndex={-1} role="region" aria-label={say("stopSay")} className="hut-stopall-ask">
        <p className="hut-line hut-loud">{s.question && stop(s.question)}</p>{s.review?.address ? <Address value={s.review.address} label={say("stopWho")} copy={false} /> : <p className="hut-line">{say("stopHere")}</p>}
        <StopNow deafMs={DEAF_MS} busy={s.stopBlocked} onPress={() => void s.stop()}>{say(s.sending ? "stopSending" : "stopNow")}</StopNow>
        <Aside onPress={s.closeReview} disabled={s.stopBlocked}>{say("stopKeep")}</Aside>
      </section>
      : <><p className="hut-line">{stop(s.what)}</p><Plate small onPress={s.openReview} disabled={s.reviewBlocked}>{say("stopOpen")}</Plate></>}
  </div>;
}

export function StopAllPage(props: Props) {
  const say = useWords("perps-back", PERPS_BACK);
  return <OnHill key="stop-all" label={say("stopTitle")} title={say("stopShort")} className="hut">
    <Say>{say("stopSay")}</Say><StopAllPart {...props} />
    <Golds><Gold href="/perps">{say("back")}</Gold></Golds>
  </OnHill>;
}
