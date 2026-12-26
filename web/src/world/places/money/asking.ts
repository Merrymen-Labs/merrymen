"use client";
/** WHAT THE HOOK WANTS TO BE SURE OF, asked on paper and answered by hand. A second question voids the first, and whoever takes the page away has said no. */
import { useCallback, useEffect, useRef, useState } from "react";

/** A question that waits for its answer: its own words, whole. */
export interface Asked { words: string; answer: (yes: boolean) => void }

export function useAsked() {
  const open = useRef<Asked | null>(null), [asked, setAsked] = useState<Asked | null>(null);
  const ask = useCallback((words: string) => new Promise<boolean>((done) => {
    open.current?.answer(false);
    const mine: Asked = { words, answer: (yes) => { if (open.current !== mine) return; open.current = null; setAsked(null); done(yes); } };
    open.current = mine; setAsked(mine);
  }), []);
  useEffect(() => () => open.current?.answer(false), []);
  return { asked, ask };
}
