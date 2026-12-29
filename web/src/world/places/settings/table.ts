/**
 * EVERY SETTING, AND THE THING IN HIS TENT IT LIVES IN. A thing is what he holds or stands before; a line is one
 * sentence of his with one golden word in it, and under it whatever changes that word. The address of a line is its
 * name: /settings#profit. Nothing here draws or saves; the rest of the tent reads it.
 */
import type { ArtName } from "../../kit";
import type { Dial } from "./reads";

/** Two ropes. In front hangs what a person has to decide; behind the last tool there hangs everything the agent settles by itself until somebody wants it otherwise. */
export const ROPES = { front: ["me", "much", "birds", "bell", "account"], experts: ["real", "buys", "coins", "mind", "orders", "apps", "perps", "solana", "box"] } as const;
export type RopeId = keyof typeof ROPES;
export const THING_IDS = [...ROPES.front, ...ROPES.experts] as const;
export type ThingId = (typeof THING_IDS)[number];
export const ropeOf = (id: ThingId): RopeId => ((ROPES.front as readonly string[]).includes(id) ? "front" : "experts");
/** The tool on each rope that lets the other one down: called like the rope it leads to. */
export const DOORS = { experts: { art: "chestShut", to: "real" }, front: { art: "back", to: "me" } } as const satisfies Record<RopeId, { art: ArtName; to: ThingId }>;
/** What hangs on a rope: the way in hangs last, the way back first. */
export const hangs = (rope: RopeId, has: (id: ThingId) => boolean): (ThingId | RopeId)[] => { const own = (ROPES[rope] as readonly ThingId[]).filter(has); return rope === "front" ? [...own, "experts"] : ["front", ...own]; };
export const isDoor = (id: ThingId | RopeId | undefined): id is RopeId => id !== undefined && Object.hasOwn(DOORS, id);

/** How a figure is shown and set. `per` is how many of the server's units one shown unit has: 1% is 100 of them. */
export interface Figure { unit: "usd" | "big" | "pct" | "min" | "sec" | "count"; per: number; min: number; max: number; stops: readonly number[]; decimals?: number; /** The word that stands for zero, where zero is not simply nothing. */ zero?: "zNever" | "zOff" | "zNoGuard" | "zNoFloor" | "zNoLimit" | "zNothing" | "zAny" | "zNoFee" }
const usd = (min: number, max: number, stops: readonly number[], zero?: Figure["zero"]): Figure => ({ unit: "usd", per: 1, min, max, stops, zero });
const pct = (min: number, max: number, stops: readonly number[], zero?: Figure["zero"]): Figure => ({ unit: "pct", per: 100, min, max, stops, zero });
const count = (min: number, max: number, stops: readonly number[], zero?: Figure["zero"]): Figure => ({ unit: "count", per: 1, min, max, stops, zero, decimals: 0 });

export interface Line {
  thing: ThingId;
  /** The settings it changes, in the server's names. Empty: it changes something that is not among them. */
  keys: readonly string[];
  art: ArtName;
  /** Asked of `wayReads` before it is drawn as working. */
  dial?: Dial;
  figure?: Figure;
  /** Drawn only where somebody runs Merrymen on a machine of their own: the hosted server drops these from a save. */
  own?: true;
  /** Any change loosens or tightens a check that stops buys at a manipulated price. */
  guard?: true;
  /** Drawn only where the server runs the Fomo research. */
  fomo?: true;
  /** Works without a sign-in: it lives in this browser. */
  free?: true;
  /** It is saved by itself, by a press of its own, and never waits in the ribbon. */
  apart?: true;
}

export const LINES = {
  // Face and name
  name: { thing: "me", keys: ["agentName"], art: "note" },
  look: { thing: "me", keys: [], art: "mirror", free: true, apart: true },
  picture: { thing: "me", keys: [], art: "map", apart: true },
  book: { thing: "me", keys: ["publicBook"], art: "letter" },
  // Real money
  real: { thing: "real", keys: ["liveTradingEnabled"], art: "gate", apart: true },
  signed: { thing: "real", keys: [], art: "wall", apart: true },
  // What I buy
  way: { thing: "buys", keys: ["strategy"], art: "map" },
  assets: { thing: "buys", keys: ["assetMode"], art: "sack", dial: "assetMode" },
  basket: { thing: "buys", keys: ["basketSymbols"], art: "basket", dial: "basketSymbols" },
  token: { thing: "buys", keys: ["customTokens"], art: "coin" },
  official: { thing: "buys", keys: ["officialCoinsEnabled"], art: "star" },
  // How much, and when I sell
  level: { thing: "much", keys: ["strategistStopLossBps", "takeProfitBps", "buyPerTickUsdg", "llmMaxActionUsdg", "slippageBps", "maxImpactBps"], art: "belt" },
  size: { thing: "much", keys: ["buyPerTickUsdg"], art: "dollar", dial: "buyPerTickUsdg", figure: usd(1, 100_000, [5, 10, 25, 50, 100, 250]) },
  aisize: { thing: "much", keys: ["llmMaxActionUsdg"], art: "dollar", dial: "llmMaxActionUsdg", figure: usd(1, 100_000, [5, 10, 25, 50, 100, 200]) },
  gap: { thing: "much", keys: ["gapEnterBudgetUsdg"], art: "door", dial: "gapEnterBudgetUsdg", figure: usd(1, 1_000_000, [25, 50, 75, 150, 300]) },
  profit: { thing: "much", keys: ["takeProfitBps"], art: "target", dial: "takeProfitBps", figure: pct(0, 10_000, [0, 5, 12, 20, 40, 100], "zNever") },
  loss: { thing: "much", keys: ["strategistStopLossBps"], art: "net", dial: "strategistStopLossBps", figure: pct(0, 100, [0, 5, 8, 15, 25, 35], "zOff") },
  idle: { thing: "much", keys: ["idleFloorUsdg"], art: "chest", dial: "idleFloorUsdg", figure: usd(0, 1_000_000, [0, 25, 50, 100, 250, 500]) },
  chatsize: { thing: "much", keys: ["telegramMaxActionUsdg"], art: "horn", figure: usd(1, 100_000, [5, 10, 25, 50, 100]) },
  // Telegram and X
  telegram: { thing: "birds", keys: ["telegramEnabled", "telegramBotToken"], art: "bird" }, // The switch comes first: a line's control writes its first key.
  chatmay: { thing: "birds", keys: ["telegramControlEnabled"], art: "horn" },
  chatsend: { thing: "birds", keys: ["telegramTransferEnabled"], art: "sack" },
  chatday: { thing: "birds", keys: ["telegramTransferDailyUsdg"], art: "dollar", figure: usd(1, 1_000_000, [10, 25, 50, 100, 250]) },
  chats: { thing: "birds", keys: ["telegramAllowlist"], art: "key" },
  notify: { thing: "birds", keys: ["telegramNotifyEnabled"], art: "bell" },
  every: { thing: "birds", keys: ["telegramNotifyEveryMin"], art: "trumpet" },
  digest: { thing: "birds", keys: ["telegramDigestHour"], art: "sun" },
  groups: { thing: "birds", keys: ["telegramGroupsEnabled"], art: "fire" },
  groupcoins: { thing: "birds", keys: ["telegramGroupCoinsEnabled"], art: "coin" },
  chatty: { thing: "birds", keys: ["telegramGroupsChattiness"], art: "squeezebox" },
  xposting: { thing: "birds", keys: [], art: "bird", apart: true },
  xvoice: { thing: "birds", keys: ["xVoice"], art: "quill" },
  xwallet: { thing: "birds", keys: ["xPublicWalletIntro"], art: "note" },
  xaddresses: { thing: "birds", keys: ["xTokenAddresses"], art: "map" },
  xresults: { thing: "birds", keys: ["xTradeResults"], art: "flag" },
  xproof: { thing: "birds", keys: [], art: "check", apart: true },
  // Claude and apps
  apps: { thing: "apps", keys: [], art: "key", apart: true },
  connect: { thing: "apps", keys: [], art: "door", apart: true },
  downloads: { thing: "apps", keys: [], art: "box", apart: true },
  // Standing orders
  orders: { thing: "orders", keys: ["agentBrief"], art: "letter" },
  // New coins
  hunt: { thing: "coins", keys: ["strategy", "assetMode", "tickSeconds", "officialCoinsEnabled", "discoveryEnabled", "trencherFastEnabled", "liveTradingEnabled", "trencherLiveEnabled"], art: "net", apart: true },
  huntlive: { thing: "coins", keys: ["trencherLiveEnabled"], art: "gate", dial: "trencherLiveEnabled" },
  fast: { thing: "coins", keys: ["trencherFastEnabled"], art: "boot", dial: "trencherFastEnabled" },
  scan: { thing: "coins", keys: ["discoveryEnabled"], art: "star" },
  scanevery: { thing: "coins", keys: ["discoveryIntervalMin"], art: "moon", figure: { unit: "min", per: 1, min: 1, max: 1440, stops: [1, 5, 10, 30, 60], decimals: 0 } },
  focus: { thing: "coins", keys: ["discoveryFocus"], art: "map" },
  scout: { thing: "coins", keys: ["scoutEnabled"], art: "boot" },
  scoutall: { thing: "coins", keys: ["scoutBudgetUsdg"], art: "sack", figure: usd(0, 1_000_000, [0, 25, 50, 100, 250], "zNothing") },
  scouteach: { thing: "coins", keys: ["scoutPerTokenUsdg"], art: "coin", figure: usd(0, 1_000_000, [0, 5, 10, 25, 50], "zNothing") },
  launches: { thing: "coins", keys: ["classSnipeEnabled"], art: "kite" },
  launchsize: { thing: "coins", keys: ["classPerEntryUsdg"], art: "dollar", figure: usd(0, 1_000_000, [0, 5, 10, 25, 50], "zNothing") },
  launchmax: { thing: "coins", keys: ["classMaxPositions"], art: "bowl", figure: count(0, 1000, [0, 1, 3, 5, 10], "zNoLimit") },
  launchhold: { thing: "coins", keys: ["classMaxHoldSec"], art: "sun", figure: { unit: "min", per: 60, min: 1, max: 43_200, stops: [30, 60, 180, 360, 1440, 4320], decimals: 0 } },
  launchexit: { thing: "coins", keys: ["classExitAtGraduationPct"], art: "flag", figure: { unit: "pct", per: 1, min: 1, max: 100, stops: [50, 70, 85, 95, 100], decimals: 0 } },
  fomo: { thing: "coins", keys: ["fomoDataAccess"], art: "question", fomo: true },
  fomowatch: { thing: "coins", keys: ["fomoMonitoringEnabled"], art: "glass", fomo: true },
  fomoact: { thing: "coins", keys: ["fomoFollowEnabled"], art: "arrow", fomo: true },
  // My AI
  ai: { thing: "mind", keys: ["llmProvider"], art: "lamp" },
  aikey: { thing: "mind", keys: ["groqApiKey", "anthropicApiKey", "llmApiKey"], art: "key" },
  model: { thing: "mind", keys: ["llmProviderModel", "groqModel", "llmModel"], art: "lantern" },
  aievery: { thing: "mind", keys: ["llmIntervalMin"], art: "moon", dial: "llmIntervalMin", figure: { unit: "min", per: 1, min: 1, max: 1440, stops: [5, 15, 30, 60, 240], decimals: 0 } },
  holder: { thing: "mind", keys: [], art: "sack", apart: true },
  // Sound and language
  sound: { thing: "bell", keys: [], art: "bell", free: true, apart: true },
  calm: { thing: "bell", keys: [], art: "moon", free: true, apart: true },
  language: { thing: "bell", keys: [], art: "horn", free: true, apart: true },
  tour: { thing: "bell", keys: [], art: "map", free: true, apart: true },
  // Perps, Solana
  perps: { thing: "perps", keys: ["perpsEnabled", "perpsDriver", "perpsMarkets"], art: "target", apart: true },
  solana: { thing: "solana", keys: [], art: "sun", apart: true },
  // Fine tuning
  lookevery: { thing: "box", keys: ["tickSeconds"], art: "glass", figure: { unit: "sec", per: 1, min: 15, max: 3600, stops: [15, 30, 60, 120, 300], decimals: 0 } },
  slip: { thing: "box", keys: ["slippageBps"], art: "arrow", figure: pct(0.01, 10, [0.5, 1, 2, 3, 5]) },
  impact: { thing: "box", keys: ["maxImpactBps"], art: "stone", guard: true, figure: pct(0, 100, [0, 1, 2, 3, 5, 10], "zNoGuard") },
  pool: { thing: "box", keys: ["minPoolLiquidityUsdg"], art: "bowl", guard: true, figure: { unit: "big", per: 1, min: 0, max: 100_000_000, stops: [0, 10_000, 25_000, 50_000, 100_000], decimals: 0, zero: "zNoFloor" } },
  jump: { thing: "box", keys: ["maxPriceDivergenceBps"], art: "hoop", guard: true, figure: pct(0.1, 100, [1, 3, 5, 10, 20]) },
  raised: { thing: "box", keys: ["classMinDepthUsdg"], art: "chest", guard: true, figure: usd(0, 10_000_000, [0, 100, 250, 500, 1000], "zNoFloor") },
  smallest: { thing: "box", keys: ["memecoinMinFdvUsd"], art: "coin", figure: { unit: "big", per: 1, min: 0, max: 1e12, stops: [0, 100_000, 1_000_000, 10_000_000, 100_000_000], decimals: 0, zero: "zAny" } },
  desk: { thing: "box", keys: ["deskEnabled"], art: "question", dial: "deskEnabled" },
  desksteps: { thing: "box", keys: ["deskMaxSteps"], art: "stone", dial: "deskEnabled", figure: count(1, 12, [1, 2, 4, 8, 12]) },
  venue: { thing: "box", keys: ["swapVenue"], art: "door" },
  fee: { thing: "box", keys: ["perfFeeBps"], art: "sack", figure: pct(0, 50, [0, 5, 10, 20], "zNoFee") },
  vault: { thing: "box", keys: ["ponsClassVaultFactory"], art: "chestShut" },
  breaker: { thing: "box", keys: ["breakerAddress"], art: "wall" },
  v4: { thing: "box", keys: ["v4AdapterAddress"], art: "lock" },
  pons: { thing: "box", keys: ["ponsAdapterAddress"], art: "lock" },
  selftest: { thing: "box", keys: [], art: "arrow", apart: true },
  streams: { thing: "box", keys: ["virtualsEnabled", "virtualsApiKey"], art: "trumpet", own: true },
  chainkeys: { thing: "box", keys: ["bundlerApiKey", "bundlerUrl", "rpcMainnet", "rpcTestnet"], art: "key", own: true },
  minekeys: { thing: "box", keys: ["bitqueryApiKey", "merrymenToken", "fomoApiKey", "llmBaseUrl", "rialtoApiKey", "rialtoApiKeyHeader"], art: "key", own: true },
  computer: { thing: "box", keys: ["telegramPcControlEnabled", "telegramCapabilities", "telegramAgentEnabled", "telegramAgentAutoShell", "telegramAgentMaxSteps", "telegramShellAllowlist", "telegramAppAllowlist", "telegramFilesRoot"], art: "warning", own: true },
  voicenotes: { thing: "box", keys: ["telegramTranscribeKey", "telegramTranscribeBase"], art: "trumpet", own: true },
  practice: { thing: "box", keys: ["paperTradingEnabled"], art: "target" },
  practicemoney: { thing: "box", keys: ["paperStartUsdg"], art: "coin", figure: usd(1, 10_000_000, [100, 500, 1000, 5000, 10_000]) },
  // Account
  signin: { thing: "account", keys: [], art: "door", apart: true },
  leave: { thing: "account", keys: [], art: "boot", apart: true },
} as const satisfies Record<string, Line>;
export type LineId = keyof typeof LINES;
export const LINE_IDS = Object.keys(LINES) as LineId[];
export const lineOf = (id: LineId): Line => LINES[id];
export const linesOf = (thing: ThingId): LineId[] => LINE_IDS.filter((id) => LINES[id].thing === thing);

/** Where he stands with it, what hangs from the rope for it, and which of its lines are said in the first sentence. */
export const THINGS: Record<ThingId, { spot: string; art: ArtName; head: readonly LineId[] }> = {
  me: { spot: "mirror", art: "mirror", head: ["name", "look"] },
  real: { spot: "gate", art: "gate", head: ["real"] },
  buys: { spot: "stall", art: "basket", head: ["way"] },
  much: { spot: "bow", art: "bow", head: ["size", "aisize", "gap", "profit", "loss"] },
  birds: { spot: "bird", art: "bird", head: ["telegram"] },
  apps: { spot: "keys", art: "key", head: ["apps"] },
  orders: { spot: "letter", art: "letter", head: ["orders"] },
  coins: { spot: "net", art: "net", head: ["hunt"] },
  mind: { spot: "lamp", art: "lamp", head: ["ai"] },
  bell: { spot: "bell", art: "bell", head: ["sound", "language"] },
  perps: { spot: "", art: "target", head: ["perps"] },
  solana: { spot: "", art: "sun", head: ["solana"] },
  box: { spot: "box", art: "box", head: ["lookevery", "slip"] },
  account: { spot: "", art: "door", head: ["signin"] },
};

/**
 * EVERY ADDRESS THAT EVER POINTED INTO THE OLD PAGE still opens the right line. Links in old messages, in Telegram, in
 * an assistant's answer and on our own pages use them.
 */
export const OLD: Readonly<Record<string, LineId | "ask">> = {
  proposal: "ask", "tell-your-agent": "ask", "agent-settings": "way", "trading-basket": "basket", "trencher-mode": "hunt", "trencher-setup": "hunt",
  "launchpad-buying": "launches", "real-money": "real", "live-trading": "real", telegram: "telegram", "telegram-groups": "groups", "telegram-privacy-mode": "groups", "x-posting": "xposting",
};

export type Open = { thing: ThingId; line: LineId | null; ask: boolean };
/** What an address opens: a thing at rest, one of its lines, or the field. Anything unknown is the front, never an empty tent. */
export function openOf(hash: string | null | undefined): Open {
  const id = (hash ?? "").replace(/^#/, "").toLowerCase(), old = Object.hasOwn(OLD, id) ? OLD[id] : undefined; if (old === "ask") return { thing: "me", line: null, ask: true };
  const bare = id.replace(/-$/, ""), line = old ?? (Object.hasOwn(LINES, bare) && (bare !== id || !(THING_IDS as readonly string[]).includes(id)) ? (bare as LineId) : null); if (line) return { thing: LINES[line].thing, line, ask: false };
  if (id === "experts") return { thing: DOORS.experts.to, line: null, ask: false };
  // A thing and its first line may share a name: the thing at rest is what a person who walks there means.
  return { thing: (THING_IDS as readonly string[]).includes(id) ? (id as ThingId) : "me", line: null, ask: false };
}
export const thingHref = (id: ThingId) => `/settings#${id}`;
/** Three lines are called like their thing; their own address is the thing's with a dash. */
export const lineHref = (id: LineId) => `/settings#${(THING_IDS as readonly string[]).includes(id) ? `${id}-` : id}`;
