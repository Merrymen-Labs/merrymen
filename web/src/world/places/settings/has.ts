/**
 * WHAT IS THERE TO BE SET, here and for this person. What the hosted service drops from a save is not drawn on it at all;
 * what a deployment does not offer is not there either. Nothing is hidden because it is off, or because it was not read.
 */
import { lineOf, type LineId } from "./table";

export type House = { hosted: boolean; fomo: boolean; /** Fomo answers questions, and the rest runs only on the hosted service. */ fleetOnly: boolean; perps: boolean; solana: boolean; phase: "reading" | "unread" | "out" | "ready" };
export function hasLine(id: LineId, h: House): boolean {
  const l = lineOf(id); if (h.phase !== "ready") return !!l.free || id === "signin"; if (l.own && h.hosted) return false; if (l.fomo && !h.fomo) return false; if ((id === "fomowatch" || id === "fomoact") && h.fleetOnly) return false;
  if (!h.hosted && lineOf(id).thing === "birds" && id.startsWith("x")) return false;
  if (id === "perps") return h.perps; if (id === "solana") return h.solana;
  // Assistants connect to the hosted service alone (mcp/config.ts). On a machine of one's own the way there ends at a page that says so, and no app makes files.
  if (!h.hosted && (id === "connect" || id === "downloads")) return false;
  // Nobody signs in on a machine of one's own: nothing to prove to X, nobody to sign out.
  if (!h.hosted && (id === "leave" || id === "holder")) return id === "holder"; return true;
}
