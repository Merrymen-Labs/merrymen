"use client";
/** THE FEW THINGS that several pages outside the app say in the same way. */
import type { ReactNode } from "react";
import { Art, type ArtName } from "../../kit/art";

/** One thing by its drawing: what it is called, and what it is. Stands in a `dl` of the class `o-things`. */
export function Thing({ art, name, children }: { art: ArtName; name: ReactNode; children: ReactNode }) {
  return <div className="o-thing"><Art name={art} size={46} className="o-thing-art" /><dt>{name}</dt><dd>{children}</dd></div>;
}
