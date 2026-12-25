"use client";
/**
 * ONE NUMBER: the most for one buy. The day is five times it, and both are what the permission will say. Nothing is
 * chosen until somebody chooses, and an amount that cannot be read, or that has no room for its day, goes no further.
 */
import { useState, type ReactNode } from "react";
import { CAP_FIELD } from "@/lib/parse-amount";
import { InSky } from "../../frame/hill";
import { Arrow, Big, Gold, Plate, Say } from "../../kit";
import { useWords } from "../../words";
import { dollars, MOST, NEW_MOST, PLANNED } from "./kept";
import type { Opening } from "./others";
import { FIRST } from "./words";

export const STOPS = [5, 10, 25, 50] as const;
/** Big in the sky, over whoever may spend it. Where the sky is low it stands beside them instead, and they keep the whole height. */
export function NumberSky({ number, wide, side, low, small, flat }: { number: number | null; wide: boolean; /** A wide window that is very low. */ flat?: boolean; side?: boolean; /** A low window: they stand on the right, and it on the left. */ low?: boolean; /** Not much sky: smaller letters, so that the words under them end above the head. */ small?: boolean }): ReactNode {
  const say = useWords("first", FIRST), text = dollars(number ?? 0), size = wide ? (flat ? 64 : 150) : side ? 60 : low ? 78 : small ? 72 : 92;
  return <InSky className={side ? "fi-sky fi-sky-n fi-sky-side" : low ? "fi-sky fi-sky-n fi-sky-left" : "fi-sky fi-sky-n"}><Big roll size={size} label={number === null ? say("nSkyNone") : say("nSkyLabel", { usd: text })}>{text}</Big><p className="fi-under mw-air">{say("nSky")}</p>{side ? <i className="fi-sky-end" /> : null}</InSky>;
}

export function One({ name, number, day, coins, opening, onNumber, onNext, onLater }: {
  name: string; /** It looks for new coins by itself, and those are bought for a planned amount. */ coins: boolean; number: number | null; day: number | null; opening: Opening | null; onNumber: (n: number | null) => void; onNext: () => void; /** Kept as they are, and signed another day. */ onLater: () => void;
}): ReactNode {
  const say = useWords("first", FIRST), ready = number !== null && day !== null, shut = opening !== null && opening !== "trade", tiny = coins && number !== null && number < PLANNED;
  const [own, setOwn] = useState(number !== null && !(STOPS as readonly number[]).includes(number));
  return <>
    <Say size="m">{say("nHead", { name })}</Say>
    <div className="fi-arrow"><Arrow value={number} stops={[...STOPS]} onChange={onNumber} format={dollars} label={say("nArrow")} min={CAP_FIELD.min} max={MOST} other={own} />{own ? null : <p className="fi-other"><Gold small onPress={() => setOwn(true)}>{say("nOther")}</Gold></p>}</div>
    <p className="fi-text" role="status">{ready ? say("nDay", { day: dollars(day) }) : say("nWhy")}{ready && coins && number > NEW_MOST ? ` ${say("nNew")}` : null}</p>
    {tiny ? <p className="fi-text fi-warn" role="status">{say("nTiny", { name })}</p> : null}
    {shut ? <p className="fi-text fi-waits">{opening === "exits-only" ? say("nSells") : opening === "unknown" ? say("nUnknown") : <><b>{say("nHeld")}</b> {say("nHeldWhy")}</>}</p> : null}
    <div className="fi-two"><Plate onPress={onNext} disabled={!ready} label={ready ? undefined : `${say("nNext")}. ${say("nPick")}`}>{say("nNext")}</Plate>{shut && opening !== "unknown" ? <Gold onPress={onLater}>{say("nLater", { name })}</Gold> : null}</div>
  </>;
}
