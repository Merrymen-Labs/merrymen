/**
 * WHAT WAITS TO BE KEPT, one place for all of it. The form holds typed words and figures in one drawer and every switch
 * and list in a drawer of its own; here both are one list, a value that was put back to what it was is no change, and
 * undoing empties every drawer. Nothing here talks to the server: `form.save()` does, for the owner it was read for.
 */
import type { useSettingsForm } from "../../logic/useSettingsForm";

export type Form = Extract<ReturnType<typeof useSettingsForm>, { ready: true }>;
/** The switches and lists the form keeps apart: where one waits, and who puts it there. */
export const APART = {
  basketSymbols: ["symbols", "setSymbols"], customTokens: ["tokens", "setTokens"],
  telegramEnabled: ["tgEnabled", "setTgEnabled"], telegramControlEnabled: ["tgControl", "setTgControl"], telegramTransferEnabled: ["tgTransfer", "setTgTransfer"], telegramNotifyEnabled: ["tgNotify", "setTgNotify"], telegramGroupsEnabled: ["tgGroups", "setTgGroups"], telegramGroupCoinsEnabled: ["tgGroupCoins", "setTgGroupCoins"], telegramGroupsChattiness: ["tgChattiness", "setTgChattiness"], telegramAllowlist: ["allowlist", "setAllowlist"],
  xPublicWalletIntro: ["xPublicWalletIntro", "setXPublicWalletIntro"], xTokenAddresses: ["xTokenAddresses", "setXTokenAddresses"], xTradeResults: ["xTradeResults", "setXTradeResults"],
  liveTradingEnabled: ["liveTrading", "setLiveTrading"], assetMode: ["assetMode", "setAssetMode"], officialCoinsEnabled: ["officialCoins", "setOfficialCoins"],
  trencherLiveEnabled: ["trencherLive", "setTrencherLive"], trencherFastEnabled: ["trencherFast", "setTrencherFast"], discoveryEnabled: ["discoveryEnabled", "setDiscoveryEnabled"], scoutEnabled: ["scoutEnabled", "setScoutEnabled"], classSnipeEnabled: ["classSnipe", "setClassSnipe"],
  fomoDataAccess: ["fomoData", "setFomoData"], fomoMonitoringEnabled: ["fomoMonitoring", "setFomoMonitoring"], fomoFollowEnabled: ["fomoFollow", "setFomoFollow"],
  deskEnabled: ["deskEnabled", "setDeskEnabled"], virtualsEnabled: ["virtualsEnabled", "setVirtualsEnabled"],
  telegramPcControlEnabled: ["pcEnabled", "setPcEnabled"], telegramCapabilities: ["caps", "setCaps"], telegramShellAllowlist: ["shellList", "setShellList"], telegramAppAllowlist: ["appList", "setAppList"], telegramAgentEnabled: ["agentEnabled", "setAgentEnabled"], telegramAgentAutoShell: ["agentAutoShell", "setAgentAutoShell"],
} as const satisfies Record<string, readonly [keyof Form, keyof Form]>;
type ApartKey = keyof typeof APART;
const isApart = (key: string): key is ApartKey => key in APART;

/** Never shown again and never put back: the server gives only their last four signs. */
export const SECRETS: ReadonlySet<string> = new Set(["groqApiKey", "anthropicApiKey", "llmApiKey", "telegramBotToken", "bundlerApiKey", "rialtoApiKey", "virtualsApiKey", "bitqueryApiKey", "merrymenToken", "fomoApiKey", "telegramTranscribeKey", "rpcMainnet", "rpcTestnet", "bundlerUrl"]);
/** Yes and no that the form has no drawer for; they travel among the typed words, as real booleans. */
const PLAIN_SWITCH: ReadonlySet<string> = new Set(["publicBook", "paperTradingEnabled"]);

const same = (a: unknown, b: unknown): boolean => {
  if (a === b) return true; if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => JSON.stringify(x) === JSON.stringify(b[i])); if (typeof a === "boolean" || typeof b === "boolean" || Array.isArray(a) || Array.isArray(b)) return false;
  const s = String(a ?? "").trim(), t = String(b ?? "").trim(); return s === t || (s !== "" && t !== "" && Number.isFinite(Number(s)) && Number(s) === Number(t));
};
type Read = Pick<Form, "view"> & Partial<Record<keyof Form, unknown>>;
/** What the server holds, or what holds while nothing was saved. */
export const savedOf = (form: Read, key: string): unknown => { const v = (form.view.values as Record<string, unknown>)[key]; return v ?? (form.view.defaults as Record<string, unknown>)[key]; };

export interface Change { key: string; from: unknown; to: unknown }
/** Everything that would change if it were kept now. */
export function changesOf(form: Read & { draft: Record<string, unknown> }): Change[] {
  const out: Change[] = [];
  for (const [key, to] of Object.entries(form.draft)) if (SECRETS.has(key) || !same(to === "" ? (form.view.defaults as Record<string, unknown>)[key] ?? "" : to, savedOf(form, key) ?? "")) out.push({ key, from: SECRETS.has(key) ? null : savedOf(form, key), to });
  for (const [key, [raw]] of Object.entries(APART)) { const to = form[raw]; if (to !== null && to !== undefined && !same(to, savedOf(form, key))) out.push({ key, from: savedOf(form, key), to }); }
  return out;
}
/** Every setting as it would stand once kept: figures as numbers, whatever was typed. */
export function standing(form: Read & { draft: Record<string, unknown> }): Record<string, unknown> {
  const d = form.view.defaults as Record<string, unknown>, out: Record<string, unknown> = { ...d }; for (const [k, v] of Object.entries(form.view.values)) if (v !== null && v !== undefined) out[k] = v;
  for (const { key, to } of changesOf(form)) { if (SECRETS.has(key)) continue; out[key] = to === "" ? d[key] : typeof d[key] === "number" && Number.isFinite(Number(to)) ? Number(to) : to; } return out;
}

const typed = (value: string) => ({ target: { value } }) as React.ChangeEvent<HTMLInputElement>;
/** One value into the form. What equals the saved one is taken back out of it, so that the ribbon does not count it; nothing at all takes back whatever was typed. */
export function put(form: Form, key: string, value: unknown): void {
  if (value === undefined && !isApart(key)) { form.setDraft(({ [key]: _, ...rest }) => rest); return; }
  const back = value === undefined || (!SECRETS.has(key) && same(value, savedOf(form, key)));
  if (isApart(key)) { (form[APART[key][1]] as (v: unknown) => void)(back ? null : value); return; }
  if (key in form.numError) form.setNumError(({ [key]: _, ...rest }) => rest);
  if (back) { form.setDraft(({ [key]: _, ...rest }) => rest); return; }
  if (PLAIN_SWITCH.has(key)) { form.setDraft((was) => ({ ...was, [key]: (value === true) as unknown as string })); return; }
  if (typeof value === "number") form.setNum(key as never)(typed(String(value))); else form.set(key as never)(typed(String(value ?? "")));
}
/** A figure that somebody typed and nobody can read: Keep refuses until it is one. Never an empty word, which would mean "the default". */
export const unreadable = (form: Form, key: string, why: string): void => form.setNumError((was) => ({ ...was, [key]: why }));

/** Every drawer empty again. */
export function undo(form: Form): void {
  form.setDraft({}); form.setNumError({}); form.setErrors([]); form.setBotClaimed(null); form.setTradeNewToken(true); form.setNewToken({ symbol: "", address: "", decimals: "18" });
  for (const [, set] of Object.values(APART)) (form[set] as (v: null) => void)(null);
}
/** Which of these came back otherwise than they were sent. A secret says nothing about itself, so it is only asked whether one is there. */
export function missed(changes: readonly Change[], view: Form["view"]): string[] {
  const now = { view } as Read; return changes.filter(({ key, to }) => { if (SECRETS.has(key)) { const s = (view as unknown as Record<string, { set?: boolean } | undefined>)[key]; return s !== undefined && typeof s === "object" && s.set !== (to !== ""); } return !same(to === "" ? (view.defaults as Record<string, unknown>)[key] ?? "" : to, savedOf(now, key) ?? ""); }).map((c) => c.key);
}
