/**
 * MAY THE OWNER'S OWN CHAT STILL BE WRITTEN TO?
 *
 * The owner is the first person who ever linked the bot, and nothing clears
 * that (telegram/link.ts). The chats that may use the bot are a list in
 * Settings. A chat taken off it is refused when it writes, and must not go on
 * being written to either: it was still told every trade, with its amount and
 * its transaction. So whatever is sent to the owner unasked asks this first.
 *
 * A GROUP ON THE LIST ANSWERS FOR ITS OWNER. Until 29 September 2026 a bot
 * could be linked from inside a group, which lists the group and only names the
 * person. Their own chat was never on the list, so its absence there does not
 * say that anyone removed it.
 *
 * Nothing here imports anything: the orchestrator, the agent's own notifier and
 * the website all ask it.
 */
export function ownerChatAllowed(allowlist: unknown, ownerId: number): boolean {
  return Array.isArray(allowlist) && allowlist.some((id) => Number(id) === ownerId || Number(id) < 0);
}
