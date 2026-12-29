"use client";
/**
 * THE NAME IN THE SKY IS THE FIELD. The big letters are drawn, and exactly over them lies an ordinary field with the same
 * letters in the same size, so a finger lands where the letter is and every keyboard, language and screen reader works.
 */
import { useId, useRef, type CSSProperties, type RefObject } from "react";
import { Art, Big } from "../../kit";
import { wideOf } from "../../kit/hand";
import { NAME_MAX, tidy } from "./kept";

export function NameField({ value, onChange, onDone, label, hint, error, empty, size, field, tag }: {
  value: string; onChange: (name: string) => void; /** The keyboard was put away. */ onDone?: () => void;
  label: string; /** None where the sky is low: the dotted line and the quill say it too. */ hint: string | null; error?: string | null; /** Stands there faintly while nothing is written. */ empty: string; size: number; field?: RefObject<HTMLInputElement | null>;
  /** Changes with whoever stands there, so their letters come bouncing in. */ tag: string | number;
}) {
  const id = useId(), own = useRef<HTMLInputElement>(null), ref = field ?? own, text = value || empty, letters = [...text], { n, m } = wideOf(text);
  // The sum is Big's own: the field's letters have to be as large as the drawn ones.
  const style = { "--n": (n - letters.length * 0.012 + 0.08).toFixed(3), "--m": m.toFixed(2), "--big-max": `${size}px` } as CSSProperties;
  return <div className="fi-name" data-empty={value ? undefined : ""} data-bad={error ? "" : undefined}>
    <div className="mw-big mw-name fi-name-box" style={style}>
      <div className="fi-name-drawn" aria-hidden="true" key={tag}><Big tone="name" size={size} label="">{text}</Big></div>
      <input ref={ref} className="mw-big-tap fi-name-in" value={value} aria-label={label} aria-describedby={id} aria-invalid={error ? true : undefined} autoComplete="off" autoCorrect="off" autoCapitalize="words" spellCheck={false} enterKeyHint="done" maxLength={NAME_MAX * 2}
        onChange={(e) => onChange(tidy(e.target.value))} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.blur(); } }} onBlur={onDone} />
      <span className="fi-name-line" aria-hidden="true"><Art name="quill" size={26} /></span>
    </div>
    <p id={id} className="fi-under mw-air" role={error ? "alert" : undefined}>{error ?? hint}</p>
  </div>;
}
