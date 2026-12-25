"use client";
/**
 * WHOEVER STILL BEARS THE NAME EVERYBODY STARTS WITH asks for one of their own: one quiet line on Home, until its owner
 * has once been where names are given. Naming is part of making an agent now, so this is for those who were there before.
 * Only a name that was really read counts: a feed that could not read it says the usual one as well.
 */
import { useCallback, useEffect, useState } from "react";
import { DEFAULT_AGENT_NAME } from "@merrymen/core";

export type Named = { name: string; nameSource?: "settings" | "ledger" | "fallback" | null; slug: string | null } | null | undefined;
const STOCK = new Set([DEFAULT_AGENT_NAME, "My Merryman"].map((n) => n.toLowerCase()));
/** The same key the old page kept its answer under: whoever said there that the name stays is not asked again. */
const KEY = (slug: string | null) => `merrymen.keep-name.${slug ?? "unlinked"}`;

export const isStockName = (a: Named): boolean => !!a && (a.nameSource === "settings" || a.nameSource === "ledger") && STOCK.has(a.name.trim().toLowerCase());

/** `ask`: the line may stand there. `went`: its owner has gone to look. */
export function useNameless(a: Named): { ask: boolean; went: () => void } {
  const stock = isStockName(a), slug = a?.slug ?? null, [may, setMay] = useState(false);
  useEffect(() => { let kept = false; try { kept = localStorage.getItem(KEY(slug)) === "1"; } catch { /* no memory: the line stands there again next time */ } setMay(stock && !kept); }, [stock, slug]);
  return { ask: may, went: useCallback(() => { try { localStorage.setItem(KEY(slug), "1"); } catch { /* as above */ } }, [slug]) };
}
