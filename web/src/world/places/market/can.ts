"use client";
/**
 * MAY MY AGENT BUY THIS ONE? The server's one sentence and its one remedy, asked when the coin opens and again after
 * something was done about it, never by a clock. And the one remedy that is pressed right here: the coin goes on the
 * owner's own list. That signs nothing; there is one place where a permission is signed, and this points at it.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { CanBuy, Fix } from "@/lib/can-buy";
import { OWNER_CHANGED_SETTING, ownerMismatch } from "@/lib/order-owner";
import { basketNow, withSymbol } from "@/terminal/basket";
import { leftOut, ownedBy, useOneOwner } from "../../logic/settings-save";
import { addressOf } from "../../logic/shared-name";

/** `wait`: asked, not answered. `out`: nobody is signed in. `unread`: it could not be read, which is no answer about the coin. */
export type Can = { is: "wait" | "out" | "unread" } | { is: "said"; can: CanBuy };
const KEPT_MS = 60_000, kept = new Map<string, { atMs: number; can: CanBuy }>();

/** `owner`: whose agent, the signed-in login, or "here" on somebody's own machine. Null asks nobody. */
export function useCanBuy(id: string, owner: string | null): { can: Can; again: () => void } {
  const key = `${owner}|${id}`, now = () => { const k = kept.get(key); return k && Date.now() - k.atMs < KEPT_MS ? k.can : null; };
  const [state, set] = useState<{ key: string; can: Can }>(() => { const k = now(); return { key, can: owner === null ? { is: "out" } : k ? { is: "said", can: k } : { is: "wait" } }; }), [turn, setTurn] = useState(0);
  useEffect(() => {
    if (owner === null) { set({ key, can: { is: "out" } }); return; } const k = turn === 0 ? now() : null; if (k) { set({ key, can: { is: "said", can: k } }); return; }
    let on = true; const tell = (can: Can) => { if (on) set({ key, can }); }; if (turn === 0) tell({ is: "wait" });
    void (async () => {
      try {
        const r = await fetch(`/api/eligible?addresses=${id}`, { cache: "no-store", signal: AbortSignal.timeout(12_000) }); if (r.status === 401) { tell({ is: "out" }); return; }
        const said = r.ok ? answerIn(await r.json(), id) : null; if (said) { kept.set(key, { atMs: Date.now(), can: said }); tell({ is: "said", can: said }); return; }
        // Asked too often, or not read: what was said a moment ago still stands, and otherwise nobody knows.
        const last = kept.get(key)?.can; tell(last ? { is: "said", can: last } : { is: "unread" });
      } catch { const last = kept.get(key)?.can; tell(last ? { is: "said", can: last } : { is: "unread" }); }
    })();
    return () => { on = false; };
  }, [key, turn]); // eslint-disable-line react-hooks/exhaustive-deps
  return { can: state.key === key ? state.can : { is: owner === null ? "out" : "wait" }, again: useCallback(() => setTurn((n) => n + 1), []) };
}

/** Only an answer we know how to read is one. */
export function answerIn(body: unknown, id: string): CanBuy | null {
  const c = (body as { coins?: Record<string, Partial<CanBuy>> } | null)?.coins?.[id]; return c && (c.can === "yes" || c.can === "no" || c.can === "unknown") && typeof c.say === "string" && c.say.trim() ? { ...c, fix: c.fix ?? null } as CanBuy : null;
}

/** What the one gold word does. A link goes there; "list" and "basket" are done here. */
export type Remedy = { do: "go"; href: string; word: "fixSign" | "fixMoney" | "fixEther" | "fixAssets" | "fixReal" | "fixTelegram" | "fixBreaker" | "fixOwnList" } | { do: "list"; coin: { symbol: string; decimals: number } } | { do: "basket" } | { do: "unread" };
export function remedyOf(can: Pick<CanBuy, "fix" | "code" | "token">, resignHref: string): Remedy | null {
  switch (can.fix as Fix | null) {
    case "sign": return { do: "go", href: resignHref, word: "fixSign" };
    case "money": return can.code === "no-gas" ? { do: "go", href: "/deposit#ether", word: "fixEther" } : { do: "go", href: "/deposit", word: "fixMoney" };
    case "asset-mode": return { do: "go", href: "/settings#assets", word: "fixAssets" };
    case "real-trading": return { do: "go", href: "/settings#real-money", word: "fixReal" };
    case "telegram": return { do: "go", href: "/settings#telegram", word: "fixTelegram" };
    case "own-breaker": return { do: "go", href: "/settings#breaker", word: "fixBreaker" };
    case "basket": return { do: "basket" };
    // Its ticker and its decimals come from its own contract. Nothing here is guessed, or taken from what its maker calls it.
    case "list": case "list-and-sign": return can.token ? { do: "list", coin: can.token } : can.token === null ? { do: "unread" } : { do: "go", href: "/settings#token", word: "fixOwnList" };
    default: return null;
  }
}

/** The settings as they are at the press, with this one thing more. The same reading and the same refusals as when an agent asks for a coin (useProposals). */
export async function putOn(owner: string | null, add: { coin: { symbol: string; address: string; decimals: number } } | { basket: string }): Promise<void> {
  const cur = await fetch("/api/settings", { cache: "no-store" }); if (!cur.ok) throw new Error("");
  const s = (await cur.json()) as { owner?: string | null; values?: { customTokens?: unknown[]; basketSymbols?: unknown[] }; defaults?: { basketSymbols?: unknown[] } };
  if (s.owner && ownerMismatch(owner, s.owner)) throw new Error(OWNER_CHANGED_SETTING);
  const own = (s.values?.customTokens ?? []) as { symbol: string; address: string; decimals: number }[];
  const next = "basket" in add ? { basketSymbols: withSymbol(basketNow(s), add.basket) } : own.some((t) => addressOf(t.address) === add.coin.address) ? null : { customTokens: [...own, add.coin] };
  if (!next) return;
  const put = await fetch("/api/settings", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(ownedBy(owner, next)) });
  if (!put.ok) { const j = (await put.json().catch(() => null)) as { errors?: string[]; error?: string } | null; throw new Error(j?.errors?.join(" ") ?? j?.error ?? ""); }
  const missed = await leftOut(put, next); if (missed) throw new Error(missed);
}

/** The press itself, once at a time, and only for the owner who made it. `error` "" is none; null inside is "nobody said why". */
export function usePutOn(owner: string | null, after: () => void): { busy: boolean; put: boolean; error: string | null; press: (add: Parameters<typeof putOn>[1]) => void } {
  const [s, set] = useState<{ busy: boolean; put: boolean; error: string | null }>({ busy: false, put: false, error: null }), going = useRef(false), here = useOneOwner(owner, () => set({ busy: false, put: false, error: null }));
  const press = (add: Parameters<typeof putOn>[1]) => {
    if (going.current) return; going.current = true; set({ busy: true, put: false, error: null });
    void putOn(owner, add).then(() => { if (here(owner)) { set({ busy: false, put: true, error: null }); after(); } }, (e: unknown) => { if (here(owner)) set({ busy: false, put: false, error: e instanceof Error ? e.message : "" }); }).finally(() => { going.current = false; });
  };
  return { ...s, press };
}
