"use client";

import { LIGHTER_MARKETS_V1, SETTINGS_DEFAULTS, PERPS_NUM_BOUNDS } from "@merrymen/core";
import { PerpsLinks, PerpsModeBadge } from "./PerpsScreen";
import { SignIn } from "./HostedControls";
import { FIELDS, usePerpsSettings } from "@/world/logic/usePerpsSettings";
import "./perps-desk.css";

export function PerpsSettings({ offered }: { offered: boolean }) {
  const {
    account, accountError, refresh, text, markets, driver, setDriver, message, busy, save, signedOut, offOnly, ours,
    typeField, toggleMarket, reload,
  } = usePerpsSettings({ offered });
  return <section className="perps-desk"><div className="perps-title-row"><h1>Perps settings</h1><PerpsModeBadge/></div><PerpsLinks/><p>Settings apply only to your Perps wallet. Leverage magnifies simulated gains and losses. The signed grant remains an additional limit.</p>
    {accountError && <p role="alert">{accountError}</p>}{signedOut && <SignIn onDone={refresh}/>}
    {!account && !accountError && <p>Loading your account…</p>}
    {offOnly && <button disabled={busy} onClick={() => void save(false)}>Switch entries off</button>}
    {ours && <><p>New entries: {ours.values.perpsEnabled ? "enabled" : "off"}. Driver: {ours.values.perpsDriver ?? SETTINGS_DEFAULTS.perpsDriver}.</p><div className="perps-actions"><button disabled={busy || !offered || ours.values.perpsEnabled === true} onClick={() => void save(true)}>Enable entries</button><button disabled={busy} onClick={() => void save(false)}>Switch entries off</button></div>{!offered && <p>Paper perpetuals are disabled on this server. Switching entries off and recovery remain available.</p>}
      <label>Strategy<select value={driver} disabled={busy || !offered} onChange={event => setDriver(event.target.value)}><option value="perp-trend">Deterministic trend rules</option><option value="manual">Manual — no automatic entries</option>{!["perp-trend", "manual"].includes(driver) && <option value={driver} disabled>Unsupported stored driver</option>}</select></label>
      <fieldset disabled={busy || !offered}><legend>Markets the worker may open</legend>{LIGHTER_MARKETS_V1.map(market => <label key={market.key}><input type="checkbox" checked={markets.includes(market.key)} onChange={event => toggleMarket(market.key, event.target.checked)}/>{market.key}</label>)}</fieldset>
      <div className="perps-settings-grid">{FIELDS.map(([key, label]) => <label key={key}>{label}<input inputMode={PERPS_NUM_BOUNDS[key].decimals === 0 ? "numeric" : "decimal"} value={text[key] ?? String(ours.values[key] ?? SETTINGS_DEFAULTS[key])} disabled={busy || !offered} onChange={event => typeField(key, event.target.value)}/></label>)}</div>
      <button disabled={busy || !offered} onClick={() => void save()}>Save risk settings</button><p>Saving risk settings never switches entries back on. Close all&apos;s halt is lifted only by an explicit practice reset.</p></>}
    {message && <p role="status">{message}</p>}<button disabled={busy} onClick={reload}>Reload settings</button>
  </section>;
}
