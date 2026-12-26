"use client";
/**
 * A PLANK on two pins, turned over by hand: On is painted on one side, Off on the other.
 *
 * It turns when the thing itself has changed, not when it is touched. What has not been read hangs edge-on, shows
 * neither word and cannot be turned: "I don't know" must never look like "off".
 */
import { useId, type ReactNode } from "react";
import { useSize } from "./hand";
import { Board } from "./plate";
import { useSaid } from "./said";
import { Touch, cx, there, useReason } from "./touch";

export function Flip({ on, onFlip, label, hint, busy, disabled, why, words }: { on: boolean | null; onFlip: (next: boolean) => void; label: ReactNode; hint?: ReactNode; busy?: boolean; disabled?: boolean; why?: ReactNode; /** Other words than On and Off. */ words?: { on: string; off: string } }) {
  const said = useSaid(), own = useId(), unread = on === null, { id, reason } = useReason(disabled && !unread, why), [ref, { w, h }] = useSize<HTMLSpanElement>();
  const told = [there(hint) ? `${own}-h` : "", unread ? `${own}-u` : "", id].filter(Boolean).join(" ") || undefined, face = (up: boolean, word: string) => <span className={up ? "mw-flip-on" : "mw-flip-off"}><Board w={w} h={h} seed={up ? 3 : 6} nails={false} {...(up ? { face: "#ffc93c", side: "#b9801c", grain: "#e5a925" } : { face: "#80542f", side: "#553519", grain: "#9b6b40" })} /><b>{word}</b></span>;
  return <div className={cx("mw-flip", disabled && !unread && "mw-off")} data-state={unread ? "unread" : on ? "on" : "off"}>
    <span className="mw-flip-l"><Touch className="mw-flip-b" role={unread ? undefined : "switch"} checked={unread ? undefined : on} busy={busy} disabled={disabled || unread} describedBy={told} sound="clack" onPress={() => { if (on !== null) onFlip(!on); }}>{label}</Touch>
      {there(hint) ? <span id={`${own}-h`} className="mw-flip-h">{hint}</span> : null}{unread ? <span id={`${own}-u`} className="mw-flip-h">{said("unread")}</span> : null}</span>
    <span className="mw-flip-p" aria-hidden="true">{unread
      ? <svg className="mw-flip-edge" viewBox="0 0 96 40" focusable="false"><path d="M3 20H93" stroke="#120f12" strokeWidth={9} strokeLinecap="round" /><path d="M3 20H93" stroke="#565a61" strokeWidth={3.6} strokeLinecap="round" /><path d="M12 15.5C34 14 62 14.6 84 15L85 25.5C60 26.4 34 25.6 11 26Z" fill="#8c7ca6" stroke="#120f12" strokeWidth={3} strokeLinejoin="round" /><path d="M20 20.5C36 19.5 52 21.5 74 20" fill="none" stroke="#6f5f8a" strokeWidth={2} strokeLinecap="round" /></svg>
      : <span ref={ref} className={cx("mw-flip-t", !w && "mw-undrawn")}>{face(true, words?.on ?? said("on"))}{face(false, words?.off ?? said("off"))}</span>}</span>
    {reason}
  </div>;
}
