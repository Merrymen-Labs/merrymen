"use client";
/**
 * WHAT WHOEVER LAUNCHED IT WROTE ABOUT IT, folded away and in quotes: theirs, not ours. Every link is written out as the
 * place it leads to, so nobody goes anywhere they could not read before (logic/own-words.ts).
 */
import { Fold } from "../../kit";
import { Touch } from "../../kit/touch";
import type { OwnWords } from "../../logic/own-words";
import type { CoinWords } from "./facts";

export function Maker({ own, say }: { own: OwnWords | null; say: CoinWords }) {
  if (!own) return <p className="mk-small mk-maker-none">{say("makerUnread")}</p>; if (own.silent) return <p className="mk-small mk-maker-none">{say("makerSilent")}</p>; if (!own.says && !own.links.length) return null;
  return <div className="mk-maker"><Fold label={say("makerSays")}>
    {own.says ? <><blockquote className="mk-said">{own.says}</blockquote><p className="mk-small">{say("makerNote")}</p></> : null}
    {own.links.length ? <><p className="mk-leads"><span>{say("makerLinks")}</span>{own.links.map((l) => <Touch key={l.href} href={l.href} className="mw-gold mk-lead" label={say("linkSaid", { kind: say(l.kind), address: l.shown })}><span className="mw-dots">{l.shown}</span></Touch>)}</p><p className="mk-small">{say("makerOut")}</p></> : null}
  </Fold></div>;
}
