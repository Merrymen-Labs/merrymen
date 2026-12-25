"use client";
/**
 * WHILE SOMEBODY IS BEING HEARD, and when that did not work: one big sentence where the answer stands. Whatever goes
 * wrong here, nothing was sent, and the quill always works.
 */
import type { ReactNode } from "react";
import { Aside, Gold, Plate, Say, Why } from "../../../kit";
import { ear, useVoice, type VoiceState } from "../../../logic/useVoice";
import { useWords } from "../../../words";
import { useSecondsLeft } from "./Middle";
import { HOMETALK } from "./words";

type Key = keyof typeof HOMETALK;
/** Why the words did not come. What is not in here is said as "didn't answer". */
const WHY: Record<string, Key> = {
  "voice-too-often": "hOften", "voice-day-owner": "hDay", "voice-day-everyone": "hEveryone", "sound-too-long": "hLong", "sound-too-big": "hLong", "sound-type": "hSound", "sound-cut-off": "hSound", "sound-unreadable": "hSound",
  "voice-off": "hOff", "voice-not-configured": "hOff", "microphone-busy": "hBusy", "signed-out": "lapsedWhy",
};
/** Is there something to say about being heard, so that the conversation steps back? */
export const isStage = (s: VoiceState, agreed: boolean) => !(s.kind === "unknown" || s.kind === "off" || (s.kind === "ready" && !agreed));

export function Stage({ going, agreed, onAgree, onWrite }: { going: boolean; /** They said "All right" a moment ago. */ agreed: boolean; onAgree: () => void; onWrite: () => void }) {
  const { state, service, maxSeconds } = useVoice(), say = useWords("talk", HOMETALK), left = useSecondsLeft(maxSeconds);
  if (!isStage(state, agreed)) return null;
  const write = <Aside onPress={() => { ear.rest(); onWrite(); }}>{say("writeIt")}</Aside>, one = (key: string, head: ReactNode, why?: ReactNode, todo?: ReactNode) => <div key={key} className="t-stage-in" data-kind={key}><Say as="p" size="l">{head}</Say>{why ? <Why>{why}</Why> : null}{todo ? <div className="t-stage-do">{todo}</div> : null}</div>;
  const what = (): ReactNode => {
    switch (state.kind) {
      case "ready": return one("now", say("holdNow"));
      case "consent": return one("consent", say("consent"), service ? say("consentWhy", { service }) : null, <><Plate small onPress={onAgree}>{say("allRight")}</Plate><Aside onPress={() => { ear.rest(); onWrite(); }}>{say("illWrite")}</Aside></>);
      case "asking": return one("asking", say("oneMoment"));
      case "listening": return one("listening", say(going ? "throwing" : "listening"), !going && left !== null ? say("secondsLeft", { n: left }) : null, state.how === "tap" && !going ? <Aside onPress={() => ear.drop()}>{say("throwAway")}</Aside> : null);
      case "getting": return one("getting", say("getting"));
      case "heard": return one("heard", `“${state.text}”`);
      case "refused": return one("refused", say("refused"), say("refusedWhy"), write);
      case "short": return one("short", say("tooShort"), say("tooShortWhy"));
      case "nothing": return one("nothing", say("nothing"), say("nothingSent"), write);
      case "failed": return one("failed", say("notHeard"), <>{say(WHY[state.code] ?? "hPass")} {say("nothingSent")}</>, <>{state.again ? <Gold onPress={() => ear.tryAgain()}>{say("again")}</Gold> : null}{write}</>);
      default: return null;
    }
  };
  return <div className="t-stage" role="status" data-going={going || undefined}>{what()}</div>;
}
