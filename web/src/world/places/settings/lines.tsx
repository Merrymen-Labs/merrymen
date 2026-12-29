"use client";
/** WHAT HE SAYS UNDER HIS FIRST SENTENCE, line after line, each with the thing that changes it. */
import { Fragment, type ReactNode } from "react";
import { Fold } from "../../kit";
import { ContractLine, Level, Measure, Turn } from "./controls";
import { list, type Speak } from "./figures";
import { useTent, type Tent } from "./form";
import { Spoken } from "../../words";
import { Line, useOpenLine } from "./line";
import { isWay, WAYS, onlyGuards, wayReads } from "./reads";
import { lineOf, type LineId } from "./table";
import { tell, wayOf } from "./tell";
import { ASSETS, CHATTY, Choice, FOCUS, VOICE } from "./things/choice";
import { Calm, Languages, Sounds } from "./things/bell";
import { ChainKeys, Computer, MineKeys, PathTest, Streams, Venue, VoiceNotes } from "./things/box";
import { Chats, Every } from "./things/chats";
import { OwnCoins } from "./things/coins";
import { Hour } from "./things/hour";
import { List } from "./things/list";
import { NameField, Pictures } from "./things/me";
import { Ai, AiKey, Holder, Model } from "./things/mind";
import { Way } from "./things/way";
import { SETTINGS } from "./words";

/** Whatever changes one line. */
export function Control({ id, say }: { id: LineId; say: Speak }): ReactNode {
  switch (id) {
    case "level": return <Level />; case "name": return <NameField />; case "picture": return <Pictures say={say} />; case "way": return <Way />; case "basket": return <List />; case "token": return <OwnCoins />;
    case "assets": return <Assets />; case "official": return <Official />; case "scout": return <Scout />; case "groups": return <Groups />; case "scan": return <Scan />; case "notify": return <Notify />;
    case "chats": return <Chats />; case "every": return <Every />; case "digest": return <Hour />; case "chatty": return <Choice id={id} of={CHATTY} />; case "xvoice": return <Choice id={id} of={VOICE} />; case "focus": return <Choice id={id} of={FOCUS} />;
    case "ai": return <Ai />; case "aikey": return <AiKey />; case "model": return <Model />; case "holder": return <Holder />;
    case "sound": return <Sounds say={say} />; case "calm": return <Calm say={say} />; case "language": return <Languages say={say} />;
    case "vault": case "breaker": case "v4": case "pons": return <ContractLine id={id} />; case "venue": return <Venue />; case "selftest": return <PathTest />; case "streams": return <Streams />; case "chainkeys": return <ChainKeys />; case "minekeys": return <MineKeys />; case "computer": return <Computer />; case "voicenotes": return <VoiceNotes />;
    case "chatday": return <><Waits on="telegramTransferEnabled" say={say("chatday_wait")} /><Measure id={id} /></>; case "launches": return <><Turn id={id} /><Zero of="classPerEntryUsdg" say={say("launches_zero")} on="classSnipeEnabled" /></>;
    default: return lineOf(id).figure ? <Measure id={id} /> : `${id}_l` in SETTINGS ? <Turn id={id} /> : null;
  }
}
/** It is set already, but something else has to be on before it counts. */
function Waits({ on, say }: { on: string; say: string }) { const { f } = useTent(); return f.v[on] === true ? null : <p className="s-waits">{say}</p>; }
function Zero({ of, on, say }: { of: string; on: string; say: string }) { const { f } = useTent(); return f.v[on] === true && Number(f.v[of]) === 0 ? <p className="s-means s-guard">{say}</p> : null; }
function Assets() { const { f, say } = useTent(); return <><Choice id="assets" of={ASSETS} />{f.v.assetMode === "stocks" ? <p className="s-means">{say("assets_mstocks")}</p> : null}</>; }
function Official() { const { f, form, say } = useTent(); return <><Turn id="official" />{f.v.officialCoinsEnabled === true ? <p className="s-means">{form.listedCoins.length ? say("official_m1", { list: list(form.listedCoins, say) }) : say("official_m0")}</p> : null}</>; }
/** The one budget that no loss stop watches: what that means stands there whole, before and after. */
function Scout() { const { say } = useTent(); return <><p className="s-means s-guard">{say("scout_warn")}</p><Turn id="scout" /><Zero of="scoutBudgetUsdg" on="scoutEnabled" say={say("scout_zero")} /></>; }
function Notify() { const { f, say } = useTent(); return <><Turn id="notify" />{f.v.telegramNotifyEnabled === false ? <p className="s-means s-guard">{say("notify_off")}</p> : null}</>; }
function Scan() { const { f, say } = useTent(); return <><Turn id="scan" />{f.hosted ? null : <p className="s-means">{say("scan_own")}</p>}</>; }
function Groups() { const { form, say } = useTent(), all = form.tg?.canReadAllGroupMessages, join = form.tg?.canJoinGroups; return <><Turn id="groups" />{join === false ? <p className="s-means s-guard">{say("groups_none")}</p> : <p className="s-means">{say(all === true ? "groups_all" : all === false ? "groups_some" : "groups_steps")}</p>}</>; }

/** Sentence after sentence. What the present way of trading does not read comes last, under the reason, and quieter. */
export function Monologue({ ids, tent, say }: { ids: readonly LineId[]; tent: Tent; say: Speak }) {
  const way = wayOf(tent.f.v), open = useOpenLine(), waits = (x: LineId) => { if (x === "level") return onlyGuards(way); const d = lineOf(x).dial; return d !== undefined && !wayReads(way, d); }, now = ids.filter((x) => !waits(x)), later = ids.filter(waits);
  const line = (x: LineId, quiet: boolean) => { const t = tell(x, tent.f, say); if (!t) return null; const keys = lineOf(x).keys; return <Fragment key={x}><Line id={x} tale={t} say={say} quiet={quiet} href={ELSEWHERE[x]} unkept={x !== "level" && tent.changes.some((c) => keys.includes(c.key))}><Control id={x} say={say} /></Line></Fragment>; };
  if (!ids.length) return null; return <div className="s-lines">{now.map((x) => line(x, false))}
    {later.length > 0 && <div className="s-later"><Fold label={say("laterN", { n: later.length })} open={open !== null && later.includes(open)}><p className="s-means">{isWay(way) ? <Spoken>{WAYS[way].instead}</Spoken> : say("d_own")} {say("laterWhy")}</p>{later.map((x) => line(x, true))}</Fold></div>}
  </div>;
}
/** Set on a page of its own: the golden word goes there. */
const ELSEWHERE: Partial<Record<LineId, string>> = { look: "/wardrobe", signed: "/limits", connect: "/connect/mcp", downloads: "/connect/apps", solana: "/solana" };
