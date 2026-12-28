"use client";
/**
 * ONE FORM FOR THE WHOLE TENT, from walking in until walking out. Every line asks here how a setting stands and puts its
 * change in here; the ribbon keeps or undoes all of it together. What the server gave back is what is shown afterwards,
 * never what was typed, and what it left out is named.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { liveHoldOf, realTradingHeld } from "@/lib/live-trading-words";
import { telegramRow } from "@/terminal/agent-status";
import { useOwner } from "../../frame/frame";
import { useShow } from "../../frame/show";
import { useMyLook } from "../../logic/looks";
import { UNHEARD } from "../../logic/settings-save";
import { useSettingsForm } from "../../logic/useSettingsForm";
import { useTelegramCreate, type TelegramCreate } from "../../logic/useTelegramCreate";
import type { Look } from "../../look";
import { useSpoken, useWords } from "../../words";
import type { Speak } from "./figures";
import { changesOf, missed, put as putInto, savedOf, SECRETS, standing, undo as undoAll, type Change, type Form } from "./keep";
import { LINE_IDS, LINES, type LineId } from "./table";
import { plainly, tell, type Facts } from "./tell";
import { SETTINGS, type Word } from "./words";

export type KeepState = "none" | "open" | "saving" | "kept" | "failed";
export interface Tent {
  form: Form; f: Facts; changes: Change[]; busy: boolean; state: KeepState;
  /** What became of the last Keep, whole sentences. */
  notes: string[];
  /** So many changes were found here again, not kept, from the last visit. 0 as soon as anything else is changed. */
  found: number;
  put(key: string, value: unknown): void;
  keep(): void; undo(): void;
  /** For ten seconds after something was kept: the old values again, as a new save of their own. Never after a bow of its own: what a bow opened or shut, only that bow turns. */
  putBack: (() => void) | null;
  /** One switch, kept at once by a bow of its own. Refused while something else waits. */
  alone(key: string, value: unknown): Promise<boolean>;
  /** The hunt, with all that belongs to it, in one bow. */
  hunt(): Promise<boolean>;
  /** The bot belongs to another agent: save again and take it over. */
  move(): void;
  /** Making a bot at Telegram. It lives here because a setup that is under way must not end when somebody walks to another thing. */
  maker: TelegramCreate;
  /** Why a bow of its own cannot be drawn now. */
  waits: string | null;
  /** What became of the last such bow, when it was not kept, or not all of it. Whole sentences. */
  bad: string[];
  /** The server took the last save and nobody could check it: reads everything again. Null when that is not the case. */
  lookAgain: (() => void) | null;
  /** What he says to such a change, once it was kept. */
  nods(changes: readonly Change[]): string;
  say: Speak;
}
const Ctx = createContext<Tent | null>(null);
export function useTent(): Tent { const t = useContext(Ctx); if (!t) throw new Error("useTent() outside the tent"); return t; }
/** Null while the settings are read or could not be. */
export const useMaybeTent = () => useContext(Ctx);

/** What somebody left here without keeping it. In memory only, for the same owner only, and never a key or a token. */
let left: { owner: string | null; changes: Change[] } | null = null;
export const forgetLeft = () => { left = null; };

/** The line a setting belongs to, for its name. */
export const lineFor = (key: string): LineId | null => LINE_IDS.find((id) => id !== "level" && id !== "hunt" && (LINES[id].keys as readonly string[]).includes(key)) ?? null;
export const nameOf = (key: string, say: Speak): string => { const id = lineFor(key); return id ? say(`${id}_n` as Word) : key; };

/** What Merrymen lets somebody without an agent do, so that the second lock is not a riddle for them. */
function useOpen(ask: boolean): boolean | null {
  const [open, setOpen] = useState<boolean | null>(null);
  useEffect(() => { if (!ask) return; let off = false; void fetch("/api/opening", { cache: "no-store" }).then(async (r) => { const b = r.ok ? ((await r.json()) as { level?: unknown }) : null; if (!off) setOpen(b?.level === "trade" ? true : typeof b?.level === "string" ? false : null); }).catch(() => {}); return () => { off = true; }; }, [ask]);
  return open;
}

export type Phase = { kind: "reading" } | { kind: "unread"; retry: () => void } | { kind: "out" } | { kind: "ready" };
/** Reads the settings once and holds them. What is drawn inside stays as it is while they arrive: nobody loses the word they were writing. */
export function Tented({ children }: { children: (phase: Phase, look: Look | null, wear: ReturnType<typeof useMyLook>) => ReactNode }) {
  const shell = useOwner(), { account, mineSlug, stoppedAgent, chat, agentDown, accountFailed } = shell, status = account?.status, session = account?.session ?? null, slug = mineSlug ?? stoppedAgent?.slug ?? (session && !session.hosted ? status?.grant?.smartAccount ?? null : null);
  const read = useSettingsForm({ slug: mineSlug ?? null, onSaved: chat.refreshSettings, agentDown, liveBlocker: status?.liveBlocker ?? null }), out = (session !== null && session.hosted && !session.address) || (read.ready && read.view.owner === "");
  // Before it was asked once what was signed, a figure would be too high for a moment, and what keeps him from trading would come later and push the page down.
  const asked = useRef(false); if (account || accountFailed) asked.current = true; const form: Form | null = read.ready && !out && asked.current ? read : null;
  const mine = useMyLook(slug, session?.address ?? null), exists = status?.exists === true, opening = useOpen(form !== null && !!session?.address && status !== undefined && !exists);
  const theirs = exists ? status.liveBlocker === "sells-only" ? false : !realTradingHeld(status.liveBlocker) : status ? opening : null, caps = status?.grant?.caps, signed = caps && Number.isFinite(caps.perTradeUsdg) && Number.isFinite(caps.dailyUsdg) ? { each: caps.perTradeUsdg, day: caps.dailyUsdg } : status ? (exists ? null : ("none" as const)) : accountFailed ? null : undefined, tent = useKeeping(form, { signed, theirs, blocker: status?.liveBlocker ?? null, look: mine.look, later: !!stoppedAgent || agentDown !== null, down: agentDown !== null });
  const phase: Phase = out ? { kind: "out" } : form ? { kind: "ready" } : !read.ready && read.loadError ? { kind: "unread", retry: read.retry } : { kind: "reading" };
  return <Ctx.Provider value={tent}>{children(phase, mine.look, mine)}</Ctx.Provider>;
}

const NONE: Change[] = [], nobody = () => {};
function useKeeping(form: Form | null, { signed, theirs, blocker, look, later, down }: { signed: Facts["signed"]; theirs: boolean | null; blocker: string | null; look: Look | null; later: boolean; down: boolean }): Tent | null {
  const say = useWords("settings", SETTINGS), spoken = useSpoken(), show = useShow(), now = useRef(form); now.current = form;
  const changes = useMemo(() => (form ? changesOf(form) : NONE), [form]), saving = form?.status === "saving…", busy = saving || !!form?.telegramCreating;
  const [after, setAfter] = useState<{ kind: "kept" | "failed"; notes: string[]; unsure?: boolean } | null>(null), [old, setOld] = useState<Change[] | null>(null), sent = useRef<{ changes: Change[]; line: string; view: Form["view"] | undefined } | null>(null), lone = useRef(false), [solo, setSolo] = useState(false), [found, setFound] = useState(0);

  const maker = useTelegramCreate({ owner: form?.view.owner ?? null, hasBot: form?.view.telegramBotToken.set ?? false, disabled: saving, onActiveChange: form?.telegramCreateChanged, onAvailableChange: form?.setTelegramCreateAvailable, onConnected: form?.telegramCreateConnected ?? nobody, onIntentMissing: form?.telegramCreateMissing ?? nobody });

  const f = useMemo<Facts | null>(() => (form ? {
    v: standing(form), saved: { ...form.view.defaults, ...Object.fromEntries(Object.entries(form.view.values).filter(([, v]) => v !== null && v !== undefined)) } as Record<string, unknown>, hosted: form.view.owner !== null, hold: liveHoldOf(blocker), theirs, telegram: telegramRow(form.tg), deaf: down && form.tg?.listening?.state !== "live",
    secrets: form.view as unknown as Facts["secrets"], listed: form.listedCoins, mind: { name: form.prov?.label ?? form.llmProviderVal, model: form.providerModelVal || null, own: form.prov?.label ?? form.llmProviderVal, needsKey: form.providerNeedsKey, keyField: form.providerKeyField },
    look, signed, offsetMin: new Date().getTimezoneOffset(),
  } : null), [form, theirs, blocker, look, down, signed && signed !== "none" ? `${signed.each}/${signed.day}` : signed]);

  /** What he nods to: the one or two sentences that changed, as they are now, or how many. */
  const lineOfChange = (cs: readonly Change[]) => {
    const ids = [...new Set(cs.map((c) => lineFor(c.key)).filter((x): x is LineId => !!x))], news = Object.fromEntries(cs.map((c) => [c.key, c.to])), to = f && { ...f, v: { ...f.v, ...news }, saved: { ...f.saved, ...news } };
    const said = to && ids.length <= 2 ? ids.map((id) => tell(id, to, say)) : []; return said.length && said.every((t) => t) ? say(later ? "keptLaterLine" : "keptLine", { line: said.map((t) => plainly(t!, say)).join(" ") }) : say(later ? "keptLaterMany" : "keptMany", { n: Math.max(ids.length, cs.length) });
  };

  // A save is over when the form says so, and it was kept when it was read back for the same owner. When the server left a part of it out, the form names that part and the rest was kept.
  useEffect(() => {
    const s = sent.current; if (!s || !form || saving) return;
    // Nobody answered, and what was read since is what was asked for: then it was kept. A key says nothing about itself, so of that nobody can tell.
    const unheard = form.errors.includes(UNHEARD), looked = unheard && form.view !== s.view, found = looked && !s.changes.some((c) => SECRETS.has(c.key)) && !missed(s.changes, form.view).length;
    if (found || form.settingsVerified || form.leftOut.length) { sent.current = null; if (found) undoAll(form); const not = missed(s.changes, form.view), names = [...new Set(not.map((k) => nameOf(k, say)))], done = s.changes.filter((c) => !not.includes(c.key));
      setAfter({ kind: done.length ? "kept" : "failed", notes: not.length ? [say(done.length ? "keptBut" : "keptNot", { names: names.join(say("comma")) })] : [] }); setOld(done.length && !not.length && !lone.current && !done.some((c) => SECRETS.has(c.key)) ? done : null); if (done.length) show.kept(not.length ? lineOfChange(done) : s.line); }
    else if (form.errors.length || form.botClaimed || Object.keys(form.numError).length) { sent.current = null; setAfter({ kind: "failed", unsure: (unheard && !looked) || form.errors.some((e) => e.startsWith("Your save was accepted")), notes: form.errors.map((e) => { if (e.startsWith("Your save was accepted")) return say(e.includes("Live Trencher") ? "unsureHunt" : "unsure"); const at = e.indexOf(":"), key = at > 0 ? e.slice(0, at) : ""; return lineFor(key) ? `${nameOf(key, say)}: ${e.slice(at + 1).trim()}` : spoken(e); }) }); }
  }, [saving, form?.settingsVerified, form?.leftOut, form?.errors, form?.botClaimed, form?.numError, form?.view]);
  useEffect(() => { if (after?.kind !== "kept") return; const t = setTimeout(() => setAfter(null), old ? 10_000 : 4500); return () => clearTimeout(t); }, [after, old]);
  // Read again, it is known how it stands: the doubt goes.
  useEffect(() => { setAfter((a) => (a?.unsure ? null : a)); }, [form?.view]);
  // A new change takes the last word away.
  useEffect(() => { if (changes.length && !saving && (after?.kind === "kept" || (after && !sent.current && lone.current))) { setAfter(null); setOld(null); } }, [changes.length]);

  // Whoever walks out with something not kept finds it here again.
  const here = form !== null, leaving = useRef<{ owner: string | null; changes: Change[] } | null>(null); if (form) leaving.current = { owner: form.view.owner, changes };
  useEffect(() => { if (!here) return; const l = left; left = null; if (l && now.current && l.owner === now.current.view.owner) for (const c of l.changes) putInto(now.current, c.key, c.to); if (l?.changes.length && now.current?.view.owner === l.owner) setFound(l.changes.length); }, [here]);
  useEffect(() => () => { const l = leaving.current, keep = l?.changes.filter((c) => !SECRETS.has(c.key)) ?? []; left = l && keep.length ? { owner: l.owner, changes: keep } : left; }, []);

  const put = useCallback((key: string, value: unknown) => { if (now.current && now.current.status !== "saving…") putInto(now.current, key, value); }, []);
  if (!form || !f) return null;
  const begin = (cs: Change[], line: string, alone = false) => { sent.current = { changes: cs, line, view: now.current?.view }; lone.current = alone; setAfter(null); setOld(null); };
  const keep = () => { if (busy || (!changes.length && !Object.keys(form.numError).length)) return; begin(changes, lineOfChange(changes)); setFound(0); void form.save(); };
  const move = () => { if (busy) return; begin(changes, lineOfChange(changes)); void form.save({ moveBot: true }); };
  const undo = () => { undoAll(form); setFound(0); setAfter(null); setOld(null); };
  const waits = solo ? null : changes.length ? say(changes.length === 1 ? "first1" : "first", { n: changes.length }) : form.telegramCreating ? say("finishBot") : null;
  /** The value goes into the form and the form is saved in the same breath, so that the owner, the read-back and the refusals are the form's. */
  const atOnce = async (cs: Change[], line: string, how: (form: Form) => Promise<void>): Promise<boolean> => { setSolo(true); begin(cs, line, true); try { await how(now.current!); for (let i = 0; i < 40; i++) { await new Promise((ok) => setTimeout(ok, 30)); if (now.current?.status !== "saving…") break; } return !!now.current?.settingsVerified && !missed(cs, now.current.view).length; } finally { setSolo(false); } };
  // What such a bow could not keep does not stay behind in the ribbon, where an ordinary Keep would do it without the bow.
  const alone = async (key: string, value: unknown) => { if (waits || busy) return false; const from = savedOf(form, key); flushSync(() => { setSolo(true); putInto(now.current!, key, value); }); const kept = await atOnce([{ key, from, to: value }], lineOfChange([{ key, from, to: value }]), (x) => x.save()); if (!kept && now.current) putInto(now.current, key, undefined); return kept; };
  const hunt = async () => { if (waits || busy) return false; const to: Record<string, unknown> = { strategy: "trencher", assetMode: "crypto", tickSeconds: 15, officialCoinsEnabled: true, discoveryEnabled: true, trencherFastEnabled: true, liveTradingEnabled: true, trencherLiveEnabled: true }; const told = tell("hunt", { ...f, v: { ...f.v, ...to }, saved: { ...f.saved, ...to } }, say)!; return atOnce(Object.entries(to).map(([key, v]) => ({ key, from: savedOf(form, key), to: v })), say(later ? "keptLaterLine" : "keptLine", { line: plainly(told, say) }), (x) => x.save({ startTrencher: true })); };
  const putBack = old && !changes.length && !busy ? () => { const back = old.map((c) => ({ key: c.key, from: c.to, to: c.from })); flushSync(() => { for (const c of back) putInto(now.current!, c.key, c.to ?? ""); }); const cs = changesOf(now.current!); begin(cs, lineOfChange(cs)); void now.current!.save(); } : null;

  // The ribbon is for what waits. A bow of its own says itself how far it is, and he nods to it.
  const own = solo || (lone.current && after !== null), state: KeepState = own ? "none" : saving ? "saving" : after?.kind === "failed" ? "failed" : changes.length || Object.keys(form.numError).length ? "open" : after?.kind === "kept" ? "kept" : "none";
  return { form, f, changes, busy, state, found: found === changes.length ? found : 0, notes: after?.notes ?? [], bad: lone.current && after ? after.notes : [], lookAgain: after?.unsure && !busy ? form.retry : null, put, keep, undo, putBack, alone, hunt, move, maker, waits, nods: lineOfChange, say };
}
