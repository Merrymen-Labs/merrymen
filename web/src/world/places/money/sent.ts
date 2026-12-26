/** WHAT SOMEBODY SENT AWAY FROM HERE, kept in this tab: the books count it later, and then nobody has to be asked whether it was them. */
const KEY = "merrymen.money.sent", SOON_MS = 90 * 60_000;
type Sent = { account: string; usd: number; atMs: number };
const read = (): Sent[] => { try { const all = JSON.parse(sessionStorage.getItem(KEY) ?? "[]") as Sent[]; return Array.isArray(all) ? all.filter((s) => typeof s?.usd === "number" && typeof s.atMs === "number") : []; } catch { return []; } };

/** Only dollars: the books notice nothing else leaving. */
export function rememberSent(account: string, balances: readonly { symbol: string; amount: string }[], atMs: number): void {
  const usd = balances.reduce((sum, b) => sum + (b.symbol === "USDG" && Number(b.amount) > 0 ? Number(b.amount) : 0), 0); if (!usd) return;
  try { sessionStorage.setItem(KEY, JSON.stringify([...read().filter((s) => s.atMs !== atMs).slice(-4), { account: account.toLowerCase(), usd, atMs }])); } catch { /* the line about it comes, as it always did */ }
}
/** The money that left is the money they sent. */
export const wasSent = (moved: { usd: number; atMs: number }, account: string | null | undefined): boolean => !!account && read().some((s) => s.account === account.toLowerCase() && Math.abs(moved.atMs - s.atMs) < SOON_MS && Math.abs(moved.usd - s.usd) < Math.max(0.02, s.usd * 0.01));
