import type { Bar, ChartKind, Seat } from "./bars";
import { coinPrice } from "./live";
import { entryCaveat } from "./bars";
import { Face } from "./ui";
import { useTvChart } from "@/world/logic/useTvChart";

export function TvChart({
  bars,
  seats,
  kind,
  down,
  onAgent,
}: {
  bars: Bar[];
  seats: Seat[];
  kind: ChartKind;
  down?: boolean;
  onAgent: (slug: string) => void;
}) {
  const { box, pins, ohlc, tip, readout } = useTvChart({ bars, seats, kind, down });
  return (
    <div className="tv">
      {readout && kind === "candle" && (
        <p className={`tv-ohlc ${ohlc ? "is-hovered" : ""}`}>
          <span>O {coinPrice(readout.open)}</span>
          <span>H {coinPrice(readout.high)}</span>
          <span>L {coinPrice(readout.low)}</span>
          <span>C {coinPrice(readout.close)}</span>
        </p>
      )}
      <div className="tv-box">
        <div ref={box} className="tv-canvas" />
        {tip && (
          <em
            className={down ? "tv-last down" : "tv-last up"}
            style={{ left: tip.x, top: tip.y }}
          >
            {coinPrice(tip.px)}
          </em>
        )}
        <div className="tv-pins">
          {pins.map(({ seat, x, y, z }) => (
            <button
              key={seat.slug}
              type="button"
              className="tv-pin"
              style={{ left: x, top: y, zIndex: z }}
              aria-label={`${seat.name} entered at ${coinPrice(seat.price)}${entryCaveat(seat)}`}
              data-basis={seat.paper || seat.basisSource !== "receipt" ? "unsettled" : "receipt"}
              onClick={() => onAgent(seat.slug)}
            >
              <Face name={seat.name} slug={seat.slug} pin />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
