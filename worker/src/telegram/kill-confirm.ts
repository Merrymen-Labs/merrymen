/**
 * THE KILL SWITCH AS A CHAT SEES IT: the question, and the answer.
 *
 * Two processes answer a hosted owner's bot: the trading child (executor.ts)
 * and, while trading is held, the hold process (hold.ts). Both must ask the
 * same question before a kill and say exactly what a kill did, and the hold
 * process may not import the executor, which pulls in the model and the
 * ledger. So the words live here, and import only who may still be written to
 * and where the app is.
 */
import { appLink } from "../app-address";
import { ownerChatAllowed } from "../owner-chat";

/** How long a parked action waits for /confirm (executor.ts re-exports it). */
export const CONFIRM_TTL_SEC = 90;

/**
 * What a kill actually did, so the reply can say exactly that.
 *
 * `revocation` is present only for a HOSTED kill (kill-request.ts). There the
 * grant lives in the tenant store and this agent only holds a copy of it.
 * `queued`: the copy is gone and the server will remove the stored grant.
 * `failed`: the copy is gone, but the request that stops the server restoring
 * it could not be written.
 */
export interface KillResult {
  ok: boolean;
  reason?: string;
  archived?: string | null;
  revocation?: "queued" | "failed";
  /** HOSTED only: false when no ✅ can follow (withoutConfirmation). */
  confirmed?: false;
  /** The owner key could not be archived: keep the grant and pause instead. */
  archiveFailed?: { why: string; paused: boolean };
  /**
   * SELF-HOSTED only: what the kill did to the local Solana strategy, which it
   * stops whatever happens to the grant. Absent when there was none to stop.
   */
  solana?: "stopped" | "not-stopped";
  /**
   * SELF-HOSTED only: what the kill did to the local Perps wallet, whose grant
   * it revokes whatever happens to the Spot one (perps-kill.ts). Absent when
   * there is no Perps wallet. Hosted, the orchestrator's ✅ says it instead.
   */
  perps?: "stopped" | "not-stopped" | "paper-not-stopped";
}

/** The kill's Solana line, after the rest of the answer. */
function solanaLine(r: KillResult): string {
  if (r.solana === "not-stopped") return `
⚠️ Kill incomplete: your Solana strategy could not be stopped and may still trade. /kill again.`;
  if (r.solana === "stopped") return `
Your Solana strategy is stopped too.`;
  return "";
}

/** The kill's Perps line, after the Solana one. */
function perpsLine(r: KillResult): string {
  if (r.perps === "not-stopped") return `
⚠️ Kill incomplete: your Perps wallet's grant could not be revoked and it may still sign. /kill again.`;
  if (r.perps === "paper-not-stopped") return `
⚠️ Kill incomplete: your Perps wallet has no grant left, so nothing trades on it, but its practice perpetuals could not be switched off. Switch them off in Settings → Perps before you sign a new permission, or /kill again.`;
  if (r.perps === "stopped") return `
Your Perps wallet's grant is revoked too: it can no longer sign anything.`;
  return "";
}

/**
 * The server's ✅ goes to the chat that first linked the bot. Once the owner has
 * taken that chat off their list nothing is sent there (owner-chat.ts), so a
 * kill made from another chat must not promise one.
 */
export function withoutConfirmation(r: KillResult, allowlist: unknown, linked: { ownerId: number | null; linkedAt: number | null }): KillResult {
  if (r.revocation !== "queued" || (linked.ownerId !== null && ownerChatAllowed(allowlist, linked.ownerId, linked.linkedAt))) return r;
  return { ...r, confirmed: false };
}

/** The question /kill asks before anything happens. */
export function killPromptText(hosted: boolean, ttlSec = CONFIRM_TTL_SEC): string {
  if (hosted) {
    // Hosted there is no owner key on the server (the grant store refuses
    // one) and no `merrymen recover` to run on it.
    return (
      `⚠️ <b>confirm kill</b> — this revokes my trading permission and stands the band down.\n` +
      `Your funds stay in your smart account; the server never held your owner key.\n\n` +
      `/confirm to kill (${ttlSec}s) or /cancel.`
    );
  }
  return (
    `⚠️ <b>confirm kill</b> — this destroys the grant and stands the band down.\n` +
    `Your owner key is archived to <code>~/.merrymen/grants/</code> first, so ` +
    `<code>merrymen recover</code> can still sweep the funds.\n\n` +
    `/confirm to kill (${ttlSec}s) or /cancel.`
  );
}

/**
 * WHERE A KILL IS FINISHED BY HAND, one address and two words that stand there.
 * Stop is on every page of the app and takes the stored permission away; this
 * page has it too, beside the one that also begins again.
 */
const END_PAGE = "/grant#permission-security";
const byHand = (): string =>
  `open ${appLink(END_PAGE)} and press “Discard &amp; start over”. The red “Stop” at the top right of the app ends it too.`;

/** The answer once /confirm has run the kill. */
export function killDoneText(r: KillResult): string {
  return robinhoodKillText(r) + solanaLine(r) + perpsLine(r);
}
function robinhoodKillText(r: KillResult): string {
  // Before the `!r.ok` line: this is not "nothing to kill". There was a
  // grant, and it was deliberately left alone.
  if (r.archiveFailed) {
    return (
      `⚠️ KILL SWITCH — the grant was NOT destroyed. I could not archive your owner key ` +
      `(${r.archiveFailed.why.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}), and deleting the grant without a copy would lose that key — ` +
      `the one <code>merrymen recover</code> needs to sweep your funds — for good.\n` +
      (r.archiveFailed.paused
        ? `Trading is PAUSED instead: nothing is proposed or traded until you /resume.\n`
        : `I could not pause trading either, so the agent may still trade inside its caps — stop the worker on its machine.\n`) +
      `Fix <code>~/.merrymen/grants/</code> (disk space, permissions), then /kill again.`
    );
  }
  if (!r.ok) {
    // Only a missing grant is "nothing to kill". Any other reason is a kill
    // that did not happen, and what ends every wallet by hand is named: it is
    // on that page whether or not there is a Spot permission.
    const why = r.reason ?? "no grant";
    if (why === "no grant") return `nothing to kill: ${why}`;
    return (
      `⚠️ KILL SWITCH — not confirmed: ${why.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\.$/, "")}.\n` +
      `End it yourself now: open ${appLink(END_PAGE)} and press “Stop all of mine”.`
    );
  }
  // HOSTED: say only what THIS agent did. Nothing was archived. The
  // stored grant is deleted by the server a few seconds later, and the
  // server confirms that itself, because only it knows (KILL_DONE_TEXT,
  // kill-request.ts). The request waits in a home a redeploy would
  // discard, so a missing ✅ has to mean something the owner can act on.
  if (r.revocation === "queued" && r.confirmed === false) {
    return (
      `🛑 KILL SWITCH — this agent's copy of the key is gone, and the band stands down on the next tick. ` +
      `The server is deleting your stored grant now. No ✅ will follow: it goes to the chat that first linked this bot, which is no longer on your list.\n` +
      `To check, open the app in a few minutes. If a permission is still there, end it yourself: ${byHand()} ` +
      `Your funds stay in your smart account.`
    );
  }
  if (r.revocation === "queued") {
    return (
      `🛑 KILL SWITCH — this agent's copy of the key is gone, and the band stands down on the next tick. ` +
      `The server is deleting your stored grant now; you'll get a ✅ in the owner chat when it's done.\n` +
      `No ✅ within a few minutes? End it yourself: ${byHand()} ` +
      `Your funds stay in your smart account.`
    );
  }
  if (r.revocation === "failed") {
    return (
      `⚠️ KILL SWITCH — only half done. This agent's copy of the key is gone, but I could not record the kill, ` +
      `so the server may hand the key back on its next pass.\n` +
      `End it yourself now: ${byHand()}`
    );
  }
  return (
    `🛑 KILL SWITCH — grant destroyed, the band stands down on the next tick.\n` +
    (r.archived
      ? `Owner key archived to <code>~/.merrymen/grants/</code> — <code>merrymen recover</code> can still sweep the funds.`
      : `⚠️ nothing could be archived — if this account held funds, check ~/.merrymen/grants/ before re-granting.`) +
    `\nSign a new permission in the app (/grant) to ride again.`
  );
}
