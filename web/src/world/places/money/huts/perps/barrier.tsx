"use client";
/**
 * THE BARRIER: "Close all & halt entries" as one thing. It stands open while trades may come in, dips under the finger,
 * and lies across the way from the moment the worker says that nothing new comes in. It never falls because somebody
 * pressed: pressing only brings the question.
 */
import { useId, type ReactNode } from "react";
import { INK, useSize } from "../../../../kit/hand";
import { Board } from "../../../../kit/plate";
import { cx, Touch, useReason } from "../../../../kit/touch";

const H = 146, PIVOT = 62, L = { stroke: INK, strokeWidth: 3.4, strokeLinejoin: "round", strokeLinecap: "round" } as const;

export function Barrier({ down, children, onPress, busy, disabled, why }: { /** The worker reports that nothing new comes in. */ down: boolean; children: string; onPress: () => void; busy?: boolean; disabled?: boolean; why?: ReactNode }) {
  const [ref, { w }] = useSize<HTMLSpanElement>(), [board, b] = useSize<HTMLSpanElement>(), cut = useId().replace(/[^a-zA-Z0-9]/g, ""), { id, reason } = useReason(disabled, why), long = w - 62;
  return <span className="hut-bar-box"><Touch onPress={onPress} busy={busy} disabled={disabled} describedBy={id} sound="knock" className={cx("hut-bar", !w && "mw-undrawn")}>
    <span ref={ref} className="hut-bar-in" data-down={down || undefined} style={{ height: H }}>
      {w > 0 && <svg className="mw-art" viewBox={`0 0 ${w} ${H}`} width={w} height={H} aria-hidden="true" focusable="false">
        <defs><clipPath id={cut}><path d={`M0 -9C${long * 0.4} -11 ${long * 0.7} -7 ${long} -9Q${long + 5} 0 ${long} 9C${long * 0.7} 11 ${long * 0.4} 7 0 9Z`} /></clipPath></defs>
        <path d={`M4 ${H - 5}C${w * 0.3} ${H - 9} ${w * 0.7} ${H - 2} ${w - 4} ${H - 6}`} fill="none" stroke="#1d1130" strokeWidth={7} strokeLinecap="round" opacity={0.55} />
        {/* the fork it comes to rest in */}
        <path d={`M${w - 22} ${H - 7}V${PIVOT + 14}M${w - 31} ${PIVOT + 2}Q${w - 30} ${PIVOT + 15} ${w - 22} ${PIVOT + 15}Q${w - 13} ${PIVOT + 15} ${w - 12} ${PIVOT + 2}`} fill="none" {...L} strokeWidth={11} /><path d={`M${w - 22} ${H - 7}V${PIVOT + 14}M${w - 31} ${PIVOT + 2}Q${w - 30} ${PIVOT + 15} ${w - 22} ${PIVOT + 15}Q${w - 13} ${PIVOT + 15} ${w - 12} ${PIVOT + 2}`} fill="none" stroke="#a5713f" strokeWidth={5} strokeLinecap="round" />
        <g className="hut-bar-pole" style={{ transformOrigin: `30px ${PIVOT}px` }}>
          <g transform={`translate(30 ${PIVOT})`}>
            <path d="M-21 -11L-4 -10V10L-21 11Q-27 0 -21 -11Z" fill="#565a61" {...L} />
            <g clipPath={`url(#${cut})`}><rect x={-4} y={-13} width={long + 14} height={26} fill="#fff6e6" />{Array.from({ length: Math.ceil(long / 40) + 1 }, (_, i) => <path key={i} d={`M${18 + i * 40} -13H${38 + i * 40}L${27 + i * 40} 13H${7 + i * 40}Z`} fill="#e8394a" />)}<rect x={-4} y={5} width={long + 14} height={8} fill={INK} opacity={0.13} /></g>
            <path d={`M0 -9C${long * 0.4} -11 ${long * 0.7} -7 ${long} -9Q${long + 5} 0 ${long} 9C${long * 0.7} 11 ${long * 0.4} 7 0 9Z`} fill="none" {...L} />
          </g>
        </g>
        {/* its post stands before it */}
        <path d={`M19 ${H - 6}L20 ${PIVOT - 17}Q30 ${PIVOT - 25} 41 ${PIVOT - 17}L42 ${H - 6}Q30 ${H - 2} 19 ${H - 6}Z`} fill="#c98a4b" {...L} /><path d={`M26 ${PIVOT + 20}V${H - 18}M35 ${PIVOT + 26}V${H - 24}`} fill="none" stroke="#a56c34" strokeWidth={2.4} strokeLinecap="round" /><circle cx={30.5} cy={PIVOT} r={6.4} fill="#ffc93c" {...L} strokeWidth={3} />
      </svg>}
      <span ref={board} className="hut-bar-b"><Board w={b.w} h={b.h} seed={4} /><span className="hut-bar-l">{children}</span></span>
    </span>
  </Touch>{reason}</span>;
}
