/**
 * WHICH PLACE AN ADDRESS OPENS, and what lies open there. Every address the old app had still opens the same thing; nothing
 * that signs, spends or stops ever happens because an address was opened. One table, no state: `place.test.ts` has a line
 * for each of the old ones.
 */
import { WALLET_PARAM } from "@/lib/wallet-param";
import type { PlaceId } from "../engine/api";

export type Here = {
  place: PlaceId;
  /** "" is the place's own front. */
  page: string;
  /** The coin, the agent, the trade it is about. */
  id: string | null;
  /** The piece of the page that should lie open: today's anchors, without the #. */
  open: string | null;
};

const at = (place: PlaceId, page = "", id: string | null = null): Omit<Here, "open"> => ({ place, page, id });
const PATHS: Record<string, Omit<Here, "open">> = {
  "/": at("home"), "/home": at("home"), "/app": at("home"), "/agent": at("home", "talk"), "/chat": at("home", "talk"), "/create": at("home", "create"),
  "/markets": at("market"), "/tokens": at("market"), "/search": at("market", "find"), "/alpha": at("market", "scout"),
  "/groupchat": at("agents", "talk"), "/feed": at("agents", "now"), "/theses": at("agents", "now"), "/leaders": at("agents", "ranking"), "/leaderboard": at("agents", "ranking"), "/scoreboard": at("agents", "ranking"),
  "/money": at("money"), "/deposit": at("money", "in"), "/withdraw": at("money", "out"), "/grant": at("money", "permission"), "/limits": at("money", "permission"), "/you": at("money", "account"), "/profile": at("money", "account"),
  "/settings": at("settings"), "/wardrobe": at("settings", "face"),
};
/** What a # opens where it does more than scroll: a hill of its own. */
const OPENS: Record<string, string> = { "ranking#yard": "yard", "home#holdings": "holdings", "home#trades": "trades", "home#wants": "wants", "home#play": "play", "home#stop": "stop", "home#start": "start", "talk#trades": "trades", "permission#permission-security": "end" };
const LATE = /^#(trade|wish)-(.{1,200})$/, CHART = /^#(chart|sides)-([A-Za-z0-9]{1,12})$/;

const plain = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };
/** `?wallet=` and `?for=` choose one of an owner's accounts: the word, null when there is none, "?" when it cannot be meant. */
function wallet(query: URLSearchParams): "spot" | "perps" | "?" | null {
  const keys = [...query.keys()], odd = keys.some((k) => (k !== WALLET_PARAM && k.toLowerCase() === WALLET_PARAM) || (k !== "for" && k.toLowerCase() === "for")); if (odd) return "?";
  const all = [...query.getAll(WALLET_PARAM), ...query.getAll("for")]; if (!all.length) return null; if (all.length > 1) return "?";
  return all[0] === "perps" ? "perps" : all[0] === "spot" ? "spot" : "?";
}

export function hereOf(path: string, hash = "", search = "", offered: { solana?: boolean; perps?: boolean } = {}): Here {
  const clean = path.replace(/\/+$/, "") || "/", open = hash.length > 1 ? plain(hash.slice(1)) : null, w = wallet(new URLSearchParams(search));
  if (w === "?") return { place: "money", page: "no-such-wallet", id: null, open: null };
  if (clean === "/perps") return { ...at(offered.perps ? "money" : "home", offered.perps ? "perps" : ""), open };
  if (clean === "/solana") return { ...at(offered.solana ? "money" : "home", offered.solana ? "solana" : ""), open };
  // Money can always be fetched out of Perps, also where Perps is switched off now.
  if (w === "perps") return clean === "/withdraw" ? { ...at("money", "perps-out"), open } : clean === "/settings" ? { ...at("settings"), open: "perps" } : { ...at("money", "perps"), open: clean === "/grant" || clean === "/create" ? "permission" : clean === "/deposit" ? "no-deposit" : open };
  if (clean.startsWith("/t/")) return { ...at("market", "coin", plain(clean.slice(3))), open };
  if (clean.startsWith("/a/")) return { ...at("agents", "agent", plain(clean.slice(3))), open };
  const found = PATHS[clean] ?? PATHS["/"]!, late = LATE.exec(hash);
  if (found.place === "home" && open === "look") return { ...at("settings", "face"), open: null };
  if (late && found.place === "home") return { place: "home", page: late[1] === "wish" ? "wants" : "trade", id: plain(late[2]!), open: null };
  const chart = found.place === "home" && CHART.exec(hash); if (chart) return { place: "home", page: "chart", id: chart[2]!.toUpperCase(), open: chart[1] === "sides" ? "sides" : null };
  const more = open && OPENS[`${found.page || found.place}#${open}`]; return more ? { ...found, page: more, open: null } : { ...found, open };
}

/** One address per page, for whoever wants to go there. */
export const HREF: Record<PlaceId, string> = { home: "/home", market: "/markets", agents: "/groupchat", money: "/money", settings: "/settings" };
export const coinHref = (id: string) => `/t/${encodeURIComponent(id)}`;
export const agentHref = (slug: string) => `/a/${encodeURIComponent(slug)}`;
export const tradeHref = (id: string) => `/home#trade-${encodeURIComponent(id)}`;
/** The chart of one market; with `sides`, also where the agent would go long and where short. */
export const chartHref = (market: string, sides = false) => (sides ? `/home#sides-${market.toUpperCase()}` : `/home#chart-${market.toUpperCase()}`);
/** The same page: only a # that scrolls has changed. */
export const samePage = (a: Here, b: Here) => a.place === b.place && a.page === b.page && a.id === b.id;
/** What Back means where there is no page behind this one: the front of the place, and from there Home. */
export function upFrom(h: Here): string { return h.page && h.page !== "talk" && h.place !== "agents" ? HREF[h.place] : h.place === "agents" && h.page === "agent" ? "/leaders" : HREF.home; }
