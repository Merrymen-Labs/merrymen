"use client";
/**
 * THE SOLANA DESK, WITHOUT ITS DRAWING.
 *
 * Everything the old Solana screen knew above its `return`, moved word for word:
 * one press that sets an account up, one request at a time, a trade placed only
 * at the quote the owner just saw and always under the same request id, a
 * permission read from its bytes and signed inside its window, and signed bytes
 * that are only ever sent again. The page asks; the server decides.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { ed25519 } from "@noble/curves/ed25519";
import { CHAINS, SOLANA_USDG_MINT, TOKEN_2022_PROGRAM, base58Encode } from "../../../../packages/core/src/ids";
import { SOLANA_LIVE_MIN_TRADE_USDG_RAW, SOLANA_LIVE_PER_TRADE_BELOW_MINIMUM, SOLANA_QUOTE_MAX_AGE_MS, SOLANA_REGISTERED_AFTER_REVOKE, type SolanaPaperLimits, type SolanaQuote } from "../../../../packages/core/src/solana";
import type { SolanaPaperSnapshot } from "../../../../worker/src/solana-paper-store";
import type { SolanaBinding } from "@/lib/solana-binding-store";
import { useSolanaOwner } from "@/terminal/useSolanaOwner";
import { RequestError, UNREACHABLE } from "@/terminal/request-json";
import { OWNER_CONFIRMATION_UNAVAILABLE, outcomeAfterRefusal, pacedAnswer, refusedByServer, savedNothing, signatureOf, SolanaRequestError, type OwnerRecord, type OwnerWallet, type RecoverableSol, type RecoveryOffer, type SolanaOwnerActionsProps } from "@/world/logic/useSolanaOwnerActions";
import { ownerKeyExportEnabled, pageTrustsVaultProgram, releasedProgramSha256, SOLANA_UNRELEASED_PROGRAM } from "@/world/logic/useSolanaRecovery";
import { checkPreparedPermission, permissionExpiry, type PreparedPermission, type SignedPermissionTerms } from "@/world/logic/solana-permission";
import { deriveSolanaAta, deriveSolanaVaultAddress } from "../../../../packages/core/src/solana-live";
import { solanaUnits as units, displaySolanaAmount as display, displaySolanaAmountOrNull } from "@/lib/solana-amounts";
import { SOLANA_OTHER_SIGN_IN, type SolanaAccountLogin, type SolanaSignInRefusal } from "@/lib/solana-sign-in";
import { count as groupedCount } from "@/lib/format";
import { SOLANA_LIVE_CAP_DEFAULTS, SOLANA_LIVE_NOT_OPEN, SOLANA_LIVE_PAUSED, SOLANA_LIVE_PAUSED_NO_PERMISSION, SOLANA_LIVE_ROLLOUT_MISCONFIGURED, SOLANA_LIVE_ROLLOUT_MISCONFIGURED_NO_PERMISSION,
  solanaLiveCapRefusal, solanaLiveCapsExceeded, solanaLiveSavedAboveCaps, solanaLiveSessionAboveCaps, type SolanaLiveCaps } from "@/lib/solana-live-caps";

export const WSOL = "So11111111111111111111111111111111111111112";
/**
 * The form's starting limits in paper mode: 10 and 50 USDG; 0.1 and 0.5 SOL sold, should live be chosen once limits are saved.
 * Paper limits last as long as a permission may (168 hours), so a paper account trades for a week before one press renews
 * them; live starts at a day, as before, since it trades real funds.
 */
const PAPER_DEFAULTS = { perTrade: "10", daily: "50", perTradeSol: "0.1", dailySol: "0.5", hours: "168" } as const;
const LIVE_DEFAULT_HOURS = "24";
/** The steps of the one-press setup (startSetup), and what its button says while each runs. */
type SetupStep = "wallet" | "verify" | "limits" | "portfolio";
export const SETUP_LABELS: Record<SetupStep, string> = { wallet: "Creating your wallet…", verify: "Approve the signature in your wallet…", limits: "Saving your limits…", portfolio: "Opening your portfolio…" };
/** A time as this page shows trades and limits: to the minute, in UTC. Null for anything that is not a real instant. */
export function utcMinute(ms: unknown): string | null {
  return typeof ms === "number" && Number.isFinite(new Date(ms).getTime()) ? `${new Date(ms).toISOString().slice(0, 16).replace("T", " ")} UTC` : null;
}
/** Saved limits in one line, for an account whose limits need no attention. */
export function limitsSummary(limits: SolanaPaperLimits): string {
  return [`${display(limits.perTradeUsdg)} USDG a trade`, `${display(limits.dailyUsdg)} USDG a day`, `${limits.maxOpsPerDay} trades a day`,
    `${limits.maxDrawdownBps / 100}% maximum drawdown`, `until ${utcMinute(limits.expiresAtMs) ?? "an unknown time"}`].join(" · ");
}
type RuntimeStatus = {
  owner: string; requestedMode: "paper" | "live"; paper: SolanaPaperSnapshot | null;
  live: { ready: boolean; canExit?: boolean; cashTokenAccount?: string | null; blockers: string[]; programId: string | null; vault: string | null; session: string | null; pending: Receipt[];
    balances?: { slot: number; cashUsdg: string; wsolRaw: string } | null;
    /** What the session may trade: the live book once it exists; before that, chain cash and no SOL. */
    tradable?: { cashUsdg: string; wsolRaw: string; quarantinedWsolRaw?: string } | null;
    book?: { realizedPnlUsdgRaw: string; networkFeesLamports: string; unresolvedFeeCount?: number; reservedUnknownFeeLamports?: string; quarantinedWsolRaw?: string } | null;
    history?: Receipt[]; ownerTransaction?: { signature: string; status: string; kind?: string;
      /** A revocation signed beside it (the revoke slot), with its own signature and outcome. */
      revoke?: { signature: string; status: string; kind?: string; revokeAgain?: boolean } | null } | null;
    /** Not blockers: a low shared fee payer, an owner wallet short of SOL for revoke or withdraw. */
    warnings?: string[];
    feePayer?: { lamports: string; level: FeePayerLevel } | null;
    ownerWallet?: OwnerWallet | null; recoverable?: RecoverableSol | null };
  limits: SolanaPaperLimits | null;
  automation?: { workerOnline: boolean; lastSeenAtMs: number | null };
  /**
   * The live rollout (MERRYMEN_SOLANA_LIVE_TENANTS and the live caps): whether this account may go live, and the caps a new
   * permission must fit (null while a cap setting cannot be read). Never the list itself. Absent from an older server.
   */
  liveAccess?: { onList: boolean; misconfigured: boolean; caps: SolanaLiveCaps | null };
};
type Status = { binding: SolanaBinding | null; runtime: RuntimeStatus | null };
type FeePayerLevel = "ok" | "low" | "buys-blocked" | "exits-blocked";
/** The shared network fee payer's level, in the owner's words (the runtime's blockers and warnings say what follows from it). */
export const FEE_PAYER_LEVELS: Record<FeePayerLevel, string> = { ok: "funded", low: "low; trading continues and operators are alerted",
  "buys-blocked": "too low for buys; exits continue", "exits-blocked": "too low for any trade, exits included" };
/**
 * A prepared permission the owner reviews before the wallet opens. The server
 * accepts its signature for 60 seconds from prepare; the page offers to sign
 * it for less, so the signed bytes still reach the server in time.
 */
type Review = { transactionBase64: string; limits: SolanaPaperLimits; terms: SignedPermissionTerms; requiredLamports: string | null; ownerLamports: string | null; deadline: number };
const REVIEW_SIGN_WINDOW_MS = 45_000;
type Receipt = { mode?: string; requestId?: string; signature?: string; status?: string; state?: string;
  intent?: { outputMint?: string }; minOutAmount?: string; quotedOutAmount?: string; quote?: { minOutAmount?: string }; outputAmountRaw?: string };
/**
 * A preview is only good for its quote's lifetime, and only for the exact
 * trade it quoted. `movedFrom`: this is the fresh minimum a price-moved
 * refusal of that trade offered (quote.minOutAmount), below the minimum the
 * refused request carried (movedFrom). It is placed only on the owner's own
 * click, as the same trade with the same request ID and amount.
 */
type Preview = { quote: SolanaQuote; key: string; deadline: number; lifetime: number; movedFrom?: string };
/** The intent route's price-moved refusal, word for word (PRICE_MOVED in web/src/lib/solana-api.ts; a test pins the two together). */
export const SOLANA_PRICE_MOVED = "The price moved. Preview again; nothing was sent.";
/**
 * The server's answer while this account's Solana wallet was verified with another sign-in: the
 * status route's and every account route's 403, the bind route's 409. Creating or verifying a wallet
 * cannot help then (a new wallet is an orphan, a verify is refused), so the page says the way back.
 */
function otherSignIn(error: unknown): boolean {
  return error instanceof RequestError && (error.status === 403 || error.status === 409) && error.message === SOLANA_OTHER_SIGN_IN;
}
/** Why a Solana route refused the sign-in itself, by its code (solana-sign-in.ts); null for any other answer. */
function signInRefusalOf(error: unknown): SolanaSignInRefusal | null {
  return error instanceof SolanaRequestError ? error.signIn : null;
}
export const LOGIN_NAMES = { twitter: "X", email: "email", google: "Google" } as const;
/** The market's zero-output answer: no route buys this amount (TOO_SMALL in web/src/lib/solana-api.ts; pinned the same way). */
export const SOLANA_TOO_SMALL = "This amount is too small to trade: no route returns anything for it. Nothing was sent or recorded. Try a larger amount.";
/** The slippage the server's write-off quotes a lot back with (SOLANA_PAPER_WRITE_OFF_SLIPPAGE_BPS; a test keeps the two equal). */
export const SOLANA_WRITE_OFF_SLIPPAGE_BPS = 100;
/**
 * A HOSTED PAPER LOT THE OWNER MAY WRITE OFF, AND ONLY AFTER THE MARKET SAID IT IS DUST.
 *
 * A dust lot (no route buys it back) keeps its position slot, and while any
 * lot but wrapped SOL is held the paper strategy holds, so the owner can write
 * it off: POST /api/solana/paper/write-off books the whole lot at zero, only
 * on the market's own zero-output answer, and cannot be undone. The page
 * offers it only for a lot whose whole sale was just answered 400 TOO_SMALL:
 * selling the whole wrapped SOL lot in the trade form, or, for a lot the form
 * cannot sell, "Check for write-off" (a preview of selling the whole lot,
 * which records nothing). An ordinary lot never shows the offer, and nothing
 * is sent until the owner confirms. The offer holds only while the portfolio
 * still shows that exact lot. The status has no dust marker to offer it from
 * (a cross-track request asks for one); the server refuses anything that is
 * not dust (409, shown verbatim) either way.
 *
 * The check is stricter than the write-off: a paper preview is refused once
 * the book's limits (the saved ones) have expired, and while the mints'
 * safety reads are unavailable, though the write-off itself needs neither.
 * OWNER DECISION (the conservative option): the offer still needs the
 * market's zero-output answer to a check, so with expired limits the page
 * says to save new limits first. The alternative offers the write-off from a
 * status dust marker, once the status carries one.
 */
type DustLot = { mint: string; amountRaw: string; confirming: boolean };
const RAW = /^(0|[1-9][0-9]*)$/;
const DAY_MS = 86_400_000;
/**
 * What a paper book has used of its rolling 24-hour limits, counted from the book's own recent trades as the server counts
 * a new trade against them: the notional of every trade in the last 24 hours, buys and sales alike, and how many there
 * were. Null when the book carries no trade list to count (the book keeps its latest 100, more than a day may hold).
 */
export function paperUsage(paper: { trades?: unknown } | null | undefined, nowMs: number): { usedRaw: string; trades: number } | null {
  if (!paper || !Array.isArray(paper.trades)) return null;
  let used = 0n, trades = 0;
  for (const trade of paper.trades as Array<{ createdAtMs?: unknown; notionalUsdgRaw?: unknown } | null>) {
    if (typeof trade?.createdAtMs !== "number" || trade.createdAtMs <= nowMs - DAY_MS) continue;
    trades++;
    if (typeof trade.notionalUsdgRaw === "string" && RAW.test(trade.notionalUsdgRaw)) used += BigInt(trade.notionalUsdgRaw);
  }
  return { usedRaw: used.toString(), trades };
}
/**
 * QUICK AMOUNTS. The most the trade form's chips fill for one trade, and what the account holds on that side, only from
 * figures the page has:
 * - a buy: the least of the cash, the per-trade limit and, for a paper book, what is left of its 24-hour limit;
 * - a sale: the wrapped SOL held, within the SOL-per-trade limit when live.
 * A paper book with no trades left today gets nothing to fill. A sale's worth in USDG is unknown before its quote, so the
 * server may still refuse one above the per-trade limit, in its own words; the chips never fill more than is held.
 * Null when a figure is missing: no chips rather than a guess.
 */
export function quickMax(input: { side: "buy" | "sell"; mode: "paper" | "live"; limits: SolanaPaperLimits | null; nowMs: number;
  paper: { cashRaw?: unknown; positions?: ReadonlyArray<{ mint: string; amountRaw: string }>; trades?: unknown } | null;
  tradable: { cashUsdg: string; wsolRaw: string } | null }): { raw: bigint; held: bigint; decimals: 6 | 9 } | null {
  const { side, mode, limits, paper, tradable, nowMs } = input;
  const big = (raw: unknown) => typeof raw === "string" && RAW.test(raw) ? BigInt(raw) : null;
  const least = (...values: bigint[]) => values.reduce((low, value) => value < low ? value : low);
  if (!limits) return null;
  if (mode === "paper") {
    if (!paper) return null;
    const usage = paperUsage(paper, nowMs), spent = !!usage && usage.trades >= limits.maxOpsPerDay;
    if (side === "buy") {
      const cash = big(paper.cashRaw), perTrade = big(limits.perTradeUsdg), daily = big(limits.dailyUsdg);
      if (cash === null || perTrade === null || daily === null) return null;
      const left = usage ? daily - BigInt(usage.usedRaw) : daily;
      return { raw: spent ? 0n : least(cash, perTrade, left > 0n ? left : 0n), held: cash, decimals: 6 };
    }
    const held = big(paper.positions?.find((position) => position.mint === WSOL)?.amountRaw) ?? 0n;
    return { raw: spent ? 0n : held, held, decimals: 9 };
  }
  if (!tradable) return null;
  if (side === "buy") {
    const cash = big(tradable.cashUsdg), perTrade = big(limits.perTradeUsdg);
    return cash === null || perTrade === null ? null : { raw: least(cash, perTrade), held: cash, decimals: 6 };
  }
  const held = big(tradable.wsolRaw), cap = big(limits.perTradeWsol);
  return held === null ? null : { raw: cap === null ? held : least(held, cap), held, decimals: 9 };
}
/** The trade form's quick amounts, as shares of quickMax: a quarter, a half, all of it. */
export const QUICK_SHARES = [["25%", 4n], ["50%", 2n], ["Max", 1n]] as const;
/** A signed USDG figure for a result line: "+1.5", "-0.25", "0". Null for anything that is not a raw amount. */
function signedUsdg(raw: unknown): string | null {
  if (typeof raw !== "string" || !/^-?(0|[1-9][0-9]*)$/.test(raw) || raw.length > 41) return null;
  return (raw.startsWith("-") || raw === "0" ? "" : "+") + display(raw);
}
/** The portfolio's position count, in words. */
export const openPositions = (count: number) => count === 0 ? "No open positions." : `${count} open position${count === 1 ? "" : "s"}.`;
/**
 * One recorded paper trade as its owner reads it: what went in, what came out, and when, in UTC like every time on this
 * page. An amount is shown only where its decimals are known (USDG, wrapped SOL, or a lot still held). A malformed record
 * still reads as its side and time; it never blanks the list.
 */
export function paperTradeLine(trade: { side?: unknown; createdAtMs?: unknown; inputAmountRaw?: unknown; outputAmountRaw?: unknown; intent?: { inputMint?: unknown; outputMint?: unknown } | null },
  positions: readonly { mint: string; decimals: number }[]): string {
  const leg = (mint: unknown, raw: unknown) => {
    if (typeof mint !== "string" || !mint) return null;
    const label = mint === SOLANA_USDG_MINT ? "USDG" : mint === WSOL ? "wrapped SOL" : `${mint.slice(0, 4)}…${mint.slice(-4)}`;
    const decimals = mint === SOLANA_USDG_MINT ? 6 : mint === WSOL ? 9 : positions.find((lot) => lot.mint === mint)?.decimals;
    const amount = typeof decimals === "number" && Number.isInteger(decimals) && decimals >= 0 && decimals <= 18 ? displaySolanaAmountOrNull(raw, decimals) : null;
    return amount === null ? label : `${amount} ${label}`;
  };
  const from = leg(trade.intent?.inputMint, trade.inputAmountRaw), to = leg(trade.intent?.outputMint, trade.outputAmountRaw);
  const at = utcMinute(trade.createdAtMs);
  return [trade.side === "sell" ? "Sell" : trade.side === "buy" ? "Buy" : "Trade", from && to ? `${from} → ${to}` : null, at].filter(Boolean).join(" · ");
}
type WrittenOffBook = Partial<SolanaPaperSnapshot> & Pick<SolanaPaperSnapshot, "cashRaw" | "positions">;
/**
 * The paper book in a write-off's 200 answer ({ paper, writtenOff }), if it
 * can be shown as is: its cash and every lot in base units, and no lot of
 * `mint`, which the write-off removed whole. Null for anything else.
 */
function writtenOffBook(answered: unknown, mint: string): WrittenOffBook | null {
  if (answered === null || typeof answered !== "object") return null;
  const book = answered as { cashRaw?: unknown; positions?: unknown; version?: unknown };
  if (typeof book.cashRaw !== "string" || !RAW.test(book.cashRaw) || !Array.isArray(book.positions)) return null;
  const lots = book.positions as unknown[];
  for (const lot of lots) {
    const fields: { mint?: unknown; amountRaw?: unknown; decimals?: unknown } = lot !== null && typeof lot === "object" ? lot : {};
    if (typeof fields.mint !== "string" || fields.mint === mint || typeof fields.amountRaw !== "string" || !RAW.test(fields.amountRaw) || !Number.isInteger(fields.decimals)) return null;
  }
  if (book.version !== undefined && !Number.isSafeInteger(book.version)) return null;
  return answered as WrittenOffBook;
}
function base64(bytes: Uint8Array): string { return btoa(String.fromCharCode(...bytes)); }
function fromBase64(value: string): Uint8Array { return Uint8Array.from(atob(value), (byte) => byte.charCodeAt(0)); }
/** The saved expiry is absolute; the form shows the whole hours left, so an untouched form matches it. */
function hoursLeft(expiresAtMs: number): string {
  const remaining = expiresAtMs - Date.now();
  return remaining > 0 ? String(Math.min(168, Math.max(1, Math.ceil(remaining / 3_600_000)))) : "24";
}

/**
 * THE SOLANA ROUTES' FETCH: requestJson, KEEPING THE BODY'S FIELDS.
 *
 * The same deadline, cancellation, sentences and status 0 for no answer as
 * requestJson (request-json.ts), except that a refusal is a
 * SolanaRequestError carrying the answer's validated notSaved and
 * freshMinOutAmount, which requestJson drops. (A cross-track request asks for
 * RequestError to keep the body, so this can go back to requestJson.)
 */
export async function solanaRequestJson<T>(url: string, init: RequestInit = {}): Promise<T> {
  const deadline = AbortSignal.timeout(20_000), caller = init.signal, controller = new AbortController();
  const cancel = () => controller.abort(caller?.reason), expire = () => controller.abort(deadline.reason);
  if (caller?.aborted) cancel(); else caller?.addEventListener("abort", cancel, { once: true });
  deadline.addEventListener("abort", expire, { once: true });
  try {
    let response: Response;
    try { response = await fetch(url, { ...init, cache: "no-store", signal: controller.signal }); }
    catch { throw new SolanaRequestError(UNREACHABLE, 0); }
    const isJson = /\bjson\b/i.test(response.headers.get("content-type") ?? "");
    // A body that promised JSON and broke off half way is the same as no body.
    const data: unknown = isJson ? await response.json().catch(() => undefined) : undefined;
    if (!response.ok) {
      // The server's sentence for a 4xx or an explicitly owner-facing 5xx, as requestJson reads it.
      const d: { error?: unknown; errors?: unknown; why?: unknown; ownerFacing?: unknown } = data !== null && typeof data === "object" ? data : {};
      const owned = response.status >= 500 && d.ownerFacing !== true ? null
        : typeof d.error === "string" && d.error ? d.error : Array.isArray(d.errors) && d.errors.length ? d.errors.join(" ") : typeof d.why === "string" && d.why ? d.why : null;
      if (response.status >= 500 && owned === null && data !== undefined) console.warn(`[merrymen] ${url} answered ${response.status}:`, data);
      throw new SolanaRequestError(owned ?? `merrymen answered with an error (${response.status}). Try again in a moment.`, response.status, data);
    }
    if (data === undefined) throw new SolanaRequestError("merrymen sent back something that isn't data. Try again in a moment.", response.status);
    return data as T;
  } finally {
    caller?.removeEventListener("abort", cancel);
    deadline.removeEventListener("abort", expire);
  }
}

export type SolanaDesk = ReturnType<typeof useSolanaDesk>;

/**
 * Mounted only where the protected wallet sign-in is configured (privyEnabled), under its provider.
 *
 * `onSignedIn`: a sign-in finished on this screen, so this browser's session may now be another account's. The shell
 * passes its invalidateOwnerView, as every other sign-in does: the old owner's account, book and chat go at once, and
 * this screen, keyed to the shell's session epoch, mounts again and reads the new account itself.
 */
export function useSolanaDesk({ onSignedIn }: { onSignedIn?: () => void }) {
  const signer = useSolanaOwner();
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  // What the owner should read that is not a failure (role=status): a pacing answer (429: wait and try
  // again), a price move with no usable fresh minimum, a lot the market quotes nothing for, a write-off done.
  const [notice, setNotice] = useState("");
  // The account's wallet was verified with another sign-in (otherSignIn): no wallet to create or verify here.
  const [otherLogin, setOtherLogin] = useState(false);
  // The sign-in itself was refused, by code (signInRefusalOf): SignInRepair shows in place of the account.
  const [signInRefusal, setSignInRefusal] = useState<SolanaSignInRefusal | null>(null);
  // The login of the account the Merrymen session is for, as the last mismatch named it. Kept through the wallet
  // sign-out SignInRepair offers, so the sign-in that follows can say which login to choose.
  const [accountLogin, setAccountLogin] = useState<SolanaAccountLogin | null>(null);
  // switching: the owner chose to keep the wallet sign-in's login, and its sign-in is finishing on the card.
  const [switching, setSwitching] = useState(false), [signingOut, setSigningOut] = useState(false);
  const refused = useCallback((refusal: SolanaSignInRefusal) => {
    setSignInRefusal(refusal);
    if (refusal.account) setAccountLogin(refusal.account);
  }, []);
  const [dust, setDust] = useState<DustLot | null>(null);
  // The USDG deposit address the page derived itself, for a program its pin trusts; the funding card shows only that.
  const [depositAccount, setDepositAccount] = useState<string | null>(null);
  const [mode, setMode] = useState<"paper" | "live">("paper"), [consent, setConsent] = useState(false);
  // Paper's defaults; choosing live with nothing saved or typed starts from the live caps instead (chooseMode).
  const [perTrade, setPerTrade] = useState<string>(PAPER_DEFAULTS.perTrade), [daily, setDaily] = useState<string>(PAPER_DEFAULTS.daily);
  const [perTradeSol, setPerTradeSol] = useState<string>(PAPER_DEFAULTS.perTradeSol), [dailySol, setDailySol] = useState<string>(PAPER_DEFAULTS.dailySol);
  const [ops, setOps] = useState("20"), [drawdown, setDrawdown] = useState("20"), [duration, setDuration] = useState<string>(PAPER_DEFAULTS.hours);
  const [initialCash, setInitialCash] = useState("1000"), [side, setSide] = useState<"buy" | "sell">("buy"), [amount, setAmount] = useState("1");
  const [preview, setPreview] = useState<Preview | null>(null), [receipt, setReceipt] = useState<Receipt | null>(null);
  const [, setQuoteClock] = useState(0);
  // `signature` is what the server records these bytes by; `sent`: an earlier submission reached the server, or may have.
  const [registration, setRegistration] = useState<{ signature: string | null; sent: boolean; secret: string; signedTransactionBase64: string; limits: SolanaPaperLimits } | null>(null);
  const [savedDuration, setSavedDuration] = useState<string | null>(null);
  // PLUG AND PLAY (startSetup): the step under way, shown on its button, and a press waiting for a wallet Privy just created.
  const [setupStep, setSetupStep] = useState<SetupStep | null>(null), [setupAsked, setSetupAsked] = useState(false);
  // A paper-only account's saved limits fold to one line (limitsFolded); "Change limits" opens the form until it is saved.
  const [editingLimits, setEditingLimits] = useState(false);
  const [review, setReview] = useState<Review | null>(null), [reviewLapsed, setReviewLapsed] = useState(false);
  const [, setReviewClock] = useState(0);
  // The reviewed permission's session seed: kept out of React state and zeroed when the review ends.
  const reviewSeed = useRef<Uint8Array | null>(null);
  // True while the owner's wallet is open on the reviewed bytes (signRegistration).
  const signingReview = useRef(false);
  const discardReview = useCallback(() => { reviewSeed.current?.fill(0); reviewSeed.current = null; setReview(null); }, []);
  const request = useRef<{ key: string; id: string } | null>(null);
  const accountEpoch = useRef(0), inFlight = useRef(false);
  const statusRevision = useRef<number | null>(null);
  const identity = useRef(signer.did);
  identity.current = signer.did;
  const tokenSource = useRef(signer.getAccessToken);
  tokenSource.current = signer.getAccessToken;
  const api = useCallback(async <T,>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> => {
    const requestedIdentity = identity.current;
    const requestedEpoch = accountEpoch.current;
    if (!requestedIdentity) throw new Error("Sign in before opening your Solana account.");
    const token = await tokenSource.current();
    if (requestedIdentity !== identity.current || requestedEpoch !== accountEpoch.current) throw new Error("Your signing account changed. Refresh before continuing.");
    if (!token) throw new SolanaRequestError("Your sign-in expired. Sign in again.", 401, { signIn: { problem: "expired" } });
    const result = await solanaRequestJson<T>(`/api/solana/${path}`, { signal,
      headers: { Authorization: `Bearer ${token}`, "X-Merrymen-Privy-Did": requestedIdentity, ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
      ...(body === undefined ? {} : { method: "POST", body: JSON.stringify(body) }),
    });
    if (requestedIdentity !== identity.current || requestedEpoch !== accountEpoch.current) throw new Error("Your signing account changed. Refresh before continuing.");
    return result;
  }, []);
  /** Reads and shows the account; returns what it read, or null if the account changed meanwhile. */
  const load = useCallback(async (signal?: AbortSignal): Promise<Status | null> => {
    const epoch = accountEpoch.current;
    const next = await api<Status>("status", undefined, signal);
    if (epoch !== accountEpoch.current || signal?.aborted) return null;
    if (statusRevision.current !== null && statusRevision.current !== next.binding?.revision) { setPreview(null); discardReview(); }
    statusRevision.current = next.binding?.revision ?? null;
    setStatus(next); setOtherLogin(false); setSignInRefusal(null);
    if (next.binding) {
      setMode(next.binding.requestedMode);
      if (next.binding.limits) {
        setPerTrade(display(next.binding.limits.perTradeUsdg)); setDaily(display(next.binding.limits.dailyUsdg));
        setOps(String(next.binding.limits.maxOpsPerDay)); setDrawdown(String(next.binding.limits.maxDrawdownBps / 100));
        if (next.binding.limits.perTradeWsol && next.binding.limits.dailyWsol) {
          setPerTradeSol(display(next.binding.limits.perTradeWsol, 9)); setDailySol(display(next.binding.limits.dailyWsol, 9));
        }
        const hours = hoursLeft(next.binding.limits.expiresAtMs);
        setDuration(hours); setSavedDuration(hours);
      } else setSavedDuration(null);
    }
    return next;
  }, [api, discardReview]);
  const refresh = useCallback(async (signal?: AbortSignal) => { await load(signal); }, [load]);
  /** The server's saved owner transaction, read afresh: which signed bytes it holds, and their outcome. */
  const readRecord = useCallback(async (): Promise<OwnerRecord> => {
    const next = await load();
    if (!next) throw new Error("Your signing account changed. Refresh before continuing.");
    return next.runtime?.live.ownerTransaction ?? null;
  }, [load]);
  useEffect(() => {
    accountEpoch.current++;
    setStatus(null); setError(""); setNotice(""); setOtherLogin(false); setDust(null); setConsent(false); setPreview(null); setReceipt(null); setRegistration(null); request.current = null; statusRevision.current = null;
    discardReview(); setReviewLapsed(false); setSetupStep(null); setSetupAsked(false); setEditingLimits(false);
    setSignInRefusal(null); setSwitching(false);
    if (!signer.authenticated) return;
    const abort = new AbortController();
    // The first read can be paced too (the status route allows a burst, then one read every few seconds): a wait, not a failure.
    void refresh(abort.signal).catch((e: unknown) => {
      if (abort.signal.aborted) return;
      const refusal = signInRefusalOf(e);
      if (refusal) { refused(refusal); return; }
      if (otherSignIn(e)) { setOtherLogin(true); return; }
      const paced = pacedAnswer(e);
      if (paced !== null) setNotice(paced); else setError(e instanceof Error ? e.message : "Could not load your Solana account.");
    });
    return () => { accountEpoch.current++; abort.abort(); };
  }, [signer.did, signer.authenticated, refresh, discardReview, refused]);
  const act = async (fn: () => Promise<void>) => {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true); setError(""); setNotice("");
    const epoch = accountEpoch.current;
    try { await fn(); } catch (e) {
      if (epoch !== accountEpoch.current) return;
      // The sign-in itself was refused: SignInRepair replaces the account until it is put right.
      const refusal = signInRefusalOf(e);
      if (refusal) { refused(refusal); return; }
      // Said once, in the wallet card, which then offers no wallet to create or verify.
      if (otherSignIn(e)) { setOtherLogin(true); return; }
      // Paced before anything ran: the server's own words say to wait. The page
      // keeps what it holds (a preview, signed bytes) for the next try.
      const paced = pacedAnswer(e);
      if (paced !== null) setNotice(paced);
      else setError(e instanceof Error ? e.message : "The Solana request did not finish. Refresh before retrying.");
    }
    finally { inFlight.current = false; setBusy(false); }
  };
  const binding = status?.binding;
  const sameWallet = !!binding && signer.address === binding.owner;
  // THE LIVE ROLLOUT, as status reports it. The server decides every case itself (the runtime refuses a live save, a
  // permission or a buy it does not admit); the page only says why and offers no live switch it would refuse.
  const liveAccess = status?.runtime?.liveAccess;
  // An account that went live (a registered permission or a live book) keeps live mode for its exits, as the server lets it.
  const wentLive = !!status?.runtime?.live.session || !!status?.runtime?.live.book;
  // Its permission expired or replaced on Solana, such an account cannot sell either: the server then says so (the _NO_PERMISSION
  // variants, never "exits still work"), and the page says the same.
  const saidByServer = (text: string) => !!status?.runtime?.live.blockers.includes(text);
  const paused = saidByServer(SOLANA_LIVE_PAUSED_NO_PERMISSION) ? SOLANA_LIVE_PAUSED_NO_PERMISSION : SOLANA_LIVE_PAUSED;
  const misconfigured = saidByServer(SOLANA_LIVE_ROLLOUT_MISCONFIGURED_NO_PERMISSION) ? SOLANA_LIVE_ROLLOUT_MISCONFIGURED_NO_PERMISSION : SOLANA_LIVE_ROLLOUT_MISCONFIGURED;
  const liveClosed = !liveAccess ? null : liveAccess.misconfigured ? misconfigured : !liveAccess.onList ? (wentLive ? paused : SOLANA_LIVE_NOT_OPEN) : null;
  // The mode switch only for an account with a choice: one that may go live, went live (it keeps live for its exits) or saved
  // live. Any other account can only paper trade, so the page offers no switch and says nothing about live.
  const offersLive = !liveClosed || wentLive || binding?.requestedMode === "live";
  // The caps a new live permission must fit: only while this account may register one.
  const liveCaps = !liveClosed && liveAccess?.caps ? liveAccess.caps : null;
  // Its registered permission allows more than the caps (the server says so, as a buys-only blocker): its live limits may keep
  // what the owner signed, so a re-save never narrows its exits. Only the server knows that permission's limits, so the page
  // leaves such a save to it (checkLiveSettings), and still asks for limits within the caps before a new permission.
  const signedAboveCaps = !!liveCaps && saidByServer(solanaLiveSessionAboveCaps(liveCaps));
  /**
   * Switching mode, limits the form shows only as the other mode started them (none saved, none typed) become the new mode's
   * starting limits. Paper starts at its own defaults (paper is never capped); live at the caps in force (status's liveAccess), or
   * the default caps from a server that reports none, so a first live save fits them. Saved or typed limits are never replaced;
   * the SOL sold limits, saved only with live mode, start at the caps beside saved paper limits too.
   */
  const chooseMode = (next: "paper" | "live") => {
    if (next !== mode) {
      const caps = liveAccess?.caps ?? SOLANA_LIVE_CAP_DEFAULTS;
      const live = { perTrade: display(caps.perTradeUsdg), daily: display(caps.dailyUsdg), perTradeSol: display(caps.perTradeWsol, 9), dailySol: display(caps.dailyWsol, 9), hours: LIVE_DEFAULT_HOURS };
      const [from, to] = next === "live" ? [PAPER_DEFAULTS, live] : [live, PAPER_DEFAULTS];
      if (!binding?.limits && perTrade === from.perTrade && daily === from.daily) { setPerTrade(to.perTrade); setDaily(to.daily); }
      // The duration likewise: a week for paper, a day for live, while none is saved and the owner typed none.
      if (!binding?.limits && duration === from.hours) setDuration(to.hours);
      if (!binding?.limits?.perTradeWsol && perTradeSol === from.perTradeSol && dailySol === from.dailySol) { setPerTradeSol(to.perTradeSol); setDailySol(to.dailySol); }
    }
    setMode(next); setConsent(false); invalidate();
  };
  const policy = (): SolanaPaperLimits => {
    const maxOpsPerDay = Number(ops), maxDrawdownBps = Number(units(drawdown, 2)), hours = Number(duration);
    if (!Number.isInteger(maxOpsPerDay) || maxOpsPerDay < 1 || maxOpsPerDay > 96
      || !Number.isInteger(maxDrawdownBps) || maxDrawdownBps < 1 || maxDrawdownBps > 10_000
      || !Number.isFinite(hours) || hours <= 0 || hours > 168) throw new Error("Choose 1–96 trades per day, a drawdown of 0.01–100%, and a duration up to 168 hours.");
    // Live sessions bound every sale by the SOL it puts in, not only the USDG it returns.
    const sell = mode === "live" ? { perTradeWsol: units(perTradeSol, 9), dailyWsol: units(dailySol, 9) } : {};
    if (sell.perTradeWsol && BigInt(sell.perTradeWsol) > BigInt(sell.dailyWsol)) throw new Error("The SOL sold per trade cannot exceed the SOL sold per 24 hours.");
    if (mode === "live" && BigInt(units(perTrade, 6)) < SOLANA_LIVE_MIN_TRADE_USDG_RAW) throw new Error(SOLANA_LIVE_PER_TRADE_BELOW_MINIMUM);
    const limits = { perTradeUsdg: units(perTrade, 6), dailyUsdg: units(daily, 6), maxOpsPerDay, maxDrawdownBps, expiresAtMs: Date.now() + Math.floor(hours * 3_600_000), ...sell };
    // Above a live cap: refused here, in the server's own words, before anything is sent (unless the permission registered allows more).
    const capped = mode === "live" && liveCaps && !signedAboveCaps ? solanaLiveCapRefusal(limits, liveCaps, "save") : null;
    if (capped) throw new Error(capped);
    return limits;
  };
  /** The form shows exactly the saved mode and limits: nothing typed is waiting to be saved. */
  const formMatchesSaved = (): boolean => {
    const saved = binding?.limits;
    if (!binding || !saved || mode !== binding.requestedMode || duration !== savedDuration) return false;
    try {
      return units(perTrade, 6) === saved.perTradeUsdg && units(daily, 6) === saved.dailyUsdg && Number(ops) === saved.maxOpsPerDay
        && units(drawdown, 2) === String(saved.maxDrawdownBps)
        && (mode !== "live" || (units(perTradeSol, 9) === saved.perTradeWsol && units(dailySol, 9) === saved.dailyWsol));
    } catch { return false; }
  };
  /** Why a new permission cannot be registered with what the page shows, or null. */
  const registerBlock = (): string | null => {
    const saved = binding?.limits;
    if (liveClosed) return liveClosed;
    if (!saved) return "Save live mode and its limits before registering a trading permission.";
    if (liveCaps && solanaLiveCapsExceeded(saved, liveCaps).length) return solanaLiveSavedAboveCaps(liveCaps);
    if (saved.expiresAtMs <= Date.now()) return `Your saved limits expired at ${permissionExpiry(saved.expiresAtMs)}. Save new limits before registering.`;
    if (!saved.perTradeWsol || !saved.dailyWsol) return "Save how much SOL a live trade and a live day may sell before registering.";
    if (!formMatchesSaved()) return "The form has unsaved changes. A permission is always signed with your saved limits: save your changes, or refresh to discard them, before registering.";
    return null;
  };
  const invalidate = () => { setPreview(null); setReceipt(null); request.current = null; };
  /** Brings a card into view. Nothing else: no state, no request. */
  const jump = (id: string) => { document.getElementById(id)?.scrollIntoView?.({ behavior: "smooth", block: "start" }); };
  const chooseSide = (next: "buy" | "sell") => { if (next !== side) { setSide(next); invalidate(); } };
  /** Fills the trade form with a sale of the whole wrapped SOL holding and shows it. Nothing is previewed or sent. */
  const sellAll = (amountRaw: string) => {
    const all = displaySolanaAmountOrNull(amountRaw, 9);
    if (all === null) return;
    setSide("sell"); setAmount(all); invalidate(); jump("solana-trade");
  };
  // Re-render when the previewed quote expires, so its minimum stops being offered.
  useEffect(() => {
    if (!preview) return;
    const wait = preview.deadline - Date.now();
    if (wait <= 0) return;
    const timer = setTimeout(() => setQuoteClock((tick) => tick + 1), wait + 1);
    return () => clearTimeout(timer);
  }, [preview]);
  const quoteFresh = !!preview && Date.now() < preview.deadline;
  // A reviewed permission not signed in time is discarded: its bytes would reach the server too late.
  // Not while the wallet is open on it: the owner may be signing, and the
  // server's own 60-second window decides those bytes (signRegistration).
  useEffect(() => {
    if (!review) return;
    const timer = setTimeout(() => { if (signingReview.current) return; discardReview(); setReviewLapsed(true); }, Math.max(0, review.deadline - Date.now()));
    return () => clearTimeout(timer);
  }, [review, discardReview]);
  // The review says how long is left to sign: re-render it every second while it is open, so it counts down.
  useEffect(() => {
    if (!review) return;
    const timer = setInterval(() => setReviewClock((tick) => tick + 1), 1000);
    return () => clearInterval(timer);
  }, [review]);
  // A deposit address is shown only when the page derives the same one itself: the bound owner's
  // vault of a program its own pin trusts (pageTrustsVaultProgram), never the server's word alone.
  const depositProgram = status?.runtime?.live.programId ?? null, depositOwner = binding?.owner ?? null;
  useEffect(() => {
    let current = true;
    setDepositAccount(null);
    if (!depositProgram || !depositOwner || !pageTrustsVaultProgram(depositProgram)) return;
    void (async () => {
      const vault = await deriveSolanaVaultAddress(depositProgram, depositOwner);
      const account = await deriveSolanaAta(vault, SOLANA_USDG_MINT, TOKEN_2022_PROGRAM);
      if (current) setDepositAccount(account);
    })().catch(() => undefined);
    return () => { current = false; };
  }, [depositProgram, depositOwner]);
  const previewTrade = async () => {
    const intent = tradeIntent(), key = request.current!.key;
    // Timed on this clock from before the request, so a skewed device clock
    // cannot stretch the quote's lifetime and latency only shortens it.
    const started = Date.now();
    let result: { preview: SolanaQuote | { quote: SolanaQuote } };
    try { result = await api<{ preview: SolanaQuote | { quote: SolanaQuote } }>("intent", { action: "preview", mode, intent }); }
    catch (e) { if (offerWholeLot(e, intent)) return; throw e; }
    const quote = "quote" in result.preview ? result.preview.quote : result.preview;
    if (quote.inputMint !== intent.inputMint || quote.outputMint !== intent.outputMint || quote.inAmount !== intent.amountRaw || !RAW.test(quote.minOutAmount)) throw new Error("The preview does not match this trade. Preview again.");
    const lifetime = Math.min(SOLANA_QUOTE_MAX_AGE_MS, Math.max(0, quote.expiresAtMs - quote.quotedAtMs));
    setPreview({ quote, key, deadline: started + lifetime, lifetime }); setReceipt(null);
  };
  const placeTrade = async () => {
    const intent = tradeIntent();
    // Only the quote the owner just saw, for exactly this trade: an expired or
    // different preview needs a new one before anything is sent.
    if (!preview || Date.now() >= preview.deadline || preview.key !== request.current?.key) {
      setPreview(null); throw new Error("This quote expired. Preview the trade again to see a current minimum before placing it.");
    }
    // Timed from before the request, as a preview is: latency only shortens a fresh minimum's window.
    const started = Date.now();
    let result: { receipt: Receipt };
    // The previewed minimum travels with the trade: the server refuses it, sending
    // nothing, when the fresh quote it would be placed at guarantees less.
    try { result = await api<{ receipt: Receipt }>("intent", { action: "trade", mode, intent: { ...intent, minOutAmount: preview.quote.minOutAmount } }); }
    catch (e) {
      if (offerWholeLot(e, intent)) { setPreview(null); return; }
      if (!(e instanceof RequestError) || e.status !== 409 || e.message !== SOLANA_PRICE_MOVED) throw e;
      // Refused before anything was signed, sent or recorded, and this minimum can
      // no longer be met: the stale preview goes, so it is never sent again. What
      // the fresh quote guaranteed (only a canonical amount below the refused
      // minimum) is offered for exactly this trade, for the preview's lifetime,
      // and placed only on the owner's click; if the price moves again, the
      // server refuses again. The floor stays exact: nothing is applied by itself.
      const fresh = e instanceof SolanaRequestError ? e.freshMinOutAmount : null;
      const offered = fresh !== null && BigInt(fresh) < BigInt(preview.quote.minOutAmount);
      setPreview(offered ? { quote: { ...preview.quote, minOutAmount: fresh }, key: preview.key, lifetime: preview.lifetime, deadline: started + preview.lifetime, movedFrom: preview.quote.minOutAmount } : null);
      if (!offered) setNotice(e.message);
      return;
    }
    setReceipt(result.receipt); await refresh();
  };
  const tokenLabel = (mint: string) => mint === SOLANA_USDG_MINT ? "USDG" : "wrapped SOL";
  const paperLots = status?.binding?.requestedMode === "paper" ? status.runtime?.paper?.positions ?? [] : [];
  /** The market's zero-output answer to selling exactly a whole paper lot: that lot is dust. */
  const zeroOutputFor = (e: unknown, sale: { mode: string; inputMint: string; outputMint: string; amountRaw: string }) => e instanceof RequestError && e.status === 400 && e.message === SOLANA_TOO_SMALL
    && sale.mode === "paper" && sale.outputMint === SOLANA_USDG_MINT ? paperLots.find((lot) => lot.mint === sale.inputMint && lot.amountRaw === sale.amountRaw) ?? null : null;
  /** A whole-lot sale the market answered with zero output: offer the lot for write-off instead of a "try a larger amount" it cannot follow. */
  const offerWholeLot = (e: unknown, sale: { mode: string; inputMint: string; outputMint: string; amountRaw: string }): boolean => {
    const lot = zeroOutputFor(e, sale);
    if (!lot) return false;
    setDust({ mint: lot.mint, amountRaw: lot.amountRaw, confirming: false });
    setNotice("No route buys back this whole lot, so it cannot be sold. Nothing was sent or recorded. You can write it off in your portfolio.");
    return true;
  };
  /** For a lot the trade form cannot sell: a preview of selling all of it, which records nothing. Only its zero-output answer offers the write-off. */
  const checkDust = async (lot: { mint: string; amountRaw: string }) => {
    const sale = { kind: "spl-swap", chain: CHAINS.solana, mode: "paper", requestId: crypto.randomUUID(), inputMint: lot.mint, outputMint: SOLANA_USDG_MINT,
      amountRaw: lot.amountRaw, slippageBps: SOLANA_WRITE_OFF_SLIPPAGE_BPS };
    try { await api("intent", { action: "preview", mode: "paper", intent: sale }); }
    catch (e) { if (offerWholeLot(e, sale)) return; throw e; }
    setDust(null); setNotice("A route still buys this whole lot back, so it is not dust and cannot be written off.");
  };
  /**
   * Books the confirmed dust lot at zero: the server checks the market's zero-output answer again first.
   *
   * Its 200 is final: the lot is gone and cannot come back. So the page says so,
   * and shows the book the answer carries, before it reads the status again. A
   * read that is paced (the status route answers 429 after a burst) or does not
   * arrive is reported after the success, never instead of it: the owner is
   * never told the write-off failed, nor shown the lot as still held.
   */
  const writeOffDust = async () => {
    const lot = dust;
    if (!lot?.confirming) throw new Error("Check the lot again before writing it off.");
    let answer: { paper?: unknown };
    try { answer = await api<{ paper?: unknown }>("paper/write-off", { mint: lot.mint }); }
    catch (e) {
      // A refusal ends the offer (the lot may not be dust, or changed); a paced request keeps it to try again.
      if (!(e instanceof RequestError && e.status === 429)) setDust(null);
      throw e;
    }
    const epoch = accountEpoch.current;
    setDust(null); showWrittenOff(answer.paper, lot.mint);
    const done = "The lot was written off at zero and removed from your portfolio.";
    setNotice(done);
    try { await refresh(); }
    catch (e) {
      if (epoch !== accountEpoch.current) return;
      setNotice(`${done} Your account could not be read again just now: ${e instanceof Error ? e.message : "the status did not load."}`);
    }
  };
  /**
   * Shows the paper book a write-off answered with: well formed, without the
   * lot, and no older than the book shown. Otherwise the shown book drops just
   * that lot, which is what the server's 200 says it removed (a write-off never
   * splits a lot); the next status read shows the server's book either way.
   */
  const showWrittenOff = (answered: unknown, mint: string) => {
    const book = writtenOffBook(answered, mint);
    setStatus((shown) => {
      const current = shown?.runtime?.paper;
      if (!shown?.runtime || !current) return shown;
      const fresh = !!book && !(typeof book.version === "number" && typeof current.version === "number" && book.version < current.version);
      const paper = fresh ? { ...current, ...book, trades: Array.isArray(book.trades) ? book.trades : current.trades }
        : { ...current, positions: current.positions.filter((position) => position.mint !== mint) };
      return { ...shown, runtime: { ...shown.runtime, paper: paper as SolanaPaperSnapshot } };
    });
  };
  /** What the recorded trade itself guaranteed, not the earlier preview. */
  const receiptAmounts = (trade: Receipt): string | null => {
    const out = trade.intent?.outputMint ?? (side === "buy" ? WSOL : SOLANA_USDG_MINT), decimals = out === SOLANA_USDG_MINT ? 6 : 9, label = tokenLabel(out);
    if (trade.mode === "paper" && trade.outputAmountRaw && RAW.test(trade.outputAmountRaw) && trade.quote?.minOutAmount && RAW.test(trade.quote.minOutAmount))
      return `Received ${display(trade.outputAmountRaw, decimals)} ${label}, against a quoted minimum of ${display(trade.quote.minOutAmount, decimals)} ${label}.`;
    if (trade.mode !== "paper" && trade.minOutAmount && RAW.test(trade.minOutAmount) && trade.quotedOutAmount && RAW.test(trade.quotedOutAmount))
      return `Quoted output: ${display(trade.quotedOutAmount, decimals)} ${label}. Minimum enforced on chain: ${display(trade.minOutAmount, decimals)} ${label}.`;
    return null;
  };
  const tradeIntent = () => {
    const amountRaw = units(amount, side === "buy" ? 6 : 9);
    const key = JSON.stringify([mode, side, amountRaw]);
    if (request.current?.key !== key) request.current = { key, id: crypto.randomUUID() };
    return { kind: "spl-swap", chain: CHAINS.solana, mode, requestId: request.current.id,
      inputMint: side === "buy" ? SOLANA_USDG_MINT : WSOL, outputMint: side === "buy" ? WSOL : SOLANA_USDG_MINT,
      amountRaw, slippageBps: 50 };
  };
  /** Verifies the connected wallet as this account's owner (its one signature) and answers with the saved binding. */
  const bind = async (): Promise<SolanaBinding> => {
    if (!signer.address) throw new Error("Wait for your Solana wallet to connect.");
    const owner = signer.address;
    const challenge = await api<{ nonce: string; message: string }>(`bind?owner=${encodeURIComponent(owner)}`);
    const signature = await signer.signBinding(challenge.message);
    return savedBinding(await api<{ binding?: SolanaBinding | null }>("bind", { owner, nonce: challenge.nonce, signature }));
  };
  /** The binding a route answered with; one that sends none is read back from the status instead. */
  const savedBinding = async (answer: { binding?: SolanaBinding | null }): Promise<SolanaBinding> => {
    if (answer?.binding) return answer.binding;
    const next = await load();
    if (!next?.binding) throw new Error("Your Solana account did not save. Refresh before trying again.");
    return next.binding;
  };
  /**
   * PLUG AND PLAY. Everything a paper account needs, each step only if it is still missing, in order: verify the wallet (its
   * one signature), save paper limits (the form's, which start at the defaults), open the portfolio with the starting
   * balance. The routes answer with what they saved, so the steps chain on those answers and the status is read once, at the
   * end. A live account is set up on its own cards, deliberately: for one, this only verifies the wallet. A press after a
   * failure carries on from the step that failed, and whatever was saved before it is shown either way.
   */
  const finishSetup = async () => {
    let bound = binding ?? null, saved = false;
    try {
      if (!bound) { setSetupStep("verify"); bound = await bind(); saved = true; }
      if (bound.requestedMode === "paper" && !bound.limits) {
        setSetupStep("limits");
        bound = await savedBinding(await api<{ binding?: SolanaBinding | null }>("settings", { mode: "paper", limits: policy(), revision: bound.revision, liveConsent: false }));
        saved = true;
      }
      if (bound.requestedMode === "paper" && bound.limits && !status?.runtime?.paper) {
        setSetupStep("portfolio"); await api("paper", { initialCashRaw: units(initialCash, 6) }); saved = true;
      }
    } catch (e) {
      if (saved) await refresh().catch(() => undefined);
      throw e;
    } finally { setSetupStep(null); }
    await refresh();
  };
  /** The one press a new account needs (finishSetup). A wallet Privy creates first shows up on a later render. */
  const startSetup = () => {
    if (signer.address) { void act(finishSetup); return; }
    setSetupStep("wallet");
    void act(async () => {
      try { await signer.create(); setSetupAsked(true); } catch (e) { setSetupStep(null); throw e; }
    });
  };
  const continueSetup = useRef<() => void>(() => undefined);
  continueSetup.current = () => { void act(finishSetup); };
  // The created wallet arrives with its address on a later render, and setup carries on from there. One that never does
  // gives the press back with a reason, rather than leaving the button spinning.
  useEffect(() => {
    if (!setupAsked || busy) return;
    if (signer.address) { setSetupAsked(false); continueSetup.current(); return; }
    const timer = setTimeout(() => {
      setSetupAsked(false); setSetupStep(null); setError("Your new wallet has not appeared yet. Refresh the page, then press Set up my account again.");
    }, 20_000);
    return () => clearTimeout(timer);
  }, [setupAsked, busy, signer.address]);
  /** Paper limits that ran out, renewed as they were for another week (the longest a permission may run): one press. */
  const renewLimits = async () => {
    if (!binding?.limits) throw new Error("Save your limits first.");
    await api("settings", { mode: "paper", limits: { ...binding.limits, expiresAtMs: Date.now() + Number(PAPER_DEFAULTS.hours) * 3_600_000 }, revision: binding.revision, liveConsent: false });
    invalidate(); setEditingLimits(false); await refresh();
  };
  /**
   * Step 1 of registering: the server prepares the permission for a fresh
   * session key, and the page decodes the bytes. Nothing is signed: the owner
   * reviews the limits and the priority fee they encode first (PermissionReview).
   */
  const prepareRegistration = async () => {
    if (!sameWallet || !binding) throw new Error("Connect the Solana wallet bound to this account.");
    // Exactly the saved limits shown in the live card; the server encodes the saved ones.
    const shown = binding.limits, programId = status?.runtime?.live.programId, blocked = registerBlock();
    if (blocked || !shown || !programId) throw new Error(blocked ?? "Wait for the vault program to be verified before registering.");
    // The program comes from the server; the page registers only for one its own pin trusts.
    if (!pageTrustsVaultProgram(programId)) throw new Error(SOLANA_UNRELEASED_PROGRAM);
    discardReview(); setReviewLapsed(false);
    const vault = await deriveSolanaVaultAddress(programId, binding.owner);
    const seed = crypto.getRandomValues(new Uint8Array(32));
    try {
      const sessionPublicKey = base58Encode(ed25519.getPublicKey(seed));
      // Timed on this clock from before the request, so latency only shortens the window.
      const started = Date.now();
      const { setup } = await api<{ setup: PreparedPermission }>("setup", { stage: "prepare", sessionPublicKey });
      // The wallet only opens for bytes that encode what this page showed.
      const terms = checkPreparedPermission(setup, { owner: binding.owner, programId, vault, session: sessionPublicKey }, shown);
      reviewSeed.current = seed;
      setReview({ transactionBase64: setup.transactionBase64, limits: shown, terms, requiredLamports: setup.requiredLamports ?? null, ownerLamports: setup.ownerLamports ?? null,
        deadline: started + REVIEW_SIGN_WINDOW_MS });
    } finally { if (reviewSeed.current !== seed) seed.fill(0); }
  };
  /** Step 2: the owner signs exactly the reviewed bytes, then they are submitted and activated. */
  const signRegistration = async () => {
    const shown = review, seed = reviewSeed.current;
    if (!shown || !seed) throw new Error("Register again to prepare a permission to review.");
    if (Date.now() >= shown.deadline) {
      discardReview(); setReviewLapsed(true);
      throw new Error("This prepared permission was not signed in time, so it was discarded. Nothing was signed. Register again to prepare a new one.");
    }
    // Copied before the wallet opens, so a change of account that ends the
    // review (and zeroes its seed) cannot change the key being registered.
    const secret = base64(seed);
    // While the wallet is open the review timer leaves the review alone: the
    // page never says "nothing was signed" while the owner may be signing.
    // Signed bytes are submitted even if the deadline passed meanwhile: the
    // server's 60-second window decides, and its refusal of a first
    // submission discards them with an accurate message (submitRegistration).
    // A wallet that refuses or closes leaves the review in place to sign
    // again, unless its deadline passed meanwhile: then it lapses now.
    signingReview.current = true;
    let signature: Uint8Array;
    try { signature = await signer.signSetup(fromBase64(shown.transactionBase64)); }
    catch (e) {
      if (Date.now() >= shown.deadline) { discardReview(); setReviewLapsed(true); }
      throw e;
    } finally { signingReview.current = false; }
    const signed = base64(signature);
    const pending = { secret, signedTransactionBase64: signed, signature: signatureOf(signed), sent: false, limits: shown.limits };
    // Keep the bounded session seed and exact signed bytes before submit:
    // a lost response must retry this registration, never create a new one.
    setRegistration(pending); discardReview(); setReviewLapsed(false);
    await submitRegistration(pending);
  };
  /** Retries the signed registration this page holds. */
  const setupLive = async () => {
    if (!sameWallet || !binding) throw new Error("Connect the Solana wallet bound to this account.");
    const pending = registration;
    if (!pending) throw new Error("Register again to prepare a permission to review.");
    if (pending.limits.expiresAtMs <= Date.now()) {
      // The vault refuses to activate an expired permission, so its key can never be used.
      setRegistration(null);
      throw new Error(`This permission expired at ${permissionExpiry(pending.limits.expiresAtMs)} before it was activated, so its session key has been discarded. Register again to sign a new permission.`);
    }
    await submitRegistration(pending);
  };
  const submitRegistration = async (signedRegistration: NonNullable<typeof registration>) => {
    let pending = signedRegistration;
    // Submitting the saved bytes again is idempotent: the server reports the
    // outcome of the transaction it saved. A refusal of the first submission
    // that says this request saved nothing (savedNothing) proves the server
    // never saved them, so they and their seed are dropped. Any other refusal,
    // and every refused retry, is decided by the server's record, never
    // assumed to be "not accepted": the bytes may already be broadcast.
    let submitted: { signature: string; status: string };
    try {
      ({ registration: submitted } = await api<{ registration: { signature: string; status: string } }>("setup", { stage: "submit", signedTransactionBase64: pending.signedTransactionBase64 }));
    } catch (e) {
      if (!refusedByServer(e)) { setRegistration({ ...pending, sent: true }); throw e; }
      if (!pending.sent && savedNothing(e)) {
        setRegistration(null);
        throw new Error(`${e.message} The signed permission was not accepted, so it has been discarded and nothing was activated. Register again to review and sign a new permission.`);
      }
      const outcome = await outcomeAfterRefusal(readRecord, pending.signature);
      if (outcome === "unknown") {
        setRegistration({ ...pending, sent: true });
        throw new Error(`${e.message} ${pending.sent ? "An earlier submission of this signed permission may already be on Solana" : "The server could not say whether it saved this signed permission"}, so it and its session key were kept. Finish permission registration again shortly.`);
      }
      if (outcome === "pending") {
        setRegistration({ ...pending, sent: true });
        throw new Error(`${e.message} The server holds this signed permission and still records it as awaiting final confirmation, so its session key was kept. Finish permission registration again shortly.`);
      }
      if (outcome === "unheld") {
        // Resubmitting can never be checked or sent again; whether an earlier
        // submission landed is the server's status to show, not this page's guess.
        setRegistration(null);
        if (!pending.sent) throw new Error(`${e.message} The server holds no record of this signed permission, so it and its session key have been discarded. Register again to review and sign a new permission.`);
        throw new Error(`${e.message} The server holds no record of this signed permission, so it and its session key were cleared from this page. Refresh to check whether a permission is active, then register again if needed.`);
      }
      submitted = { signature: pending.signature!, status: outcome };
    }
    if (submitted.status === "failed") { setRegistration(null); throw new Error("The permission transaction failed. No session was activated. Register again to sign a new permission."); }
    pending = { ...pending, signature: submitted.signature, sent: true }; setRegistration(pending);
    if (submitted.status !== "finalized") throw new Error("The permission is awaiting final confirmation on Solana. Keep this page open and finish registration in a moment.");
    try { await api("setup", { stage: "activate", signature: pending.signature, sessionSecretKey: pending.secret }); }
    catch (e) {
      if (!refusedByServer(e)) throw e;
      // For good: a revocation landed after this permission was prepared, and epochs only rise, so it is
      // never activated. Keeping its session key would only offer a retry that cannot succeed.
      if (e instanceof RequestError && e.message === SOLANA_REGISTERED_AFTER_REVOKE) {
        setRegistration(null);
        throw new Error(`${e.message} Its session key has been discarded from this page.`);
      }
      // The server answers activation from its record of this permission and
      // the vault as its RPC sees it, which can lag the finalized permission.
      // The key is dropped only when the server no longer holds the permission.
      const outcome = await outcomeAfterRefusal(readRecord, pending.signature);
      if (outcome === "failed") { setRegistration(null); throw new Error("The permission transaction failed. No session was activated. Register again to sign a new permission."); }
      if (outcome === "unheld") {
        setRegistration(null);
        throw new Error(`${e.message} The server no longer holds this permission, so it cannot be activated and its session key has been discarded. Register again to sign a new permission.`);
      }
      throw new Error(`${e.message} This permission is confirmed on Solana but is not active yet, so its session key was kept. Finish permission registration again shortly.`);
    }
    setRegistration(null); await refresh();
  };
  const liveBook = status?.runtime?.live.book;
  // A vault the server has read, funded or registered: what an owner key backup protects.
  const live = status?.runtime?.live, vaultSeen = !!live && (!!live.balances || !!live.book || !!live.session);
  const programTrusted = !!live?.programId && pageTrustsVaultProgram(live.programId);
  // The recovery card: only a live binding whose vault the server has read,
  // never a paper binding, never before the status has loaded.
  // OWNER DECISION (the stricter option, as briefed): a paper binding gets no
  // card even when its account still has a live book or session from trading
  // live before. Its owner controls (revoke and withdraw) stay on this page
  // in paper mode (ownerControls). The alternative shows the card for a paper binding with a
  // live book or session (a vault funded while live keeps its funds after the
  // switch back): replace `binding.requestedMode === "live" && vaultSeen` with
  // `(binding.requestedMode === "live" ? vaultSeen : !!live.book || !!live.session)`
  // and update the test that pins it.
  const recoveryVault = !!binding && !!live?.vault && !!live.programId && binding.requestedMode === "live" && vaultSeen;
  // Off by default; only the bound owner of a vault the server has read.
  // OWNER DECISION: the whole card stays behind the key export flag, step 2's
  // `merrymen solana-recover` commands included, even the read-only plan.
  // Without an exported owner key there is nothing to sign with outside
  // Merrymen, so a default build names no recovery tool (owner controls say
  // so when a pending owner record cannot be settled). The alternative shows
  // step 2's read-only plan to every live owner and keeps only the Privy
  // export button (and the signing command) behind the flag. A hosted build
  // needs the flag as a Docker build argument (solana-glue-build's Dockerfile).
  const recoveryCard = ownerKeyExportEnabled() && sameWallet && recoveryVault && signer.address && live?.programId && live.vault
    ? { owner: signer.address, programId: live.programId, vault: live.vault } : null;
  // THE OWNER CONTROLS (revoke, resume buys, withdraw, withdrawals made outside Merrymen) only where they act on something.
  // OWNER DECISION (Milla, 2026-11-09): a paper account that never went live has no session to revoke and no vault to
  // withdraw from, so it gets no card. The rule follows the server's own for reading live vault state (status's liveReads:
  // live mode, a session, a live book, a setup or a pending trade). Any of those, an owner record, live history or anything
  // read from Solana (balances, the owner wallet, recoverable SOL) shows the card, and so does a status without its live
  // part. An account that went live keeps its controls in paper mode, as before. No owner flow can be under way without
  // one of these, so the card never unmounts with signed bytes in hand.
  const ownerControls = !live || binding?.requestedMode === "live" || !!live.session || !!live.book || !!live.balances || !!live.ownerTransaction
    || live.pending.length > 0 || !!live.history?.length || !!live.ownerWallet || !!live.recoverable;
  // Paper limits that ran out (renewLimits), and saved ones folded to one line while nothing about them needs attention:
  // only for an account that can only paper trade, since one with a mode choice has decisions on that card.
  const limitsExpired = !!binding?.limits && binding.requestedMode === "paper" && binding.limits.expiresAtMs <= Date.now();
  const limitsFolded = !offersLive && !!binding?.limits && !limitsExpired && !editingLimits && formMatchesSaved();
  const cashShown = /^[0-9]+$/.test(initialCash) ? groupedCount(Number(initialCash)) : initialCash;
  // AT A GLANCE, from figures the page already holds: what a paper book used of its 24-hour limits, the trade form's quick
  // amounts, and the book's own result line.
  const book = binding?.requestedMode === "paper" ? status?.runtime?.paper ?? null : null;
  const usage = book && binding?.limits ? paperUsage(book, Date.now()) : null;
  const dailyRaw = binding?.limits && RAW.test(binding.limits.dailyUsdg) ? BigInt(binding.limits.dailyUsdg) : 0n;
  const usedShare = usage && dailyRaw > 0n ? Math.min(100, Number((BigInt(usage.usedRaw) * 100n) / dailyRaw)) : 0;
  const quick = binding ? quickMax({ side, mode: binding.requestedMode, limits: binding.limits, nowMs: Date.now(),
    paper: status?.runtime?.paper ?? null, tradable: live?.tradable ?? null }) : null;
  const bookStats = book ? [
    displaySolanaAmountOrNull(book.initialCashRaw) !== null ? `Started with ${displaySolanaAmountOrNull(book.initialCashRaw)} USDG` : null,
    signedUsdg(book.realizedPnlRaw) !== null ? `Realized P&L ${signedUsdg(book.realizedPnlRaw)} USDG` : null,
  ].filter((line): line is string => line !== null) : [];
  // The wallet card comes first for an account with nothing verified yet (it holds the one-press setup) and for one whose
  // connected wallet is not the verified one, which needs attention. Otherwise it sits below the trading cards, and the
  // dock keeps its address and the refresh one press away.
  const walletFirst = !binding || !sameWallet;
  // A sign-in on this screen finished, and the session is now its login's account. With the shell's own reset
  // (SolanaScreen's onSignedIn) this screen mounts again and reads it; on its own, it reads the account afresh here.
  // Never both: the status route paces reads, and a second read straight after would be refused as too soon.
  const signedIn = () => {
    setSwitching(false); setSignInRefusal(null);
    if (onSignedIn) onSignedIn(); else void act(() => refresh());
  };

  // Whose account this is, or why none can be shown, in the order the old screen asked.
  const phase = !signer.authenticated ? "signed-out" : signInRefusal ? "refused" : "account";

  // From inside the drawing, with the same bodies. Every press goes through act(): one at a time, and what went wrong is said once.
  const onSignOut = () => {
    setSigningOut(true); setError("");
    // Only the wallet sign-in ends; the page then asks for a sign-in, naming the account's own login.
    void signer.signOutWallet().catch(() => setError("The wallet sign-in did not sign out. Try again.")).finally(() => setSigningOut(false));
  };
  const onSwitch = () => { setError(""); setSwitching(true); };
  const pressRefresh = () => void act(() => refresh());
  const pressCreate = () => void act(finishSetup);
  const pressPreview = () => void act(previewTrade);
  const pressPlace = () => void act(placeTrade);
  const pressSaveLimits = () => void act(async () => {
    await api("settings", { mode, limits: policy(), revision: binding!.revision, liveConsent: consent }); invalidate(); setEditingLimits(false); await refresh();
  });
  const pressRenew = () => void act(renewLimits);
  const pressRegister = () => void act(registration ? setupLive : prepareRegistration);
  const pressSign = () => void act(signRegistration);
  const pressCheckDust = (lot: { mint: string; amountRaw: string }) => void act(() => checkDust(lot));
  const pressWriteOff = () => void act(writeOffDust);
  const typeAmount = (typed: string) => { setAmount(typed); invalidate(); };
  const fillAmount = (divisor: bigint) => { setAmount(display((quick!.raw / divisor).toString(), quick!.decimals)); invalidate(); };
  /** The write-off offer for exactly this lot, if the market called it dust; `confirming` once the owner asked for it. */
  const dustOffer = (position: { mint: string; amountRaw: string }) => dust && dust.mint === position.mint && dust.amountRaw === position.amountRaw ? dust : null;
  const askWriteOff = (offered: DustLot) => setDust({ ...offered, confirming: true });
  const keepLot = () => setDust(null);
  const changeLimits = () => setEditingLimits(true);

  // What a button asks before it may be pressed, with the same conditions.
  const cannotSetUp = busy || setupAsked || !signer.ready || signer.ambiguous;
  const cannotPreview = busy || !!receipt || mode !== binding?.requestedMode || !binding.limits || (mode === "live" && !(side === "sell" ? status?.runtime?.live.canExit : status?.runtime?.live.ready));
  const cannotPlace = busy || !!receipt || !quoteFresh || mode !== binding?.requestedMode;
  const cannotRegister = () => busy || !sameWallet || !binding?.limits || !status?.runtime?.live.programId || (!registration && (!!registerBlock() || !programTrusted));
  const cannotSign = () => busy || !sameWallet || !!registerBlock();
  const cannotSaveLimits = busy || (mode === "live" && !consent);
  // The deposit address only while this account may buy: a deposit is for buying, and while buying is paused (off the live
  // list, a breaker, the settings differing) it could not be traded. Withdraw is offered either way.
  const depositPaused = !!(status?.runtime?.live.cashTokenAccount && status.runtime.live.cashTokenAccount === depositAccount && status.runtime.live.canExit && (!status.runtime.live.ready || liveClosed));
  const depositAddress = status?.runtime?.live.cashTokenAccount && status.runtime.live.cashTokenAccount === depositAccount && status.runtime.live.ready && !liveClosed ? status.runtime.live.cashTokenAccount : null;

  // What the automation and the owner's own controls are given, as the drawing gave it. Both are drawn under a `key` of this login (signer.did).
  const workerOnline = status?.runtime?.automation?.workerOnline ?? false;
  const ownerActions: SolanaOwnerActionsProps = { available: sameWallet && !!status?.runtime?.live.programId, owner: sameWallet ? binding.owner : null, programId: live?.programId ?? null,
    api, sign: signer.signSetup, refresh, readRecord,
    serverTransaction: live?.ownerTransaction ?? null, ownerWallet: live?.ownerWallet ?? null, recoverable: live?.recoverable ?? null,
    confirmationUnavailable: !!live?.blockers.includes(OWNER_CONFIRMATION_UNAVAILABLE) };
  const recoveryOffer: RecoveryOffer = recoveryCard ? (releasedProgramSha256(recoveryCard.programId) ? "send" : "plan") : null;

  // Not returned: what this keeps for itself, the reviewed permission's seed and the request's id among it.
  return {
    signer, status, setStatus, busy, setBusy, error, setError, notice, setNotice, otherLogin, setOtherLogin,
    signInRefusal, setSignInRefusal, accountLogin, setAccountLogin, switching, setSwitching, signingOut,
    setSigningOut, refused, dust, setDust, depositAccount, setDepositAccount, mode, setMode, consent, setConsent,
    perTrade, setPerTrade, daily, setDaily, perTradeSol, setPerTradeSol, dailySol, setDailySol, ops, setOps, drawdown,
    setDrawdown, duration, setDuration, initialCash, setInitialCash, side, setSide, amount, setAmount, preview,
    setPreview, receipt, setReceipt, setQuoteClock, registration, setRegistration, savedDuration, setSavedDuration,
    setupStep, setSetupStep, setupAsked, setSetupAsked, editingLimits, setEditingLimits, review, setReview,
    reviewLapsed, setReviewLapsed, setReviewClock, discardReview, api, load, refresh, readRecord, act, binding,
    sameWallet, liveAccess, wentLive, saidByServer, paused, misconfigured, liveClosed, offersLive, liveCaps,
    signedAboveCaps, chooseMode, policy, formMatchesSaved, registerBlock, invalidate, jump, chooseSide, sellAll,
    quoteFresh, depositProgram, depositOwner, previewTrade, placeTrade, tokenLabel, paperLots, zeroOutputFor,
    offerWholeLot, checkDust, writeOffDust, showWrittenOff, receiptAmounts, tradeIntent, bind, savedBinding,
    finishSetup, startSetup, renewLimits, prepareRegistration, signRegistration, setupLive, submitRegistration,
    liveBook, live, vaultSeen, programTrusted, recoveryVault, recoveryCard, ownerControls, limitsExpired,
    limitsFolded, cashShown, book, usage, dailyRaw, usedShare, quick, bookStats, walletFirst, signedIn, phase,
    onSignOut, onSwitch, pressRefresh, pressCreate, pressPreview, pressPlace, pressSaveLimits, pressRenew,
    pressRegister, pressSign, pressCheckDust, pressWriteOff, typeAmount, fillAmount, dustOffer, askWriteOff, keepLot,
    changeLimits, cannotSetUp, cannotPreview, cannotPlace, cannotRegister, cannotSign, cannotSaveLimits,
    depositPaused, depositAddress, workerOnline, ownerActions, recoveryOffer,
  };
}
