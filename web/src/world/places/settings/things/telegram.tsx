"use client";
/**
 * TELEGRAM, one step at a time: what is missing now stands there, and nothing else. No bot yet: he makes one, or takes
 * one you have. A bot, but nobody knows you: the code. All of it done: a way into the chat. What does not listen says
 * why, because a silent bot that looks connected has cost somebody days.
 */
import { useState, type ReactNode } from "react";
import { Address, Fold, Gold, Paper, Plate, Quill, Trouble, Why } from "../../../kit";
import { useOwner } from "../../../frame/frame";
import { useNow } from "../../../frame/now";
import { linkHref, openBotHref } from "../../../logic/useTelegramSetup";
import { when } from "../../../logic/at";
import { Turn } from "../controls";
import { useTent } from "../form";

export function TelegramBody() {
  const { form, f, maker, put, busy, move, say } = useTent(), { agentDown } = useOwner(), { nowMs } = useNow(), row = f.telegram, tg = form.tg, saved = form.view.telegramBotToken.set, typed = (form.draft as Record<string, string | undefined>).telegramBotToken, [have, setHave] = useState(false);
  const making = form.telegramCreating, on = f.v.telegramEnabled === true, cannotMake = !f.hosted || form.telegramCreateAvailable === false, bot = tg?.botUsername ?? null, launch = form.telegramLaunchNote;
  const refused = row.kind === "unverified" || (row.kind === "not-listening" && row.why === "revoked");

  /** The bot's token: typed into a hole, never shown again. Keep makes it count. */
  const token = <div className="s-token">
    <Quill secret value={typed ?? ""} onChange={(t) => put("telegramBotToken", t.trim() || undefined)} label={say("tg_token")} placeholder={saved ? say("saved", { hint: form.view.telegramBotToken.hint ?? "" }) : say("paste")} autoComplete="off" disabled={busy} hint={say.with("tg_from", { v: <Gold small href="https://t.me/BotFather">@BotFather</Gold> })} />
    {typed ? <p className="s-means">{say("tg_waitsKeep")}</p> : null}
    {typed || saved ? <p className="s-means"><Gold small onPress={() => void form.testTelegram()} busy={making}>{say("tg_test")}</Gold>{form.tgTest ? <span role="status"> {tested(form.tgTest)}</span> : null}</p> : null}
    {saved && typed === undefined ? <p className="s-means"><Gold small onPress={() => put("telegramBotToken", "")} busy={busy}>{say("tg_takeOut")}</Gold></p> : typed === "" ? <p className="s-means s-guard">{say("keyOut")} <Gold small onPress={() => put("telegramBotToken", undefined)}>{say("undo")}</Gold></p> : null}
  </div>;
  function tested(t: string) { return t === "testing…" ? say("tg_testing") : t.startsWith("✓") ? say("tg_testYes", { bot: t.replace(/^.*@/, "@") }) : say("tg_testNo", { why: t.replace(/^✗\s*/, "") }); }

  /** Why there is no code, or why it would not work now. The order is the one it always had: whose bot it is, whether anybody runs, whether it was picked up. */
  const noCode = tg?.botElsewhere ? say("tg_elsewhere") : agentDown !== null && saved ? <>{say(agentDown === "recovery" ? "tg_recovery" : agentDown === "expired" ? "tg_expired" : agentDown === "stopped" ? "tg_notRunning" : "tg_notStarted", { bot: bot ? `@${bot}` : say("tg_theBot") })}{agentDown === "expired" ? <> <Gold small href="/grant#resign">{say("go_renew")}</Gold></> : null}</> : tg?.linkPending && tg.enabled ? say("tg_pickingUp") : say("tg_noCode");
  const code = tg?.linkCode ? <CodeSlip code={tg.linkCode} bot={bot} /> : null;

  let step: ReactNode;
  if (row.kind === "unread") step = <Trouble onRetry={() => void form.loadTelegram()} retry={say("tg_again")}>{say("tg_unread")}</Trouble>;
  else if (!saved) step = <>{f.hosted && !typed ? <MakeBot maker={maker} off={busy && !making} /> : null}{cannotMake || have || typed !== undefined ? token : <p className="s-means"><Gold small onPress={() => setHave(true)}>{say("tg_have")}</Gold></p>}</>;
  else if (row.kind === "off") step = <p className="s-means">{say("tg_isOff")}</p>;
  else if (row.kind === "held") step = <><p className="s-means">{say("tg_held", { reason: row.reason ?? say("tg_heldWhy") })}</p>{code}</>;
  else if (row.kind === "not-listening") step = <><p className="s-means">{row.why === "conflict" ? say("tg_conflict") : row.why === "revoked" ? say("tg_revoked") : row.lastOkAt ? say("tg_silentSince", { when: when(row.lastOkAt * 1000, nowMs) }) : say("tg_silentNever")}</p>{refused ? token : code ? <>{code}<p className="s-means">{say("tg_codeWhenBack")}</p></> : null}</>;
  else if (row.kind === "unverified") step = <><p className="s-means">{say("tg_unverified")} <Gold small onPress={() => void form.loadTelegram()}>{say("tg_again")}</Gold></p>{token}</>;
  else if (row.kind === "elsewhere") step = <p className="s-means">{say("tg_elsewhere")}</p>;
  else if (row.kind === "linked") step = <>{openBotHref(bot) ? <Plate href={openBotHref(bot)!}>{say("tg_openMine", { bot: `@${bot}` })}</Plate> : null}<p className="s-means">{say("telegram_slash")}</p></>;
  else step = code ?? <p className="s-means">{noCode}</p>;

  return <div className="s-step">
    {launch && launch.owner === form.view.owner?.toLowerCase() ? <p className="s-means" role="status">{launch.text}</p> : null}
    {form.botClaimed ? <Paper title={say("telegram_sElse", { v: say("telegram_vElse") })} live="polite"><p>{form.botClaimed}</p><p>{say("tg_moveWhy")}</p><div className="s-paper-do"><Plate onPress={move} busy={busy}>{say("tg_moveQ")}</Plate><Gold onPress={form.keepBotThere}>{say("tg_keepQ")}</Gold></div></Paper> : null}
    {form.botMoved ? <p className="s-means" role="status">{say("tg_moved")}</p> : null}
    {step}
    {saved && row.kind !== "unread" ? <Fold label={say("tg_mine")}>
      {row.kind === "linked" && code ? code : null}
      <Turn id="telegram" />{!on ? null : <p className="s-means">{say("tg_onoffWhy")}</p>}
      {refused ? null : token}
    </Fold> : null}
  </div>;
}

/** The code that makes a chat his owner's. Whoever has it can command him, so that stands right beside it. */
function CodeSlip({ code, bot }: { code: string; bot: string | null }) {
  const { say } = useTent(), href = linkHref(bot, code);
  return <Paper title={say("tg_codeTitle")} seed={5}><p className="s-code" translate="no">{code}</p>{href ? <div className="s-paper-do"><Plate href={href}>{say("tg_openBot")}</Plate></div> : null}
    <div className="s-cmd"><Address value={`/link ${code}`} label={say("tg_codeSend")} /></div><p className="s-bad">{say("tg_codeWarn")}</p></Paper>;
}

/** He makes the bot at Telegram, without anybody copying a token. */
function MakeBot({ maker, off }: { maker: ReturnType<typeof useTent>["maker"]; off: boolean }) {
  const { say } = useTent(), { current, intent, phase, begin, confirm, cancel, ended, tryAgain, checkSetup } = maker, busy = current.busy, stop = <Gold small onPress={() => void cancel()} busy={off || busy}>{say("tg_cancel")}</Gold>;
  if (phase === "checking") return <p className="s-means" role="status">{say("tg_checking")}</p>;
  if (phase === "failed") return <Trouble onRetry={tryAgain} busy={off || busy} retry={say("again")}>{current.error}</Trouble>;
  if (phase === "unsure") return <><p className="s-means" role="status">{say("tg_unsure")}</p><Plate onPress={checkSetup} busy={off || busy}>{say("tg_check")}</Plate>{stop}</>;
  if (phase === "waiting" && intent) return <><p className="s-means" role="status">{say(intent.status === "waiting_bot" ? "tg_nameIt" : "tg_allowIt")}</p>{current.telegramUrl ? <Plate href={current.telegramUrl}>{say("tg_openTelegram")}</Plate> : <p className="s-means">{say("tg_goOn")}</p>}{stop}</>;
  if (phase === "confirm" && intent) return <><p className="s-means" role="status">{say("tg_made", { bot: `@${intent.botUsername}` })}</p><Plate onPress={() => void confirm()} busy={off || busy} disabled={maker.until(intent) <= Date.now()} why={say("tg_ranOut")}>{busy ? say("tg_joining") : say("tg_join")}</Plate>{stop}</>;
  if (phase === "connected") return <p className="s-means" role="status">{current.refreshed && intent ? say("tg_savedAs", { bot: `@${intent.botUsername}` }) : say("tg_savedBusy")}</p>;
  if (phase === "ready") return <><Plate onPress={() => void begin()} busy={off || busy}>{busy ? say("tg_preparing") : say("tg_make")}</Plate><Why>{ended ? say(intent?.status === "expired" ? "tg_expiredSetup" : "tg_brokenSetup") : say("tg_makeWhy")}</Why></>;
  return <p className="s-means">{say("tg_cannot")}</p>;
}
