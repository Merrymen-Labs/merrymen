"use client";
/**
 * A SETTING, OR A PLACE. A change is shown as it is now and as it would be, by the names the settings have everywhere
 * (packages/core/src/settings-catalog.ts), with what a risky one means. A place that asks for nothing is no card at all:
 * one plate that goes there.
 */
import { useMemo, type ReactNode } from "react";
import { buildProposal, riskWarning, understandSettingsText, type ProposalRow } from "@merrymen/core";
import { commandPayload, type ChatCommand } from "@/lib/chat-commands";
import type { Proposal } from "@/terminal/chat-controller";
import { useFrame, useOwner } from "../frame/frame";
import { useNow } from "../frame/now";
import { Gold, Plate, YesCard } from "../kit";
import { inTheApp } from "../../../../worker/src/setting-places";
import { confirmWith } from "../logic/confirmWith";
import { HOMETALK } from "../places/home/talk/words";
import { useWords } from "../words";
import { PutAway } from "./order-ask";
import { asTitle } from "./order-facts";
import { useCardComes } from "./order-lib";

const toOf = (cmd: ChatCommand, p: Proposal) => (cmd.toFor ? cmd.toFor(p.args) : cmd.to!);

export function Change({ p, cmd, quiet }: { p: Proposal; cmd: ChatCommand; quiet: boolean }) {
  const say = useWords("talk", HOMETALK), { account, chat } = useOwner(), { go } = useFrame(), { s } = useNow(), { confirm } = confirmWith(chat), goes = cmd.via === "navigate", own = chat.settings;
  const { rows, refused } = useMemo(() => {
    if (p.id !== "change-settings" && goes) return { rows: [] as ProposalRow[], refused: [] }; const now = { ...own?.defaults, ...own?.values }, hosted = account?.session?.hosted === true;
    return inTheApp(buildProposal(p.id === "change-settings" ? understandSettingsText(String(p.args.changes ?? "").slice(0, 600)) : Object.entries(commandPayload(cmd, p.args)).map(([key, value]) => ({ key, value })), now, { hosted }));
  }, [p, cmd, goes, own, account?.session?.hosted]);
  const [said, rest] = asTitle(cmd.say(p.args)), several = p.id === "change-settings" && rows.length > 0, question = several ? (rows.length === 1 ? say("changeOne") : say("changeMany", { n: rows.length })) : said, box = useCardComes(say("cardOpen", { question }), quiet);
  const same = !goes && own !== null && !rows.length && !refused.length, stopped = s.kind === "stopped" || s.kind === "stopping";
  const dead: ReactNode = chat.confirming ? null : !goes && account && !account.status.exists && !stopped ? say.with("noAgent", { make: <Gold small href="/create">{say("make")}</Gold> }) : same ? say("sameNow") : null;

  const lines: ReactNode[] = [];
  if (rest && !several) lines.push(rest);
  if (rows.length) lines.push(<span key="rows" className="t-was">{rows.map((r) => <span key={r.key}><span className="t-was-what">{r.label}</span> <span className="t-was-now">{own ? r.beforeText : say("wasUnread")}</span><i aria-hidden="true"> → </i><span className="mw-sr">{say("then")} </span><b>{r.afterText}</b></span>)}</span>);
  for (const r of refused) lines.push(`${r.reason.charAt(0).toUpperCase()}${r.reason.slice(1)}.`);
  if (several) lines.push(say("changeThere"));
  const warn = [...new Set(rows.flatMap((r) => riskWarning(r.risk, r.after) ?? []))].join(" ");

  return <div ref={box} className="t-card" data-weighty={cmd.weighty ? "" : undefined}>
    <YesCard title={question} lines={lines} warn={!dead && warn ? warn : undefined} yes={chat.confirming ? say("doing") : say(goes ? "go" : "yes")} no={say("no")} busy={chat.confirming} dead={dead ? <>{dead} <PutAway /></> : undefined}
      onYes={() => { if (!goes) return confirm(); const to = toOf(cmd, p); chat.setProposal(null); go(to); }} onNo={() => chat.setProposal(null)} />
  </div>;
}

/** A place to go. Nothing is asked for, so there is nothing to agree to. */
export function Place({ p, cmd, quiet }: { p: Proposal; cmd: ChatCommand; quiet: boolean }) {
  const say = useWords("talk", HOMETALK), { chat } = useOwner(), { go } = useFrame(), what = cmd.say(p.args), box = useCardComes(what, quiet);
  return <div ref={box} className="t-place" role="group" aria-label={what}><Plate onPress={() => { const to = toOf(cmd, p); chat.setProposal(null); go(to); }}>{say("go")}</Plate><Gold small onPress={() => chat.setProposal(null)}>{say("no")}</Gold></div>;
}
