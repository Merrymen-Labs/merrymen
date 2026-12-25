"use client";
/**
 * A PAGE THAT STANDS OUTSIDE THE APP: opened from a letter, from another app, or because something went wrong. The same
 * evening, one person in it, the page's own name in the sky, and everything else on the hill. It is whole as the server
 * sends it: no canvas, no measuring, nothing that waits for code.
 */
import type { CSSProperties, ReactNode } from "react";
import { Art } from "../../kit/art";
import { cx, plain } from "../../kit/touch";
import { Country, Earth, Evening, Turf, Wall } from "./Country";
import type { Who } from "./pictures";

/** How many lines words take when a line holds `room` letters, or none when one word alone is longer than that. */
function linesOf(words: string[], room: number): number { let n = 1, at = 0; for (const w of words) { if (w.length > room) return Infinity; if (at && at + 1 + w.length > room) { n++; at = w.length; } else at += (at ? 1 : 0) + w.length; } return n; }
/** How large the letters may be so that the name stays whole and leaves room for the evening: in hundredths of the window on a phone, and of the evening beside the wall on a wide window. Worked out from the words alone, so the server can send it. */
export function lettersFor(name: string): { phone: number; wide: number } {
  const words = name.trim().split(/\s+/), fit = (most: number, least: number, across: number, high: number) => { for (let s = most; s > least; s -= 0.4) { const n = linesOf(words, across / (s * 0.5)); if (n * s * 0.9 <= high) return +s.toFixed(1); } return least; };
  return { phone: fit(21, 8.8, 91, 47), wide: fit(16, 4.4, 88, 34) };
}

export function Outside({ title, who, children, long, short, foot, home = "/", homeLabel = "Merrymen home", first, className }: {
  /** The page's own name, or what just happened. */
  title: ReactNode;
  who: Who;
  children?: ReactNode;
  /** A page with much to read: its wall is wider. */
  long?: boolean;
  /** A page that says one thing: on a wide window its words stand in the middle of the wall. */
  short?: boolean;
  /** The last small words of the page. */
  foot?: ReactNode;
  home?: string; homeLabel?: string;
  /** Small words above the name. */
  first?: ReactNode;
  className?: string;
}) {
  const size = lettersFor(plain(title));
  return <div className={cx("mw o", className)} data-long={long ? "" : undefined} data-short={short ? "" : undefined}>
    <main className="o-main">
      <div className="o-air">
        <Evening />
        <header className="o-head" aria-live="polite" style={{ "--f": size.phone, "--g": size.wide } as CSSProperties}>{first ? <p className="o-first mw-air">{first}</p> : null}<h1 className="o-title">{title}</h1></header>
        <Country who={who} />
      </div>
      <div className="o-hill"><Turf /><Wall /><div className="o-in">{children}{foot ? <footer className="o-foot">{foot}</footer> : null}</div><Earth /></div>
    </main>
    <a className="o-mark" href={home} aria-label={homeLabel}><Art name="mark" size={21} /><b>merrymen</b></a>
  </div>;
}
