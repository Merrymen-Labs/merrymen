/** WHAT SOMEBODY SENT AWAY FROM HERE, kept in this tab: the books count it later, and then nobody has to be asked whether it was them. */
const KEY = "merrymen.money.sent", SOON_MS = 90 * 60_000;
type Sent = { account: string; usd: number; atMs: number; /** Taken out, and not paid for something. Of a part `atMs` is the chain's own time. */ out?: "part" | "all" };
const read = (): Sent[] => { try { const all = JSON.parse(sessionStorage.getItem(KEY) ?? "[]") as Sent[]; return Array.isArray(all) ? all.filter((s) => typeof s?.usd === "number" && typeof s.atMs === "number") : []; } catch { return []; } };

/** Only dollars: the books notice nothing else leaving. */
export function rememberSent(account: string, balances: readonly { symbol: string; amount: string }[], atMs: number, out?: Sent["out"]): void {
  const usd = balances.reduce((sum, b) => sum + (b.symbol === "USDG" && Number(b.amount) > 0 ? Number(b.amount) : 0), 0); if (!usd) return;
  try { sessionStorage.setItem(KEY, JSON.stringify([...read().filter((s) => s.atMs !== atMs).slice(-4), { account: account.toLowerCase(), usd, atMs, ...(out ? { out } : {}) }])); } catch { /* the line about it comes, as it always did */ }
}
/** The money that left is the money they sent. */
export const wasSent = (moved: { usd: number; atMs: number }, account: string | null | undefined): boolean => !!account && read().some((s) => s.account === account.toLowerCase() && Math.abs(moved.atMs - s.atMs) < SOON_MS && Math.abs(moved.usd - s.usd) < Math.max(0.02, s.usd * 0.01));
/** What was taken out as a part since this moment: the agent's last count of its worth still has it in it. Without that moment nobody can say. */
export const sentSince = (account: string | null | undefined, sinceMs: number | null | undefined): number => (account && sinceMs ? read().reduce((sum, s) => sum + (s.account === account.toLowerCase() && s.out === "part" && s.atMs > sinceMs ? s.usd : 0), 0) : 0);
/** The last thing they took out, for a while: it is told at once, and not only when the books have counted it. */
export const tookLately = (account: string | null | undefined, nowMs: number): { usd: number; atMs: number } | null => (account ? read().filter((s) => s.out && s.account === account.toLowerCase() && Math.abs(nowMs - s.atMs) < SOON_MS).at(-1) ?? null : null);
