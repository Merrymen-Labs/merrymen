/**
 * A FULL STOP STAYS WITH ITS WORD. A gold word is a small box of its own, and beside a box a line may break: on a narrow
 * page the stop or the comma after it would stand alone on the next line. Pure.
 */
import type { ReactNode } from "react";

const MARK = /^[.,:;!?…、。，：；！？)”’]+/;
/** The pieces of a sentence, as `say.with` gives them. The word itself may still break when it is a long one. */
export function glue(pieces: readonly ReactNode[]): ReactNode[] {
  const out: ReactNode[] = []; for (let i = 0; i < pieces.length; i++) {
    const a = pieces[i], b = pieces[i + 1], mark = a !== null && typeof a === "object" && typeof b === "string" ? b.match(MARK)?.[0] : undefined;
    if (!mark) { out.push(a); continue; } out.push(<span key={`g${i}`} className="ag-glue">{a}{mark}</span>); if (b!.toString().length > mark.length) out.push(b!.toString().slice(mark.length)); i++;
  } return out;
}
/** "Wren, Ash and Tuck": the comma stays with the name before it. Each piece is its own span, so the row may still turn after any name. */
export function listed(all: readonly ReactNode[], and: string, more = false): ReactNode[] {
  const n = all.length, by = (i: number) => (i === n - 1 && !more ? ` ${and} ` : " "); return all.map((it, i) => <span key={i}>{i > 0 && by(i)}{i < n - 1 && by(i + 1) === " " ? <span className="ag-glue">{it}{","}</span> : it}</span>);
}
