"use client";
/**
 * WHAT STANDS IN THE WAY, one short note at a time under his name, each with the one word that helps. How he himself is
 * comes from the same place as Home's sentence (logic/sentence.ts) and is said with Home's own words, so that the two never
 * tell it differently. What the talk alone knows comes from `useTalk`: a way of trading that is locked, his energy, and
 * the last thing his worker warned of.
 */
import { useState, type ReactNode } from "react";
import { count } from "@/lib/format";
import { useFrame, useOwner } from "../../../frame/frame";
import { useNow } from "../../../frame/now";
import { Gold } from "../../../kit";
import { clock, day, when } from "../../../logic/at";
import { planNote, planOf, RESTS_SAID } from "../../../logic/plan";
import { REFUSED, refusedKey } from "../../../logic/refusals";
import type { Kind, Touch } from "../../../logic/sentence";
import type { Talk } from "../../../logic/useTalk";
import { Spoken, useWords } from "../../../words";
import { HOME } from "../words";
import { lackOf, noFeeKey, unreachedKey } from "../worth";
import { HOMETALK } from "./words";

type Key = keyof typeof HOME;
/** Only what is in the way. What he last did is Home's to say. */
const IS: Partial<Record<Kind, [head: Key, why?: Key]>> = {
  unreached: ["unreached"], check: ["check", "checkWhy"], stopped: ["stopped"], picked: ["picked"], "picked-late": ["late", "lateWhy"], old: ["old"], chain: ["chain"], wide: ["wide"], held: ["held", "heldWhy"],
  "not-open": ["notOpen", "notOpenWhy"], "no-executor": ["noExecutor", "noExecutorWhy"], "switched-off": ["switchedOff"], "no-money": ["noMoney"], "no-fee": ["noFee"], unread: ["unread"],
};
const DOES: Partial<Record<Touch, [Key, string | null]>> = { renew: ["renew", null], chain: ["signChain", null], smaller: ["fewer", "/settings#token"], "turn-on": ["turnOn", "/settings#real-money"], "add-money": ["addMoney", "/deposit"], "add-ether": ["addEther", "/deposit#ether"] };

export function InTheWay({ t }: { t: Talk }) {
  const o = useOwner(), { s, nowMs } = useNow(), { go } = useFrame(), home = useWords("home", HOME), say = useWords("talk", HOMETALK), no = useWords("refused", REFUSED), [open, setOpen] = useState(false);
  const notes: { key: string; text: ReactNode }[] = [], add = (key: string, text: ReactNode, does?: ReactNode) => notes.push({ key, text: <>{text}{does ? <> {does}</> : null}</> }), sign = () => go(o.resignHref);

  // ── how he is ──
  const does = s.touch ? DOES[s.touch] : undefined, fix = does ? does[1] ? <Gold small href={does[1]}>{home(does[0])}</Gold> : <Gold small onPress={sign}>{home(does[0])}</Gold> : null, is = IS[s.kind];
  // Fewer coins alone change nothing: the permission is signed anew either way, as on Home.
  const helps = s.touch === "smaller" ? <><Gold small onPress={sign}>{home("renew")}</Gold> {fix}</> : fix;
  if (s.kind === "ended") add("ended", s.atMs === null ? home("endedSome") : home("ended", { day: day(s.atMs, nowMs) }), fix);
  else if (s.kind === "silent") add("silent", s.atMs === null ? home("silentSome") : home("silent", { when: when(s.atMs, nowMs) }), home("silentWhy"));
  else if (s.kind === "stopping") add("stopping", s.atMs === null ? home("sending") : home("stopping", { time: clock(s.atMs) }));
  else if (is) add(s.kind, home(s.kind === "no-fee" ? noFeeKey(o.account) : s.kind === "unreached" ? unreachedKey(o.banner) : is[0]), helps ?? (is[1] ? home(is[1]) : null));
  // The talk's own verdicts, for the moment in which Home has not caught up with them.
  else if (t.renewal) add("ended", home("endedSome"), <Gold small onPress={sign}>{home("renew")}</Gold>);
  else if (t.recovery) add("check", home("check"), home("checkWhy"));
  else if (t.blocked && !t.blockerIsStale) { const rule = refusedKey(o.account?.status.liveBlocker); add("blocked", rule ? no(rule) : <Spoken>{t.blocked.say}</Spoken>, t.blocked.resign ? <Gold small onPress={sign}>{say("signAgain")}</Gold> : null); }
  else if (t.silence) add("silent", home("silentSome"), home("silentWhy"));

  // ── what comes on top of it ──
  const lack = s.kind === "silent" ? lackOf(o.account, o.autonomy.rule) : null;
  if (lack) add("short", home(lack === "ether" ? noFeeKey(o.account) : "noMoney"), <Gold small href={lack === "ether" ? "/deposit#ether" : "/deposit"}>{home(lack === "ether" ? "addEther" : "addMoney")}</Gold>);
  const ends = t.recovery ? null : t.displayedAutonomy.expiresSoon?.days ?? null, renew = <Gold small onPress={sign}>{home("renew")}</Gold>;
  if (ends !== null && !t.renewal) add("ending", home.with(ends === 0 ? "nEnding0" : ends === 1 ? "nEnding1" : "nEnding", { n: ends, renew }));
  const price = t.recovery ? null : planNote(planOf(o.account?.status), nowMs / 1000), rests = price?.rests ? price : null;
  if (rests) add("price", home(RESTS_SAID[rests.end], { day: day(rests.until * 1000, nowMs) }), <Gold small href="/money#energy">{home("nRestsMore")}</Gold>);
  if (t.circleLocked && t.tier) {
    const need = count(t.tier.needTokens), how = <Gold small href="/money#merrymen">{home("nLockHow")}</Gold>;
    add("lock", t.tier.why === "unreadable" ? say("lockUnread") : t.tier.tokens === null ? say("lockHaveUnread", { need }) : home("nLock", { need, have: count(Math.floor(t.tier.tokens)) }), <>{how} <Gold small href="/settings#agent-settings">{home("nLockOther")}</Gold></>);
  } else if (t.energyNow.kind !== "none" && !t.recovery && !rests) {
    const e = t.energyNow, back = o.account?.status.energy?.resetsAt, more = <Gold small href="/money#energy">{home("nEnergyMore")}</Gold>;
    add("energy", e.spent && back ? home("nEnergy", { time: when(back * 1000, nowMs) }) : say(e.kind === "unread" ? "energyUnread" : "energyLow"), more);
  }
  if (t.notice && !t.recovery && !t.blocked && !t.circleLocked) add("notice", t.notice.message);

  if (!notes.length) return null; const rest = notes.length - 1;
  return <ul className="t-notes" data-open={open || undefined}>{notes.slice(0, open ? undefined : 1).map((n, i) => <li key={n.key}>{n.text}{i === 0 && rest > 0 ? <> <Gold small expanded={open} label={open ? say("fewer") : say("moreLabel", { n: rest })} onPress={() => setOpen(!open)}>{open ? say("fewer") : say("more", { n: rest })}</Gold></> : null}</li>)}</ul>;
}
