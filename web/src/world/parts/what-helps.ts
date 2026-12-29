"use client";
/**
 * WHAT HELPS after an order was turned back: one word, and where it leads. The same on Home, on the page of one trade and
 * on the receipt of an order.
 */
import { useEffect, useRef, useState } from "react";
import { useOwner } from "../frame/frame";
import type { Remedy } from "../logic/refusals";
import { listedIn, uncoveredHelp } from "../places/home/hills/may-sell";
import type { HOME } from "../places/home/words";

export type Help = readonly [keyof typeof HOME, string];
const WAYS: Record<Exclude<Remedy, "coins">, Help> = { permission: ["signNew", "/grant"], ether: ["addEther", "/deposit#ether"], money: ["addMoney", "/deposit"], "turn-on": ["turnOn", "/settings#real-money"] };

/**
 * Null: nothing the owner could do, or not known yet. Where the permission did not cover a coin, only the owner's settings
 * know whether it is missing on the list too. They are read for this alone, and until then no word stands there that could
 * change under a finger.
 */
export function useHelp(remedy: Remedy | null, token: string | null): Help | null {
  const { settings, refreshSettings } = useOwner().chat, on = remedy === "coins", asked = useRef(false), [over, setOver] = useState(false);
  useEffect(() => { if (!on || settings !== null) return; if (!asked.current) { asked.current = true; refreshSettings(); } const w = setTimeout(() => setOver(true), 4000); return () => clearTimeout(w); }, [on, settings, refreshSettings]);
  return !remedy ? null : remedy !== "coins" ? WAYS[remedy] : settings !== null || over ? uncoveredHelp(token, listedIn(settings)) : null;
}
