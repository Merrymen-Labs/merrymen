"use client";
/**
 * THE PERPS SETTINGS, WITHOUT THEIR DRAWING.
 *
 * Everything the old page knew above its `return`, moved word for word: read
 * for this login, saved for this login, switched on only against the version
 * that was read, and switched off whatever else is broken.
 */
import { useEffect, useRef, useState } from "react";
import { SETTINGS_DEFAULTS, PERPS_NUM_BOUNDS } from "@merrymen/core";
import { walletUrl } from "@/lib/wallet-param";
import { fetchAccountForSession } from "@/terminal/account-session";
import { requestJson } from "@/terminal/request-json";
import { usePerpsAccount } from "@/terminal/usePerpsAccount";
import { leftOutOf } from "./settings-save";

export const FIELDS = [
  ["perpsMaxLeverage", "Maximum leverage"], ["perpsPerTradeUsdg", "Maximum opening notional (USDG)"],
  ["perpsMaxOpenNotionalUsdg", "Total open notional limit (USDG)"], ["perpsMaxCollateralUsdg", "Collateral limit (USDG)"],
  ["perpsMaxOpensPerDay", "Maximum opens per day"], ["perpsStopLossPct", "Stop distance (% of price)"],
  ["perpsTakeProfitPct", "Take-profit distance (%; zero means none)"], ["perpsLiqBufferPct", "Liquidation buffer (% of entry)"],
  ["perpsMaxSlippageBps", "Maximum slippage (basis points)"], ["perpsStopSlipBps", "Stop slippage (basis points)"],
] as const;
export type NumericKey = typeof FIELDS[number][0];
/** What each of them is called when the server left it out. */
const NAMES: Readonly<Record<string, string>> = { ...Object.fromEntries(FIELDS), perpsEnabled: "New entries", perpsDriver: "Strategy", perpsMarkets: "Markets the worker may open" };
type Values = Partial<Record<NumericKey, number>> & { perpsEnabled?: boolean; perpsMarkets?: string[]; perpsDriver?: string };
interface SettingsRead { values: Values; version: string; owner: string | null }

export type PerpsSettingsState = ReturnType<typeof usePerpsSettings>;

export function usePerpsSettings({ offered }: { offered: boolean }) {
  const { account, error: accountError, refresh } = usePerpsAccount(false);
  const [settings, setSettings] = useState<SettingsRead | null>(null);
  const [text, setText] = useState<Partial<Record<NumericKey, string>>>({});
  const [markets, setMarkets] = useState<string[]>([]);
  const [driver, setDriver] = useState("perp-trend");
  const [message, setMessage] = useState("");
  /** What the server left out of the last save, or that new trades are off, and whose that was. Reading the settings again empties `message`, and a message without settings means that they could not be read. So this is said again once they are, or beside why they were not, until the next save or Reload. */
  const missed = useRef<{ of: string | null; said: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const flight = useRef(false);
  const [revision, setRevision] = useState(0);
  const owner = account?.session.address ?? null;
  const authority = `${account?.session.hosted}:${owner}:${account?.status.grant?.smartAccount}:${account?.status.grant?.sessionKeyAddress}`;
  const currentAuthority = useRef(authority);
  const authorityGeneration = useRef(0);
  if (currentAuthority.current !== authority) { currentAuthority.current = authority; authorityGeneration.current++; }
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    let active = true;
    const still = () => missed.current?.of === owner ? missed.current.said : "";
    setSettings(null); setText({}); setMessage("");
    if (!account || account.session.hosted && !owner) return;
    void requestJson<SettingsRead>(walletUrl("/api/settings", "perps")).then(async value => {
      const verified = await fetchAccountForSession(account.session, "perps");
      if (!active) return;
      if (verified.kind !== "ready" || !value || typeof value.values !== "object" || value.values === null || typeof value.version !== "string" || (value.owner?.toLowerCase() !== owner?.toLowerCase())) throw new Error("Settings could not be verified for this account.");
      setSettings(value); setMarkets(value.values.perpsMarkets ?? SETTINGS_DEFAULTS.perpsMarkets); setDriver(value.values.perpsDriver ?? SETTINGS_DEFAULTS.perpsDriver);
      if (still()) setMessage(still());
    }).catch(error => { if (active) setMessage([still(), error instanceof Error ? error.message : "Could not read Perps settings."].filter(Boolean).join(" ")); });
    return () => { active = false; };
  }, [owner, account?.session.hosted, !!account, revision]);
  async function save(enabled?: boolean) {
    if (!account || (!settings && enabled !== false) || flight.current) return;
    flight.current = true; setBusy(true); setMessage(""); missed.current = null;
    const started = authority;
    const startedGeneration = authorityGeneration.current;
    const assertCurrent = () => { if (!mounted.current || currentAuthority.current !== started || authorityGeneration.current !== startedGeneration) throw new Error("Your account changed. Reload before saving settings."); };
    try {
      const current = await fetchAccountForSession(account.session, "perps");
      assertCurrent();
      if (current.kind !== "ready") throw new Error("Your account changed. Reload before saving settings.");
      const body: Record<string, unknown> = { owner: account.session.hosted ? owner : undefined };
      if (enabled !== undefined) {
        body.perpsEnabled = enabled;
        if (enabled) {
          if (driver !== "perp-trend" && driver !== "manual") throw new Error("Choose a supported strategy before enabling entries.");
          body.expectedVersion = settings!.version; body.perpsDriver = driver;
        }
      } else {
        body.perpsMarkets = markets;
        if (driver !== (settings!.values.perpsDriver ?? SETTINGS_DEFAULTS.perpsDriver)) body.perpsDriver = driver;
        for (const [key, label] of FIELDS) {
          if (text[key] === undefined) continue;
          const raw = text[key]!.trim();
          const value = /^\d+(?:\.\d+)?$/.test(raw) ? Number(raw) : NaN;
          const bounds = PERPS_NUM_BOUNDS[key];
          if (!Number.isFinite(value) || value < bounds.min || value > bounds.max || Number(value.toFixed(bounds.decimals)) !== value) throw new Error(`${label}: enter ${bounds.min}–${bounds.max}, with at most ${bounds.decimals} decimal places.`);
          body[key] = value;
        }
      }
      const kept = await requestJson<{ ignored?: unknown } | null>(walletUrl("/api/settings", "perps"), { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      assertCurrent();
      const left = leftOutOf(kept?.ignored, body, NAMES);
      const off = "New Perps entries switched off. Held positions keep their protective rules.";
      if (left || enabled === false) missed.current = { of: owner, said: left ?? off };
      setMessage(left ?? (enabled === false ? off : enabled === true ? "Entries enabled. The worker still applies its risk and signal checks." : "Risk settings saved."));
      setRevision(value => value + 1); refresh();
    } catch (error) { if (mounted.current && currentAuthority.current === started && authorityGeneration.current === startedGeneration) setMessage(error instanceof Error ? error.message : "The settings save was not confirmed. Reload before trying again."); }
    finally { flight.current = false; if (mounted.current) setBusy(false); }
  }

  // From inside the drawing, with the same bodies.
  const signedOut = !!account?.session.hosted && !owner;
  /** Perps is not offered here and the settings did not read: switching entries off is still there. */
  const offOnly = !offered && !!account && !settings;
  /** The settings, only while they belong to the login on screen. A form is drawn over nothing else. */
  const ours = account && settings && settings.owner?.toLowerCase() === owner?.toLowerCase() ? settings : null;
  const typeField = (key: NumericKey, typed: string) => setText(value => ({ ...value, [key]: typed }));
  const toggleMarket = (key: string, on: boolean) => setMarkets(value => on ? [...value, key] : value.filter(held => held !== key));
  const reload = () => { missed.current = null; refresh(); setRevision(value => value + 1); };

  return {
    account, accountError, refresh, settings, setSettings, text, setText, markets, setMarkets, driver, setDriver,
    message, setMessage, busy, setBusy, flight, revision, setRevision, owner, authority, currentAuthority,
    authorityGeneration, mounted, save, signedOut, offOnly, ours, typeField, toggleMarket, reload,
  };
}
