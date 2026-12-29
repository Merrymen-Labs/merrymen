"use client";
/**
 * HIS NAME IN THE SKY IS THE FIELD. The big letters are drawn, and exactly over them lies an ordinary field with the
 * same letters in the same size, so a finger lands where the letter is and every keyboard and every reader works.
 */
import { useId, type CSSProperties } from "react";
import { Art } from "../../../kit";
import { wideOf } from "../../../kit/hand";
import { NAME_MAX, useNameWriting } from "../things/me";

export function SkyName() {
  const { shown, write, bad, busy, say } = useNameWriting(), id = useId(), text = shown || say("mir_nameless"), letters = [...text], { n, m } = wideOf(text);
  const style = { "--n": (n - letters.length * 0.012 + 0.1).toFixed(3), "--m": m.toFixed(2) } as CSSProperties;
  return <div className="s-name" data-empty={shown ? undefined : ""} data-bad={bad || undefined}>
    <div className="s-word mw-big mw-name s-name-box" style={style}>
      <p className="mw-big-tap s-name-drawn" aria-hidden="true"><span className="mw-big-in">{letters.map((c, i) => <span key={`${i}${c}`} className="s-ltr" style={{ "--i": i, "--r": `${(((i * 37) % 9) - 4) * 1.6}deg` } as CSSProperties}>{c === " " ? " " : c}</span>)}</span></p>
      <input className="mw-big-tap s-name-in" value={shown} disabled={busy} aria-label={say("name_f")} aria-describedby={id} aria-invalid={bad || undefined} autoComplete="off" autoCorrect="off" autoCapitalize="words" spellCheck={false} enterKeyHint="done" maxLength={NAME_MAX}
        onChange={(e) => write(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.blur(); } }} />
    </div>
    <p id={id} className="s-name-m" role={bad ? "alert" : undefined}>{bad ? say("name_rule") : null}</p>
    <span className="s-name-line" aria-hidden="true"><Art name="quill" size={24} /></span>
  </div>;
}
