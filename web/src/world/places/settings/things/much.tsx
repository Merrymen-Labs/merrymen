"use client";
/** HOW MUCH, below its one sentence: whose word the limits are, what he settles by himself, and every other number behind one word. */
import { useRef } from "react";
import { Fold, Say } from "../../../kit";
import type { Tent } from "../form";
import type { Speak } from "../figures";
import { said, useOpenLine } from "../line";
import { Monologue } from "../lines";
import { onlyGuards } from "../reads";
import type { LineId } from "../table";
import { decides, limited, sells, wayOf } from "../tell";

export function Much({ tent, rest, say }: { tent: Tent; rest: readonly LineId[]; say: Speak }) {
  const { f } = tent, open = useOpenLine(), whose = limited(f, say), out = sells(f, say), sale = out && <p className="s-means">{said(out, say)}</p>, /* Without a signature the first sentence leaves out how bold he is, and that is one of the two things to decide here. */ bold: readonly LineId[] = rest.includes("level") && !onlyGuards(wayOf(f.v)) ? ["level"] : [], others = rest.filter((x) => !bold.includes(x)), inside = open !== null && others.includes(open);
  // Whoever shuts one number still reads the others.
  const was = useRef(false); if (inside) was.current = true;
  return <>{whose && <p className="s-why">{said(whose, say)}</p>}
    <Monologue ids={bold} tent={tent} say={say} />
    <Say as="p" size="s">{said(decides(f, say), say)}</Say>{out?.loud && sale}
    <div className="s-every"><Fold label={say("much_all")} open={was.current}>{!out?.loud && sale}<Monologue ids={others} tent={tent} say={say} /></Fold></div></>;
}
