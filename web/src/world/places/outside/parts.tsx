"use client";
/** THE FEW THINGS that several pages outside the app say in the same way. */
import { useEffect, useRef, type ReactNode } from "react";
import { Art, type ArtName } from "../../kit/art";
import { cx } from "../../kit/touch";

/** One thing by its drawing: what it is called, and what it is. Stands in a `dl` of the class `o-things`. */
export function Thing({ art, name, children }: { art: ArtName; name: ReactNode; children: ReactNode }) {
  return <div className="o-thing"><Art name={art} size={46} className="o-thing-art" /><dt>{name}</dt><dd>{children}</dd></div>;
}

/** Words beside a drawing: who asks, or something to know before one says yes. */
export function Beside({ art, name, as: Name = "strong", children, className }: { art: ArtName; name?: ReactNode; /** A name that is also a heading of the page. */ as?: "strong" | "h2" | "h3"; children?: ReactNode; className?: string }) {
  return <div className={cx("o-thing", !name && "o-thing-w", className)}><Art name={art} size={46} className="o-thing-art" />{name ? <Name className="o-thing-t">{name}</Name> : null}{children ? <div className="o-thing-b">{children}</div> : null}</div>;
}

/** A question that stands where its button stood. The keyboard goes with it, and back to that place when it is answered. */
export function Asked({ label, children }: { label?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current, home = el?.parentElement;
    el?.focus({ preventScroll: true }); el?.scrollIntoView?.({ block: "nearest" });
    return () => { if (home?.isConnected && home.ownerDocument.activeElement === home.ownerDocument.body) home.querySelector("button")?.focus({ preventScroll: true }); };
  }, []);
  return <div ref={ref} tabIndex={-1} role={label ? "region" : undefined} aria-label={label} className="o-asked">{children}</div>;
}
