"use client";
/**
 * BEFORE THE MIRROR. He stands there in full height and lets himself be turned with a finger. On the line below hang the
 * six parts of him, each as it is now; what is taken from the palette is thrown at him and is his when it lands. The die
 * turns him into somebody new, but for the parts that a peg holds. Nothing is worn for others until "Wear it".
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Bubble, Gold, Mist, play, Why } from "../../kit";
import { move, rest } from "../../kit/hand";
import type { Move } from "../../engine/moves";
import { useFrame, useOwner } from "../../frame/frame";
import { useGuest } from "../../frame/him";
import { InSky, OnHill, Pin } from "../../frame/hill";
import { useShow } from "../../frame/show";
import { draftLook, type MyLook } from "../../logic/looks";
import { lookOf, type Look } from "../../look";
import { useWords } from "../../words";
import { useMaybeTent, type Phase } from "./form";
import { Keeper } from "./keeper";
import { Choices, keepPart, lastParts, type Choose, type Parts } from "./look/choices";
import { Die, Ledge, Ring, Signpost } from "./look/ledge";
import { allPinned, remember, same, shuffled, SLIPS, type Slip } from "./look/parts";
import { SkyName } from "./look/sky-name";
import { Slips } from "./look/slips";
import { keepTried, triedBy } from "./look/tried";
import { Turning } from "./look/turning";
import { fetchBody, throwAt, useWhirl } from "./look/whirl";
import { LYING } from "./glide";
import { scene } from "./scene";
import { Pull, SkyWord } from "./stage";
import { PictureLine } from "./things/me";
import { SETTINGS, type Word } from "./words";

const roll = () => crypto.getRandomValues(new Uint32Array(1))[0]!;
/** What he says when he has become somebody else, and what he can do for fun. Never the same twice running. */
const LINES: readonly Word[] = ["mir_new1", "mir_new2", "mir_new3", "mir_new4", "mir_new5", "mir_new6", "mir_new7", "mir_new8"], MOVES: readonly Move[] = ["dance", "wave", "flip", "stretch", "laugh", "jumpUp", "fold", "roll", "thumb"];
const another = <T,>(all: readonly T[], last: T | null): T => { const rest = all.filter((x) => x !== last); return rest[roll() % rest.length]!; };
/** Did anybody turn him yet? Then nobody has to be told that he can be turned. */
let turned = false, moves = 0;

/** Whose face this is: the agent, or on an own machine its account; "draft" for the one who is not there yet; null while nobody knows. */
export function useWho(phase: Phase): string | null { const { account, mineSlug, stoppedAgent } = useOwner(); return mineSlug ?? stoppedAgent?.slug ?? (account && !account.session.hosted ? account.status.grant?.smartAccount ?? null : null) ?? (phase.kind === "out" || (account && account.status?.exists === false) ? "draft" : null); }

export function Mirror({ phase, mine }: { phase: Phase; mine: MyLook }) {
  const say = useWords("settings", SETTINGS), f = useFrame(), { world, here, wide } = f, tent = useMaybeTent(), show = useShow(), who = useWho(phase);
  const [born, setBorn] = useState(() => (f.sent ? null : draftLook()) ?? lookOf("")), [wore, setWore] = useState<Look | null>(null), his = wore ?? (who === "draft" ? born : mine.look);
  const [draft, setDraft] = useState<Look | null>(null), [past, setPast] = useState<readonly Look[]>([]), [pins, setPins] = useState<ReadonlySet<Slip>>(() => new Set()), [slip, setSlip] = useState<Slip>(() => (SLIPS as readonly string[]).includes(here.open ?? "") ? (here.open as Slip) : "body"), [parts, setParts] = useState<Parts>(lastParts);
  const look = draft ?? his, other = !!draft && !!his && !same(draft, his), [thrown, setThrown] = useState(0), [busy, setBusy] = useState(false), [stuck, setStuck] = useState(false), [seen, setSeen] = useState(turned), [writing, setWriting] = useState(false), air = useRef<HTMLDivElement>(null);

  // The page that a server sent knows nothing of what this browser keeps, so that is looked up right after it.
  useEffect(() => { const d = draftLook(); if (d) setBorn((b) => (same(b, d) ? b : d)); }, []); useEffect(() => { if ((SLIPS as readonly string[]).includes(here.open ?? "")) setSlip(here.open as Slip); }, [here.open]);
  // What was tried on and left here is on him again.
  const met = useRef<string | null>(null); useEffect(() => { if (!who || met.current === who) return; met.current = who; const t = triedBy(who); setWore(null); setDraft(t?.look ?? null); setPast(t?.past ?? []); if (t) setPins(new Set(t.pins)); }, [who]);
  useEffect(() => { if (who && met.current === who) keepTried(draft && other ? { who, look: draft, past, pins: [...pins] } : null); }, [who, draft, other, past, pins]);

  // He stands before the mirror, and whoever is tried on stands there instead of him. What is chosen for the face is looked at from near.
  const guest = draft ?? (who === "draft" || wore ? his : null); useGuest(guest); const spot = writing || slip === "body" ? "mirror" : slip === "eyes" || slip === "marks" || slip === "hair" || (slip === "worn" && (parts.worn === "head" || parts.worn === "face")) ? "face" : "dress"; useEffect(() => { world.go("settings", spot); }, [world, spot]);
  const [deg, setDeg] = useState(0), [turning] = useState(() => new Turning((x) => { scene(world, { front: "mirror", turn: x }); if (!x) setDeg(0); })); turning.calm = f.calm;
  const step = useCallback((dt: number) => turning.step(dt), [turning]), goOn = useCallback(() => move(step), [step]); useEffect(() => { scene(world, { front: "mirror", turn: 0 }); return () => { rest(step); scene(world, { turn: 0 }); }; }, [world, step]);
  const [spun, whirling] = useWhirl(turning), whirl = useCallback<typeof spun>((a, b, swap) => { goOn(); return spun(a, b, swap); }, [spun, goOn]), saw = () => { turned = true; setSeen(true); };
  useEffect(() => { const t = setTimeout(() => { for (const b of ["robin", "wren", "john"] as const) void fetchBody(b); }, 2600); return () => clearTimeout(t); }, []);

  // What he says to it.
  const [line, setLine] = useState<{ n: number; text: string; going: boolean } | null>(null), count = useRef(0), last = useRef<Word | null>(null), hush = useRef<ReturnType<typeof setTimeout>>(undefined);
  const mumble = useCallback((text: string, ms = 2600) => { clearTimeout(hush.current); setLine({ n: ++count.current, text, going: false }); hush.current = setTimeout(() => { setLine((l) => (l ? { ...l, going: true } : l)); hush.current = setTimeout(() => setLine(null), 220); }, ms); }, []); useEffect(() => () => clearTimeout(hush.current), []);

  /** The look that was asked for last, also while it is still in the air. */
  const want = useRef<Look | null>(look); useEffect(() => { want.current = draft ?? his; }, [draft, his]);
  const put = (to: Look) => setDraft(his && same(to, his) ? null : to);
  const choose: Choose = (from, change, paint, at) => {
    const now = want.current; if (!now) return; const to = change(now); if (same(to, now)) return; want.current = to; setPast((p) => remember(p, now)); setStuck(false);
    if (to.body !== now.body) { void whirl(now, to, () => put(to)); return; }
    const p = world.headAt(at === "head" ? "me" : "me:chest", { x: 0, y: 0, in: false, unit: 0 }); void throwAt(air.current, from, p?.in && world.live ? { x: p.x, y: p.y + (at === "head" ? 0 : p.unit * 0.02) } : null, paint, f.calm).then(() => put(want.current ?? to));
  };
  const die = () => {
    const now = want.current; if (!now) return; const n = thrown + 1; setThrown(n); if (allPinned(pins)) { setStuck(true); play("dull"); mumble(say("mir_stuck"), 4200); return; } setStuck(false);
    const to = shuffled(now, pins, roll); want.current = to; setPast((p) => remember(p, now)); void whirl(now, to, () => put(to)).then(() => { if (n % 3 !== 1) return; const w = another(LINES, last.current); last.current = w; mumble(say(w)); });
  };
  const goTo = (to: Look, back: readonly Look[]) => { const now = want.current; if (!now) return; want.current = to; setPast(back); setStuck(false); if (to.body !== now.body) void whirl(now, to, () => put(to)); else put(to); };
  const wear = async () => { if (!draft || busy) return; setBusy(true); const to = draft, r = await mine.wear(to); setBusy(false); setWore(to); setDraft(null); setPast([]); if (r === "server") show.kept(say("mir_worn_all")); else mumble(say("mir_worn_here"), 4200); };
  const pin = (s: Slip) => { setStuck(false); setPins((p) => { const q = new Set(p); if (!q.delete(s)) { q.add(s); if (!p.size) mumble(say("mir_held"), 3200); } return q; }); };
  const trick = () => { const name = another(MOVES, lastMove.current); lastMove.current = name; scene(world, { move: { n: ++moves, name } }); }, lastMove = useRef<Move | null>(null);

  // Arrows turn him while nobody walks through a row of choices.
  const turnBy = useCallback((by: number) => { saw(); setDeg(Math.round((((turning.x + by * 0.8) * 180) / Math.PI + 180 + 3600) % 360) - 180); turning.nudge(by * 0.8); goOn(); }, [turning, goOn]);
  useEffect(() => { const on = (e: KeyboardEvent) => { if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || f.locked) return; const el = e.target as HTMLElement | null, by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!by || el?.closest('input,textarea,select,[contenteditable],[role="radiogroup"],[role="dialog"]')) return; e.preventDefault(); turnBy(by); }; window.addEventListener("keydown", on); return () => window.removeEventListener("keydown", on); }, [turnBy, f.locked]);

  const name = String(tent?.f.v.agentName ?? ""), reading = !look, away = spot !== "mirror" && !(wide && spot === "face");
  return <>
    <InSky className="s-insky"><div className="s-namely" data-away={away || undefined} onFocus={() => setWriting(true)} onBlur={() => setWriting(false)}>{tent ? <SkyName key={tent.form.view.owner ?? ""} /> : <div aria-hidden="true"><SkyWord text={say("me_sky")} land /></div>}</div></InSky>
    {f.locked ? null : <Pull onGrab={() => { saw(); turning.grab(performance.now()); goOn(); }} onDrag={(dx, t) => turning.drag(dx, t)} onDrop={() => { turning.drop(performance.now()); goOn(); }} />}
    {whirling}{reading ? null : <Ledge><Die say={say} thrown={thrown} stuck={stuck} onThrow={die} onBack={past.length ? () => goTo(past.at(-1)!, past.slice(0, -1)) : null} />{other ? <Signpost say={say} busy={busy} onWear={() => void wear()} onOld={() => { if (his) goTo(his, []); }} /> : null}</Ledge>}
    <div className="s-air" ref={air} aria-hidden="true" />
    <OnHill label={say("me_sky")} title={name || say("meShort")} top={wide ? "half" : f.h < 480 ? Math.max(392, LYING(f.h)) : f.low === 2 ? 392 : 426} className="s s-mirror">
      <h1 className="mw-sr">{say("me_sky")}</h1>
      {reading ? phase.kind === "unread" ? <Why>{say("mir_unread")}</Why> : <Mist>{say("mir_reading")}</Mist> : <>
        <Slips look={look} slip={slip} pins={pins} thrown={thrown} onSlip={setSlip} onPin={pin} say={say} />
        <div className="s-choices" key={slip}><Choices slip={slip} look={look} parts={parts} onPart={(s, p) => setParts(keepPart(s, p))} choose={choose} say={say} /></div>
        <div className="s-mirror-more"><p className="s-trick"><Gold small onPress={trick}>{say("mir_move")}</Gold> <span className="s-trick-m">{say("mir_fun")}</span></p>{phase.kind !== "out" && <PictureLine say={say} />}</div>
      </>}
    </OnHill>
    {!reading && spot !== "face" && <Pin at="me" up={-0.9}><Ring say={say} x={deg} seen={seen} onTurn={turnBy} /></Pin>}
    {line && <Pin at="me" className="s-said" dx={wide ? 190 : 116} dy={wide ? -30 : f.low === 2 ? (f.h < 480 ? -12 : f.w < 345 ? 12 : 26) : -6} keep={10} else={{ x: 0.66, y: 0.4 }}><Bubble key={line.n} small tail="left" seed={who ?? ""} leaving={line.going}>{line.text}</Bubble></Pin>}
    {tent && <Keeper />}
  </>;
}
