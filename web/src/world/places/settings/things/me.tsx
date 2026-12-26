"use client";
/** HIS NAME, and a picture that lists show instead of his face. A picture is hung up at once: choosing it is the change. */
import { useState } from "react";
import { AGENT_NAME_RE, normalizeAgentName } from "@/lib/agent-name-rule";
import { Art, Face, Gold, Quill } from "../../../kit";
import { useOwner } from "../../../frame/frame";
import { useShow } from "../../../frame/show";
import type { MyLook } from "../../../logic/looks";
import { useAgentImage } from "../../../logic/useAgentImage";
import { useTent } from "../form";
import { Line } from "../line";
import { unreadable } from "../keep";
import { keepTried, useTried } from "../look/tried";
import type { Speak } from "../figures";

/** His name as it is being written. One that he had before the rule came stays allowed; a new one has to follow it. */
export function useNameWriting(): { shown: string; write: (t: string) => void; bad: boolean; busy: boolean; say: Speak } {
  const { form, f, put, busy, say } = useTent(), kept = String(f.saved.agentName ?? ""), bad = !!form.numError.agentName, [text, setText] = useState(() => String(f.v.agentName ?? "")), good = (t: string) => AGENT_NAME_RE.test(normalizeAgentName(t)) || normalizeAgentName(t) === kept;
  const shown = bad ? text : normalizeAgentName(text) === String(f.v.agentName ?? "") ? text : String(f.v.agentName ?? "");
  return { shown, bad, busy, say, write: (t) => { setText(t); if (good(t)) put("agentName", normalizeAgentName(t)); else unreadable(form, "agentName", say("name_rule")); } };
}
export const NAME_MAX = 24;
export function NameField({ big }: { big?: boolean }) {
  const { shown, write, bad, busy, say } = useNameWriting();
  return <Quill short={!big} value={shown} onChange={write} label={say("name_f")} max={NAME_MAX} autoComplete="off" disabled={busy} error={bad ? say("name_rule") : undefined} />;
}

/** The one that was tried on and not worn. It still stands at the mirror, and here one says what becomes of it. */
export function StillThere({ who, mine, say }: { who: string | null; mine: MyLook; say: Speak }) {
  const t = useTried(who), show = useShow(), [busy, setBusy] = useState(false), [note, setNote] = useState<string | null>(null);
  const wear = async () => { if (!t || busy) return; setBusy(true); const r = await mine.wear(t.look); keepTried(null); setBusy(false); if (r === "server") show.kept(say("mir_worn_all")); else setNote(say("mir_worn_here")); };
  if (!t) return note && <p className="s-means" role="status">{note}</p>;
  return <div className="s-tried"><span className="s-tried-a"><Face slug={who ?? ""} look={t.look} size={62} drawn /></span><p className="s-means">{say.with("tried", { wear: <Gold onPress={() => void wear()} busy={busy}>{say("tried_wear")}</Gold>, old: <Gold onPress={() => keepTried(null)}>{say("tried_old")}</Gold> })}</p></div>;
}

/** A frame on a nail. The picture hangs in it, or his own face looks out of it. */
export function Hung({ kind, say }: { kind: "avatar" | "banner"; say: Speak }) {
  const { mineSlug, stoppedAgent } = useOwner(), slug = mineSlug ?? stoppedAgent?.slug ?? null, { phase, input, busy, error, shown, remove, pick, imageFailed } = useAgentImage({ kind, slug });
  if (phase === "no-agent") return kind === "avatar" ? <p className="s-means">{say("picture_none")}</p> : null;
  return <figure className="s-hung" data-kind={kind} data-busy={busy || undefined}><div className="s-hung-f"><svg viewBox={kind === "avatar" ? "0 0 120 128" : "0 0 220 100"} aria-hidden="true"><path d={kind === "avatar" ? "M60 4L20 24M60 4L100 24" : "M110 3L40 20M110 3L180 20"} stroke="#120f12" strokeWidth={4} strokeLinecap="round" fill="none" /><path d={kind === "avatar" ? "M8 25L111 22L113 121L7 124Z" : "M6 21L213 18L215 93L5 96Z"} fill="#c98a4b" stroke="#120f12" strokeWidth={5} strokeLinejoin="round" /><path d={kind === "avatar" ? "M19 36L100 33L102 110L18 112Z" : "M16 31L203 28L205 83L15 86Z"} fill="#241738" stroke="#120f12" strokeWidth={4} strokeLinejoin="round" /></svg>
      {shown ? /* eslint-disable-next-line @next/next/no-img-element -- our own server, at a size it bounds. */ <img src={shown} alt="" onError={imageFailed} /> : <span className="s-hung-0"><Art name={kind === "avatar" ? "question" : "map"} size={34} /></span>}</div>
    <figcaption><label className="s-pick"><input ref={input} type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={pick} /><span className="mw-gold mw-gold-s"><span className="mw-dots">{busy ? say("picture_busy") : say(kind === "avatar" ? "picture_f" : "banner_f")}</span></span></label>{shown && !busy ? <> <Gold small onPress={() => void remove()}>{say("picture_down")}</Gold></> : null}{error ? <span className="s-guard" role="alert">{error}</span> : null}</figcaption></figure>;
}
export function Pictures({ say }: { say: Speak }) { return <div className="s-hungs"><Hung kind="avatar" say={say} /><Hung kind="banner" say={say} /></div>; }

/** Does a picture hang there? That shows when it can be drawn, and only then is it said. */
export function PictureLine({ say }: { say: Speak }) {
  const { mineSlug, stoppedAgent } = useOwner(), a = useAgentImage({ kind: "avatar", slug: mineSlug ?? stoppedAgent?.slug ?? null }), [seen, setSeen] = useState<string | null>(null); if (a.phase === "no-agent") return null;
  const hangs = a.shown !== null && seen === a.shown;
  return <>{a.shown && !hangs ? /* eslint-disable-next-line @next/next/no-img-element -- our own server, at a size it bounds. */ <img src={a.shown} alt="" hidden onLoad={() => setSeen(a.shown)} onError={a.imageFailed} /> : null}<Line id="picture" tale={hangs ? { word: "picture_s1", gold: say("picture_v1") } : { word: "picture_s0", gold: say("picture_v0") }} say={say}><Pictures say={say} /></Line></>;
}
