"use client";
/** THE LANGUAGE, by its own name: whoever needs another one cannot read this one. Choosing loads the page again. */
import type { ReactNode } from "react";
import { SUPPORTED } from "@/lib/locale";
import { Gold } from "../../kit";
import { useLanguagePicker } from "../../logic/useLanguagePicker";
import { useWords } from "../../words";
import { FIRST } from "./words";

/** Every language by its own name. */
function List({ l, before }: { l: ReturnType<typeof useLanguagePicker>; before?: () => void }): ReactNode { return <>{SUPPORTED.map((s) => <Gold key={s.tag} small current={s.tag === l.tag} onPress={() => { if (s.tag !== l.tag) before?.(); l.choose(s.tag); }}><span lang={s.tag}>{s.endonym}</span></Gold>)}</>; }

/** One word at the foot of a page that opens the list beside it. */
export function Tongues(): ReactNode {
  const say = useWords("first", FIRST), l = useLanguagePicker();
  return <span ref={(e) => { l.box.current = e as unknown as HTMLDivElement; }} className="fi-tongue"><Gold small onPress={l.toggle} expanded={l.open} label={`${say("vTongue")}: ${l.current.endonym}`}>{l.current.endonym}</Gold>{l.open ? <span className="fi-tongues" role="group" aria-label={say("vTongue")}><List l={l} /></span> : null}</span>;
}

/** The list alone, where somebody else opens and closes it. `before` runs right before the page loads again. */
export function TongueList({ before }: { before: () => void }): ReactNode { const l = useLanguagePicker(); return <div className="fi-t-list"><List l={l} before={before} /></div>; }
/** The language that is spoken now, as the word that opens the list. */
export function TongueWord({ onPress }: { onPress: () => void }): ReactNode { const say = useWords("first", FIRST), { current } = useLanguagePicker(); return <Gold small onPress={onPress} label={`${say("vTongue")}: ${current.endonym}`}>{current.endonym}</Gold>; }
