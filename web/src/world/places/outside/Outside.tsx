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

/** How wide each letter of the big font is, in hundredths of its height. The server cannot measure, and need not. */
const SMALL = [43, 50, 43, 52, 45, 31, 48, 51, 27, 23, 52, 25, 78, 52, 49, 51, 51, 39, 39, 34, 52, 47, 74, 46, 48, 40], LARGE = [67, 64, 61, 71, 57, 53, 66, 73, 34, 33, 70, 55, 89, 74, 71, 62, 71, 69, 55, 59, 73, 67, 104, 64, 64, 56], REST: Record<string, number> = { " ": 17, ".": 22, ",": 20, ":": 22, "!": 25, "?": 42, "’": 16, "'": 10, "-": 38, "—": 78, "…": 68, "@": 88, _: 42, "\u00a0": 17 };
function widthOf(word: string): number { let w = 0; for (const ch of word) { const n = ch.charCodeAt(0); w += (n > 96 && n < 123 ? SMALL[n - 97]! : n > 64 && n < 91 ? LARGE[n - 65]! : REST[ch] ?? (n > 0x2e7f ? 100 : 56)) - 1.2; } return w / 100; }
/** How many lines words take on a line `room` letters' heights wide, or none when one word alone is wider than that. */
function linesOf(words: number[], room: number): number { let n = 1, at = 0; for (const w of words) { if (w > room) return Infinity; if (at && at + 0.17 + w > room) { n++; at = w; } else at += (at ? 0.17 : 0) + w; } return n; }
/** How large the letters may be so that the name stays whole and leaves room for the evening: in hundredths of the window on a phone, and of the evening beside the wall on a wide window, or on a low one. Fewer lines win over slightly larger letters. `high`: the most in hundredths of a wide window's height, so that all its lines end above whoever stands there. Worked out from the words alone, so the server can send it. */
export function lettersFor(name: string): { phone: number; wide: number; low: number; high: number } {
  const words = name.trim().split(/ +/).map(widthOf);
  const fit = (most: number, least: number, across: number, high: number) => {
    let best = least, score = 0;
    for (let n = 1; n <= 5; n++) for (let s = Math.min(most, high / (n * 0.9)); s >= least; s -= 0.2) if (linesOf(words, across / s) <= n) { if (s * 0.86 ** (n - 1) > score) { score = s * 0.86 ** (n - 1); best = s; } break; }
    return +best.toFixed(1);
  };
  const wide = fit(16, 4.4, 78, 36);
  return { phone: fit(21, 8.8, 88.5, 47), wide, low: fit(16, 4.4, 80, 24), high: +Math.min(17, 31.5 / linesOf(words, 78 / wide)).toFixed(1) };
}

/** A dash belongs to the words before it: no line begins with one. */
export const held = <T,>(name: T): T | string => typeof name === "string" ? name.replaceAll(" — ", "\u00a0— ") : name;

export function Outside({ title, who, children, long, short, foot, home = "/", homeLabel = "Merrymen home", first, about, className }: {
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
  /** What kind of page this is, in the corner across from the mark. */
  about?: ReactNode;
  className?: string;
}) {
  const name = held(title), size = lettersFor(plain(name));
  return <div className={cx("mw o", className)} data-long={long ? "" : undefined} data-short={short ? "" : undefined}>
    <main className="o-main">
      <div className="o-air">
        <Evening />
        <header className="o-head" aria-live="polite" style={{ "--f": size.phone, "--g": size.wide, "--l": size.low, "--c": size.high } as CSSProperties}>{first ? <p className="o-first mw-air">{first}</p> : null}<h1 className="o-title">{name}</h1></header>
        <Country who={who} />
      </div>
      <div className="o-hill"><Turf /><Wall /><div className="o-in">{children}{foot ? <footer className="o-foot">{foot}</footer> : null}</div><Earth /></div>
    </main>
    <div className="o-top"><a className="o-mark" href={home} aria-label={homeLabel}><Art name="mark" size={21} /><b>merrymen</b></a>{about ? <span className="o-about">{about}</span> : null}</div>
  </div>;
}
