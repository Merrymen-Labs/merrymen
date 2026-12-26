/**
 * MAY THE OWNER'S OWN CHAT STILL BE WRITTEN TO?
 *
 * The owner is the first person who ever linked the bot, and nothing clears
 * that (telegram/link.ts). The chats that may use the bot are a list in
 * Settings. A chat taken off it is refused when it writes, and must not go on
 * being written to either: it was still told every trade, with its amount and
 * its transaction. So whatever is sent to the owner unasked asks this first.
 *
 * AN OLD LINK FROM INSIDE A GROUP IS THE ONE EXCEPTION. Until 29 September 2026
 * a bot could be linked there, which lists the group and only names the person.
 * Their own chat was never on the list, so its absence does not say that anyone
 * removed it. It holds only for a link that old and a list with nothing but
 * groups on it: today a group is added beside the owner's own chat, so a list
 * without that chat means it was taken off.
 *
 * Nothing here imports anything: the orchestrator, the agent's own notifier and
 * the website all ask it.
 */
export const GROUP_LINKS_ENDED_SEC = Date.UTC(2026, 9, 1) / 1000;

export function ownerChatAllowed(allowlist: unknown, ownerId: number, linkedAt: number | null): boolean {
  if (!Array.isArray(allowlist) || allowlist.length === 0) return false;
  if (allowlist.some((id) => Number(id) === ownerId)) return true;
  return linkedAt !== null && linkedAt < GROUP_LINKS_ENDED_SEC && allowlist.every((id) => Number(id) < 0);
}
