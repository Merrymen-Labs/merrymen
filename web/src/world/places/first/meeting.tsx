"use client";
/**
 * MEETING YOURS. Somebody comes, says hello and stays through the whole first visit; another one comes with one tap, and
 * the one before can be called back. Whoever stands there is kept in this browser from their first second.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useFrame } from "../../frame/frame";
import { Gold, Plate, Say } from "../../kit";
import { draftLook, keepDraft } from "../../logic/looks";
import { HearMe } from "../../voice/hear";
import { useWords } from "../../words";
import { Beside, Under } from "./beside";
import { again, comer, type Comer } from "./comers";
import type { Opening } from "./others";
import { fetchBody, usePoof } from "./poof";
import { useDrawn, useOnce, type Drawn } from "./stand";
import { Thing } from "./thing";
import { FIRST } from "./words";

const HELLO = ["mHello0", "mHello1", "mHello2", "mHello3", "mHello4", "mHello5", "mHello6", "mHello7"] as const;
export interface Meeting { one: Comer | null; drawn: Drawn; clouds: ReactNode; words: string | null; hasPrevious: boolean; another(): void; previous(): void; rename(name: string): void; named(): void }

/** `name` is null until this browser has been asked what it remembers. `on`: this is the page where they are met; on the others they only stand there. */
export function useMeeting({ name, on, keepName }: { name: string | null; on: boolean; keepName: (name: string) => void }): Meeting {
  const say = useWords("first", FIRST), { world } = useFrame(), drawn = useDrawn(), [poof, clouds] = usePoof(), [line, setLine] = useState<Comer[]>([]), [at, setAt] = useState(-1), next = useRef<Comer | null>(null), keep = useRef(keepName); keep.current = keepName;
  const one = line[at] ?? null, [renamed, setRenamed] = useState(false), before = useRef("");
  const stand = useCallback((all: Comer[], i: number) => { const c = all[i]!; void poof(c.look.body, () => { setLine(all); setAt(i); setRenamed(false); keepDraft(c.look); keep.current(c.name); }); }, [poof]);

  // Whoever was met here before is still there. Otherwise somebody comes.
  const met = useRef(false); useEffect(() => { if (name === null || met.current) return; met.current = true; const look = draftLook(); stand([look ? again(look, name) : comer(null)], 0); }, [name, stand]);
  // The next one is thrown and dressed while this one is looked at, so nobody waits for them.
  useEffect(() => { if (!one || !on || at !== line.length - 1) return; const c = (next.current = comer(one)); if (drawn !== "drawn") return; const t = setTimeout(() => void fetchBody(c.look.body), 1500); return () => clearTimeout(t); }, [one, on, at, line.length, drawn]);

  const another = () => { if (at < line.length - 1) { stand(line, at + 1); return; } const c = next.current ?? comer(one); stand([...line, one?.typed ? { ...c, name: one.name, typed: true } : c].slice(-24), Math.min(line.length, 23)); };
  const previous = () => { if (at > 0) stand(one?.typed ? line.map((c, i) => (i === at - 1 ? { ...c, name: one.name, typed: true } : c)) : line, at - 1); };
  const rename = (to: string) => { if (!one) return; if (!renamed) before.current = one.name; setRenamed(true); setLine((all) => all.map((c, i) => (i === at ? { ...c, name: to, typed: !!to.trim() } : c))); keep.current(to); };
  const hello = one ? say(HELLO[one.hello % HELLO.length]!) : null, [liked, setLiked] = useState<number | null>(null);
  const named = () => { if (!one || !renamed || !one.name.trim() || before.current === one.name) return; setRenamed(false); setLiked(one.n); if (drawn === "drawn" && on) void world.act({ key: `named:${Date.now()}`, kind: "kept", line: say("mRenamed"), at: Date.now() }); };
  useOnce(on && one ? `came:${one.n}` : null, drawn, () => { if (one && drawn === "drawn") void world.act({ key: `came:${one.n}:${Date.now()}`, kind: one.way, line: hello ?? "", at: Date.now() }); });
  const words = !one ? null : liked === one.n && !renamed ? say("mRenamed") : one.name.trim() ? hello : null;
  return useMemo(() => ({ one, drawn, clouds, words, hasPrevious: at > 0, another, previous, rename, named }), [one, drawn, clouds, words, at, line, renamed]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** What they say. `under`: in a low window their name stands on their left, and the paper hangs under it. */
export function Says({ m, under }: { m: Meeting; under?: boolean }): ReactNode {
  const say = useWords("first", FIRST), { one, words, drawn } = m; if (!one || !words || drawn === "waiting") return null; const seed = one.look.seed, Paper = under ? Under : Beside;
  return <Paper id={`${one.n}:${words}`} seed={seed} more={<span className="fi-hear mw-air"><HearMe words={words} seed={seed}>{say("mHear")}</HearMe></span>}>{words}</Paper>;
}

/** The hill under them. `waits` is said before anybody is asked for a mail or for money. */
export function Meet({ m, field, why, opening, forgets, onKeep, onHave }: { m: Meeting; /** The smallest phones have no sky for a name: it stands here. */ field: ReactNode; /** What it takes, where there is room for it. */ why: boolean; opening: Opening | null; forgets: boolean; onKeep: () => void; onHave: (() => void) | null }): ReactNode {
  const say = useWords("first", FIRST), { wide } = useFrame(), name = m.one?.name.trim() ?? "", long = [...name].length > (wide ? 13 : 9);
  return <>
    <Say size={field ? "m" : "l"}>{say("mHead")}</Say>
    {field}
    {why ? <p className="fi-text">{say("mWhy")}</p> : null}
    <Waits opening={opening} />
    <div className="fi-meet" data-long={long ? "" : undefined}>
      <Thing art="die" sound="knock" onPress={m.another}>{say("mAnother")}</Thing>
      <div className="fi-meet-keep"><Plate small={long && !wide} onPress={onKeep} busy={!m.one}>{name ? say("mKeep", { name }) : say("mKeepNobody")}</Plate></div>
      <Thing art="mirror" href="/wardrobe">{say("mLook")}</Thing>
    </div>
    {forgets ? <p className="fi-text fi-warn" role="status">{say("mForget")}</p> : null}
    <p className="fi-golds fi-golds-3"><span data-off={m.hasPrevious ? undefined : ""}><Gold small onPress={m.previous}>{say("mPrevious")}</Gold></span>{onHave ? <Gold small onPress={onHave}>{say("mHave")}</Gold> : null}</p>
  </>;
}
/** Only a server that says it is open leaves this away: not knowing is not the same as open. It comes up under what is being read already, and takes nothing from it. */
export function Waits({ opening }: { opening: Opening | null }): ReactNode { const say = useWords("first", FIRST), open = opening === "trade" || opening === null; return <div role="status">{open ? null : <p className="fi-text fi-waits fi-comes">{say("mWait")}</p>}</div>; }
