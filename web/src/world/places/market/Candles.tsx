"use client";
/** THE SAME PRICES AS CANDLES, on a sheet of paper laid over the land. Whoever got in stands where they did. Loaded only when somebody asks for it. */
import { useEffect, useMemo, useRef } from "react";
import type { Bar } from "@/terminal/bars";
import { Face } from "../../kit";
import { Sheet } from "../../kit/paper";
import { useSize } from "../../kit/hand";
import { useLooks } from "../../logic/looks";
import type { CoinPage } from "../../logic/useCoin";
import { useTvChart } from "../../logic/useTvChart";

export default function Candles({ coin, onBar }: { coin: CoinPage; /** The candle under the finger, or null when nobody points at one. */ onBar: (bar: Bar | null) => void }) {
  // A new list of the same people must not build the whole chart again.
  const who = coin.pins(), same = who.map((s) => `${s.slug} ${s.time} ${s.price}`).join(), seats = useMemo(() => who, [same]); // eslint-disable-line react-hooks/exhaustive-deps
  const { box, pins, ohlc } = useTvChart({ bars: coin.bars, seats, kind: "candle", down: coin.down }), [sheet, { w, h }] = useSize<HTMLDivElement>(), look = useLooks(seats.map((s) => s.slug)), tell = useRef(onBar); tell.current = onBar;
  useEffect(() => { tell.current(ohlc); }, [ohlc]); useEffect(() => () => tell.current(null), []);
  return <div ref={sheet} className="mk-candles" aria-hidden="true"><Sheet w={w} h={h} seed={23} head depth={5} /><div ref={box} className="mk-candles-in" />
    <div className="mk-candle-faces">{pins.slice(0, 6).map((p) => <span key={p.seat.slug} style={{ transform: `translate(${(p.x - 13).toFixed(1)}px,${(p.y - 32).toFixed(1)}px)`, zIndex: p.z }}><Face slug={p.seat.slug} look={look(p.seat.slug)} size={26} /></span>)}</div></div>;
}
