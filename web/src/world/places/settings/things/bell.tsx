"use client";
/** SOUND, MOVEMENT AND LANGUAGE. They belong to this browser and need no sign-in; nothing here waits for Keep. */
import { SUPPORTED, type LocaleTag } from "@/lib/locale";
import { Art, Flip, Gold, giggle, play, setCalm, setSound, useCalm, useSound, utter, type ArtName } from "../../../kit";
import { Touch } from "../../../kit/touch";
import { useFrame } from "../../../frame/frame";
import { useLanguagePicker } from "../../../logic/useLanguagePicker";
import { showMeAround } from "../../first/tour-call";
import { useMaybeTent } from "../form";
import { agree, useAllowed } from "../../../voice/allowed";
import type { Speak } from "../figures";
import { Head, Line, Under, useOpenLine } from "../line";
import { ring } from "../scene";
import type { First } from "../tell";

const TASTES: readonly { art: ArtName; sound: Parameters<typeof play>[0]; word: "sound_bell" | "sound_bow" | "sound_wood" | "sound_coin" }[] = [{ art: "bell", sound: "bell", word: "sound_bell" }, { art: "bow", sound: "twang", word: "sound_bow" }, { art: "door", sound: "knock", word: "sound_wood" }, { art: "coin", sound: "clack", word: "sound_coin" }];
/** What was recorded is his own. For every other sentence somebody has to be asked, and who that is stands beside the switch before anything goes there. */
function Everything({ say }: { say: Speak }) { const { service, yes } = useAllowed(); return service ? <Flip on={yes} onFlip={(to) => { agree(to); }} label={say("sound_any")} hint={say("sound_anyM", { service })} /> : null; }
export function Sounds({ say }: { say: Speak }) {
  const on = useSound(), { world } = useFrame();
  return <><Flip on={on} onFlip={(to) => { setSound(to); if (to) { play("bell"); ring(world); giggle(); } }} label={say("sound_l")} />
    {on ? <Everything say={say} /> : null}
    {on ? <p className="s-tastes"><Touch className="s-taste" label={say("sound_voice")} onPress={() => { utter("laugh"); }}><Art name="sound" size={44} /></Touch>{TASTES.map((t) => <Touch key={t.art} className="s-taste" label={say(t.word)} sound={t.sound} onPress={() => { if (t.art === "bell") ring(world); }}><Art name={t.art} size={44} /></Touch>)}</p> : null}</>;
}
export function Calm({ say }: { say: Speak }) { const calm = useCalm(); return <Flip on={calm} onFlip={(to) => { setCalm(to); }} label={say("calm_l")} />; }

/** Every language by the name its own readers have for it. The page opens anew, so a change that nobody kept goes first. */
export function Languages({ say }: { say: Speak }) {
  const { tag, choose } = useLanguagePicker(), waits = useMaybeTent()?.waits ?? null;
  return <><ul className="s-tongues">{SUPPORTED.map((l) => <li key={l.tag} lang={l.tag}><Gold current={l.tag === tag} busy={waits !== null && l.tag !== tag} onPress={() => choose(l.tag as LocaleTag)}>{l.endonym}</Gold></li>)}</ul>{waits ? <p className="s-means s-guard">{waits}</p> : null}</>;
}

/** The whole thing: how he sounds and which language he speaks in one sentence, then whether he moves, then the look around. */
export function Bell({ say }: { say: Speak }) {
  const on = useSound(), calm = useCalm(), { current } = useLanguagePicker(), open = useOpenLine(), one: First = { word: "bell_s", golds: { sound: { text: say(on ? "on" : "off"), line: "sound" }, language: { text: current.endonym, line: "language" } } };
  return <><Head {...one} say={say} />{open === "sound" || open === "language" ? <Under key={open} id={open} say={say}>{open === "sound" ? <Sounds say={say} /> : <Languages say={say} />}</Under> : null}
    <div className="s-lines"><Line id="calm" tale={{ word: calm ? "calm_s1" : "calm_s0", gold: say(calm ? "calm_v1" : "calm_v0") }} say={say}><Calm say={say} /></Line><Line id="tour" tale={{ word: "tour_s", gold: say("tour_v") }} say={say} press={showMeAround} /></div></>;
}
