"use client";
/**
 * THE LINE UNDER THE SENTENCE: whatever wants an owner's eye, the most important first, and a number for the rest. Which
 * one goes first, and which are not said at all, is decided in logic/note.ts; here the facts are gathered and worded.
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ENERGY_NOTICE_PREFIX } from "@merrymen/core";
import { loadTier } from "@/terminal/tier";
import { energyView, workerSaysFull } from "@/terminal/energy-view";
import { resignPromptApplies } from "@/terminal/resign-prompt-state";
import { isCircleStrategyId } from "@/terminal/strategy";
import { count } from "@/lib/format";
import { useFrame, useOwner } from "../../frame/frame";
import { Posted, useNotice } from "../../frame/notice";
import { useNow } from "../../frame/now";
import { useActing, useNews } from "../../frame/show";
import { Gold } from "../../kit";
import { Touch } from "../../kit/touch";
import { amount } from "../../logic/amount";
import { clock, day, when } from "../../logic/at";
import { notesOf, warningOf, type Note } from "../../logic/note";
import { planNote, planOf, RESTS_SAID } from "../../logic/plan";
import { onItsWay } from "../../logic/sentence";
import { knownSince } from "../../logic/since";
import { useWords } from "../../words";
import { tookLately, wasSent } from "../money/sent";
import { useNameless } from "./nameless";
import { HOME } from "./words";
import { lackOf, noFeeKey } from "./worth";

/** What was put away, on this device. It is about what was read, not about whom: the keys name the thing itself. */
const AWAY = "merrymen.notes.away.v1", NEW = "2027";
const kept = (): string[] => { try { const a = JSON.parse(localStorage.getItem(AWAY) ?? "[]"); return Array.isArray(a) ? a.filter((x): x is string => typeof x === "string") : []; } catch { return []; } };

const UNREAD = { all: "nUnreached", mine: "nUnreadMine", market: "nUnreadMarket", both: "nUnreadBoth" } as const;

export default function Notes() {
  const o = useOwner(), { s, feed, nowMs, owner } = useNow(), { missed, moved, wanted, seen } = useNews(), acting = useActing(), { go } = useFrame(), say = useWords("home", HOME), { notice } = useNotice(), status = o.account?.status;
  const nameless = useNameless(o.mine), [away, setAway] = useState<string[]>([]), [since, setSince] = useState<number | null>(null), [open, setOpen] = useState(false), [telegram, setTelegram] = useState<"link" | "refused" | "setup" | null>(null), [held, setHeld] = useState(false), [lock, setLock] = useState<{ need: number; have: number } | null>(null);
  useEffect(() => { setAway(kept()); setSince(knownSince()); }, []);

  // A way of trading that needs $MERRYMEN: the count is asked for only where it matters, and an unread one says nothing.
  const circle = isCircleStrategyId(o.mine?.glance.id ?? "") && !o.recovery && !workerSaysFull(status?.energy);
  useEffect(() => { setLock(null); if (!circle || !owner) return; let off = false; void loadTier().then((t) => { if (!off && t.why === "ok" && !t.bonusStrategies && t.tokens !== null) setLock({ need: t.needTokens, have: t.tokens }); }); return () => { off = true; }; }, [circle, owner]);
  // One look at Telegram per visit. Its own page does the rest.
  const exists = status?.exists === true;
  useEffect(() => {
    if (!exists || !owner) return; let off = false;
    void import("@/terminal/agent-status").then(async ({ telegramRow, heldNotice }) => { const r = await fetch("/api/telegram"); if (!r.ok) return; const all = await r.json(), row = telegramRow(all); if (off) return; setHeld(row.kind === "held" || heldNotice(all, row) !== null); setTelegram(row.kind === "no-token" ? "setup" : row.kind === "unlinked" && row.linkCode ? "link" : row.kind === "not-listening" && row.why === "revoked" ? "refused" : null); }).catch(() => { /* unread: nothing is said about it */ });
    return () => { off = true; };
  }, [exists, owner]);

  const plan = o.recovery ? null : planOf(status), energy = o.recovery ? null : status?.energy ?? null, spent = energyView(energy, nowMs / 1000), feeIsThere = status?.gasSponsored === true || /[1-9]/.test(status?.balances?.ethWei ?? "");
  const warning = useMemo(() => warningOf((feed?.warnings ?? []).filter((w) => !w.text.startsWith(ENERGY_NOTICE_PREFIX)), feeIsThere, new Set(away)), [feed, feeIsThere, away]);
  // What they took out themselves is told as theirs, at once; only what nobody here sent is asked about.
  const box = status?.grant?.smartAccount, took = tookLately(box, nowMs), mineOut = moved?.way === "out" && wasSent(moved, box);
  const notes = useMemo(() => notesOf({
    sentence: s.kind, outage: o.banner, held: held && !o.recovery, notice, sent: onItsWay(feed), waiting: o.chat.waiting, short: lackOf(o.account, o.autonomy.rule), endsIn: o.autonomy.expiresSoon?.days ?? null,
    oldRules: resignPromptApplies({ exists, grantedAt: status?.grant?.grantedAt ?? null, canSign: true }), wanted, lock,
    price: planNote(plan, nowMs / 1000), energyBackAt: spent.kind !== "none" && spent.spent && energy ? energy.resetsAt * 1000 : null, warning: warning && { text: warning.text, atMs: warning.atMs }, missed, moved: moved && !mineOut ? moved : took && { ...took, way: "out" }, telegram,
    nameless: nameless.ask ? o.mine?.slug ?? "unlinked" : null, fresh: since !== null && status?.grant?.grantedAt && status.grant.grantedAt * 1000 < since ? NEW : null,
  }, nowMs, new Set(away)), [s.kind, o.banner, held, o.recovery, notice, feed, o.chat.waiting, o.account, o.autonomy.rule, o.autonomy.expiresSoon, exists, status?.grant?.grantedAt, wanted, lock, plan, spent.kind, energy, warning, missed, moved, mineOut, took?.atMs, telegram, nameless.ask, o.mine?.slug, since, away, nowMs]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (mineOut) seen("left"); }, [mineOut]); // eslint-disable-line react-hooks/exhaustive-deps
  const put = (n: Note) => { if (n.kind === "missed" || n.kind === "came" || n.kind === "left") seen(n.kind); if (n.kind === "name") nameless.went(); const next = [...away.filter((k) => k !== n.key), n.key].slice(-60); setAway(next); try { localStorage.setItem(AWAY, JSON.stringify(next)); } catch { /* for this visit only */ } };
  if (!notes.length) return null; const first = notes[0]!, rest = notes.slice(1);
  const renew = <Gold small onPress={() => go(o.resignHref)}>{say("renew")}</Gold>;
  const words = (n: Note): ReactNode => {
    switch (n.kind) {
      case "unreached": return <>{say(UNREAD[n.what ?? "all"])} <Again at={o.banner?.nextAt ?? null} busy={o.banner?.inFlight ?? false} say={say} /> <Gold small busy={o.banner?.inFlight ?? false} onPress={o.clockShell.retryFailing}>{say("retry")}</Gold>{n.atMs ? <span className="home-dim"> {say("nOld", { time: when(n.atMs, nowMs) })}</span> : null}</>;
      case "held": return say("nHeld");
      case "left": return took && n.atMs === took.atMs ? say("nTook", { usd: amount(n.usd!), time: clock(n.atMs) }) : say.with("nLeft", { time: clock(n.atMs!), usd: <b>{amount(n.usd!)}</b>, stop: <Gold small onPress={() => go("/home#stop")}>{say("nLeftStop")}</Gold> });
      case "notice": return null;
      case "sent": return say("nSent", { coin: n.trade?.symbol ?? n.trade?.name ?? say("aCoin") });
      case "answered": return <>{say(n.about === "order" ? "nOrder" : n.about === "failed" ? "nNoAnswer" : "nAnswer")} <Gold small href="/agent">{say(n.about === "failed" ? "nAnswerWhy" : "nAnswerRead")}</Gold></>;
      case "short": return n.lack === "ether" ? <>{say(noFeeKey(o.account))} <Gold small href="/deposit#ether">{say("addEther")}</Gold></> : <>{say("noMoney")} <Gold small href="/deposit">{say("addMoney")}</Gold></>;
      case "ending": return /* he is saying it himself right above */ acting?.item.kind === "expiring" ? renew : say.with(n.n === 0 ? "nEnding0" : n.n === 1 ? "nEnding1" : "nEnding", { n: n.n!, renew });
      case "old-rules": return say.with("nOldRules", { renew });
      case "wanted": return say.with("nWanted", { coins: <Gold small href="/home#wants">{say(n.n === 1 ? "nWanted1" : "nWantedN", { n: n.n! })}</Gold> });
      case "lock": return <>{say("nLock", { need: count(n.need!), have: count(Math.floor(n.have!)) })} <Gold small href="/money#merrymen">{say("nLockHow")}</Gold> <Gold small href="/settings#agent-settings">{say("nLockOther")}</Gold></>;
      case "price": return <>{say(n.rests ? RESTS_SAID[n.end!] : n.end === "paid" ? "nPaid" : "nFree", { day: day(n.atMs!, nowMs) })} <Gold small href="/money#energy">{say(n.rests ? "nRestsMore" : "nPaidMore")}</Gold></>;
      case "energy": return <>{say("nEnergy", { time: when(n.atMs!, nowMs) })} <Gold small href="/money#energy">{say("nEnergyMore")}</Gold></>;
      case "warning": return <>{n.text}{n.atMs ? <span className="home-dim"> {when(n.atMs, nowMs)}</span> : null}</>;
      case "missed": return say.with("nMissed", { n: n.n!, show: <Gold small onPress={() => { seen("missed"); go("/home#trades"); }}>{say("nMissedShow")}</Gold> });
      case "came": return say.with("nCame", { usd: <Gold small href="/money">{amount(n.usd!)}</Gold> });
      case "name": return <Gold small href="/settings#name" onPress={nameless.went}>{say("nameMe")}</Gold>;
      case "telegram": return say.with(n.step === "link" ? "nTgLink" : n.step === "refused" ? "nTgRefused" : "nTgSetup", { go: <Gold small href="/settings#telegram">{say("nTgGo")}</Gold> });
      case "new": return say.with("nNew", { go: <Gold small onPress={() => { put(n); window.dispatchEvent(new Event("merrymen:tour")); }}>{say("nNewGo")}</Gold> });
    }
  };
  const row = (n: Note, more?: ReactNode) => n.kind === "notice" ? <li key={n.key}><Posted more={more} /></li>
    : <li key={n.key} data-kind={n.kind}><p>{words(n)}{more}</p>{n.away && <Touch className="home-x" label={say("nAway")} sound="paper" onPress={() => put(n)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4.5L15.5 16M15.8 4L4.6 15.6" /></svg></Touch>}</li>;
  return <ul className="home-notes" data-open={open || undefined}>{row(first, rest.length ? <> <Gold small expanded={open} label={open ? say("nFewer") : say("nMoreLabel", { n: rest.length })} onPress={() => setOpen(!open)}>{open ? say("nFewer") : say("nMore", { n: rest.length })}</Gold></> : null)}{open && rest.map((n) => row(n))}</ul>;
}

/** Seconds until it is tried again. It counts by itself: nobody else is drawn anew for it. */
function Again({ at, busy, say }: { at: number | null; busy: boolean; say: ReturnType<typeof useWords<typeof HOME>> }) {
  const [, tick] = useState(0); useEffect(() => { const id = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(id); }, []);
  const left = at === null ? 0 : Math.ceil((at - Date.now()) / 1000); return <>{busy || left <= 0 ? say("nAgainNow") : say("nAgain", { n: left })}</>;
}
