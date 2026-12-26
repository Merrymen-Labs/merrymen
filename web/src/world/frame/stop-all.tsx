"use client";
/**
 * THE SECOND QUESTION ON THE STOP HILL: everything this login runs. The touch that opened it has sent nothing. What ends
 * and what is lost stands there whole, with the login it is about, above the board that sends it once. The logic and
 * those two paragraphs are `useStopAll`; this only draws them.
 */
import { useId } from "react";
import { Address, Aside, Plate, Say, Why } from "../kit";
import { STOP } from "../logic/stop-words";
import type { useStopAll } from "../logic/useStopAll";
import { useWords } from "../words";
import { StopNow } from "./stop-board";

export function AllOfMine({ all, taken, deafMs, onClose }: { all: ReturnType<typeof useStopAll>; /** The service said yes to it. */ taken: boolean; deafMs: number; onClose: () => void }) {
  const say = useWords("stop", STOP), id = useId(), { phase, review, shown } = all, title = say(all.session?.hosted === false ? "allAskHere" : "allAsk");
  if (all.sending) return <Say as="h2">{say("sending")}</Say>;
  if (phase === "review") return (
    <section className="fstop-all" ref={all.panel} tabIndex={-1} aria-labelledby={`${id}ask`} aria-describedby={`${id}what`}>
      <Say as="h2" id={`${id}ask`}>{title}</Say>
      <Why id={`${id}what`}>{all.question && say(all.question)}</Why>
      {review?.address && <Address value={review.address} label={say("allWho")} copy={false} />}
      <div className="fstop-do"><StopNow onPress={() => void all.stop()} deafMs={deafMs}>{say("allNow")}</StopNow></div>
      <Aside onPress={onClose}>{say("keepGoing")}</Aside>
    </section>
  );
  const over = !!shown || phase === "signed-out";
  return <>
    <Say as="h2">{shown || (phase === "checking" ? say("allChecking") : phase === "failed" ? say("allFailed") : phase === "signed-out" ? say("allOut") : title)}</Say>
    {phase === "ready" && !shown && <Why>{say(all.what)}</Why>}
    {phase === "ready" && !taken && <Plate small onPress={all.openReview} disabled={all.reviewBlocked}>{say("stopAll")}</Plate>}
    {phase === "failed" && <Plate small onPress={all.checkLoginAgain}>{say("allCheck")}</Plate>}
    <Aside onPress={onClose}>{say(over ? "allRight" : "keepGoing")}</Aside>
  </>;
}
