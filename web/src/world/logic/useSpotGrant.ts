"use client";

/**
 * THE SPOT WALLET'S PERMISSION WITHOUT ITS DRAWING: reading it, creating,
 * restoring, renewing, stopping, revoking and discarding it. Everything here
 * was moved word for word, in its order, out of terminal/screens/Wallet.tsx,
 * which now draws from this hook. It signs and it moves real money: nothing in
 * it may be reordered for the sake of a drawing.
 *
 * Mount it once, above anything that animates, and never key it by a step: the
 * steps, the typed key, the acknowledgements and a renewal that is half way
 * through all live here. See README.md, "Money, permission, stop".
 */
import { TRENCHER_FACTORY } from "@/lib/trencher-permission";
import { verifiedAdapter } from "@/lib/verified-adapter";
import { assertRevocationFunded, revokeFromBrowser } from "@/lib/revoke-client";
import { assertInstallHasBundler } from "@/lib/bundler-ready";
import { stopAgentForReplacement } from "@/lib/stop-agent";
import { renewalPerpsRefusal, restorePerpsRefusal } from "@/lib/restore-perps-owner";
import { markPermissionForReplacement, needsPermissionReplacement } from "@/lib/permission-replacement";
import { loadRecoveryGrants, saveRecoveryGrant, trustedSavedGrant } from "@/lib/saved-grant-binding";
import { DEFAULT_PERMISSION_DAYS, RENEW_SOON_DAYS } from "@merrymen/core";
import { parseAmount } from "@/lib/parse-amount";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPublicClient, erc20Abi, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import {
  grantPurpose,
  grantTrencher,
  TRENCHER_VAULT_ABI,
  CASH,
  isValidCustomToken,
  robinhoodChain,
  robinhoodTestnet,
  tokenCoverage,
  uncoveredBasketSymbols,
  type CustomToken,
} from "@merrymen/core";
import {
  clearGrant,
  createAgentWallet,
  listSavedWallets,
  isPrivyOwned,
  loadGrant,
  localGrantsSnapshot,
  previewOwnerAccount,
  preflightAgentGrant,
  refusalOfResponse,
  restoreAgentWallet,
  createPrivyOwnedWallet,
  type Funding,
  type Grant,
  type GrantCaps,
  type OwnerPreview,
  type SavedWallet,
} from "@/lib/session";
import { fetchAccountForSession, sameAccountSession } from "@/terminal/account-session";
import { canStart } from "@/lib/can-start";
import { usePrivyOwner } from "@/terminal/usePrivyOwner";
import { RESIGN_ANCHOR, SIGNED_IN_EVENT, SIGNED_IN_RELOAD_KEY, shouldJumpToResign, shouldReloadAfterSignIn } from "@/lib/resign-anchor";
import { handedOver } from "./handed-over";
import { CAP_FIELDS, PRESETS } from "./grant-presets";
import { readBalances } from "./read-funding";
import { renewalBegins, stopOn } from "./renewal-on";
import { stopAskedLately, stopAskedSince } from "./stop-mark";
import { currentStopFence } from "./useStopAll";

const BACKUP_KEY = "merrymen.grant.backedup.v1";
export const TESTNET = robinhoodTestnet.id; // 46630 — the sandbox

/** Adapter verification uses the canonical allowlist before signing permissions. */

export const MAINNET = robinhoodChain.id; // 4663 — real funds

/**
 * WHICH CHAIN THE PAGE WAS ASKED TO OPEN ON, from `?chain=`.
 *
 * A banner elsewhere says "Re-sign on Robinhood Chain" and, until this existed,
 * opened a screen that pinned its selector to the testnet grant being replaced
 * — so the obvious control here read "re-sign this key (free)" and minted
 * another testnet grant. The owner re-signed, the banner came back, and he
 * reported the product as broken. The button's promise now arrives with it.
 *
 * A QUERY RATHER THAN A PROP, because the descriptor cannot survive the trip:
 * `pathForScreen` flattens `{kind:"grant"}` to the string "/grant" and the
 * screen is re-hydrated from `usePathname()`, which carries no query — and the
 * phone's route is a full page load besides, where props do not exist at all.
 *
 * IT ONLY PRE-SELECTS. Everything downstream is unchanged: the move is still an
 * explicit ticked checkbox (derived from `chainId !== grant.chainId`), the
 * mainnet acknowledgement is still required, the button still renames itself to
 * "move to Robinhood Chain & re-sign", and the change line still lists the move. A
 * link cannot sign anything; it can only open the form on the right page.
 *
 * Unrecognised values are ignored rather than trusted — this comes from a URL,
 * so it is input, and the fallback is the behaviour that was already correct.
 */
function requestedChain(): number | null {
  if (typeof window === "undefined") return null;
  const raw = new URLSearchParams(window.location.search).get("chain");
  const id = Number(raw);
  return id === MAINNET || id === TESTNET ? id : null;
}

/** One signed permission, whichever copy of it: this browser's own, or the server's without its keys. */
function samePermission(a: Grant | null, b: Grant | null): boolean {
  if (!a || !b) return a === b;
  return a.smartAccount.toLowerCase() === b.smartAccount.toLowerCase() && a.chainId === b.chainId &&
    (!a.sessionKeyAddress || !b.sessionKeyAddress || a.sessionKeyAddress.toLowerCase() === b.sessionKeyAddress.toLowerCase());
}

const ONE_MOMENT = "One moment. What you pressed before is still on its way.";

/** Whose balances: one account on one network. */
const holder = (account: string, chainId: number) => `${chainId}:${account.toLowerCase()}`;

export function chainLabel(id: number): string {
  return id === TESTNET ? `testnet · ${TESTNET}` : `mainnet · ${MAINNET}`;
}

/**
 * `onAccountChanged`: this page changed the server's grant (signed, restored,
 * renewed, re-armed, stopped or discarded it). The shell reads the account
 * again at once, so a stopped card, or a live desk, is not left beside the
 * page for up to a minute saying what is no longer true (owner-state.ts).
 */
export function useSpotGrant({ onAccountChanged, ask }: {
  onAccountChanged?: () => void;
  /**
   * Puts a question on the page and answers yes or no; the browser's own box where it is left out. Every question needs an
   * answer, so a page that takes it away unanswered says no. A second question makes the first one void.
   */
  ask?: (question: string) => Promise<boolean>;
}) {
  /*
    THE SCOUT, not the outlaw. Caps are sealed into the signature BEFORE the
    account has any money in it, so the default cannot be sized to capital
    nobody has deposited yet. The outlaw's 50/trade x 48 ops is a four-figure
    ceiling to hand someone who has not yet seen the thing trade once.

    Start conservatively. Raising a cap later requires an owner-authorized
    revocation transaction and a replacement signature.

    Cautious about money, not about time: the scout's permission runs the same
    monthly `DEFAULT_PERMISSION_DAYS` as every preset. A short lifetime protects
    nothing the per-trade cap and the call allowlist do not already bound, and
    it was the most common reason a working agent went offline.
  */
  const [caps, setCaps] = useState<GrantCaps>(PRESETS[0]!.caps);
  /*
    MAINNET BY DEFAULT, because the old default produced an agent that could
    never trade. preflight.ts classifies a non-4663 grant as a hard BLOCKER for
    a reason that is not a policy choice: every token and router address
    merrymen knows is a mainnet deployment, so on testnet a balance reads as
    zero and every route is refused. The most common outcome of the old default
    was a user who did everything right and got an agent that does nothing —
    and a new user on a faucet asking "how to do leave testnet?", which is what
    prompted this.

    This only became safe once paper mode was keyed on capability rather than
    on a missing bundler key: a new mainnet grant with no funds is now genuinely
    on paper, so "watch it work before risking anything" survives the
    flip instead of being deleted by it. Do not restore this default without
    also reverting that.

    Paper stays on the menu, one click away, and the real-money
    acknowledgement is untouched.
  */
  const [chainId, setChainId] = useState<number>(MAINNET);
  const [mainnetAck, setMainnetAck] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [grant, setGrant] = useState<Grant | null>(null);
  const [backedUp, setBackedUp] = useState(false);
  const [reveal, setReveal] = useState(false);
  const [ack, setAck] = useState(false);
  /** The last look at an account's balances, and whose they are. `unread`: that look failed, and `held` is an older one, or nothing. */
  const [balances, setFunding] = useState<{ of: string; held: Funding | null; unread: boolean } | null>(null);
  // Reported by the worker on the heartbeat; this page cannot resolve it (the
  // browser has no env, and hosted the web service is not the process that
  // decides). Read off the /api/grants response this page already fetches.
  const [gasSponsored, setGasSponsored] = useState(false);
  // Whether the SERVER still holds this grant (grant.json). null = still checking.
  // The browser copy and the server file can desync — a kill switch or CLI kill
  // deletes the server file but not this localStorage — so the dashboard shows
  // "no merryman" while this page would happily show a wallet the worker ignores.
  const [serverArmed, setServerArmed] = useState<boolean | null>(null);
  const [accountReadFailed, setAccountReadFailed] = useState(false);
  const [accountReadVersion, setAccountReadVersion] = useState(0);
  const accountReadGeneration = useRef(0);
  /** {hosted,address} from /api/auth/session. null until it resolves. */
  const [session, setSession] = useState<{ hosted: boolean; address: `0x${string}` | null } | null>(null);
  /** What is true right now, for whoever comes back from a wait: a closure still holds what was true before it. */
  const now = useRef<{ grant: Grant | null; session: typeof session; working: boolean; ready: boolean }>({ grant: null, session: null, working: false, ready: false });
  /** Whose limits are on the form, and of which permission, since the page began to read the account again. */
  const form = useRef<{ grant: Grant | null; session: NonNullable<typeof session> } | null>(null);
  const keepForm = () => { if (now.current.ready && now.current.session) form.current = { grant: now.current.grant, session: now.current.session }; };
  /** The account was to be read while something was being signed or sent: it is read when that is over. */
  const readAgain = useRef(false);
  /** That read, which nobody pressed for: if it cannot be answered, what the action ended in stays on the page. */
  const quietly = useRef(false);
  /** The read that is on its way now, by its number. What begins after it is nothing it knows of. */
  const reading = useRef(0);
  /** The newest question that waits for its answer (sure(), below). A page that is gone gives none. */
  const question = useRef<object | null>(null);
  useEffect(() => () => { question.current = null; }, []);
  /** Every agent account this browser holds a key for — current and superseded. */
  const [savedWallets, setSavedWallets] = useState<SavedWallet[]>([]);
  const [reArming, setReArming] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  /** What Start over's practice reset came to, when it needs saying (discard()). */
  const [startOverNote, setStartOverNote] = useState<string | null>(null);
  /** An earlier Start over on this page queued the reset, so a retry that finds no agent does not deny it. */
  const resetQueuedEarlier = useRef(false);
  // ── restore: bring an already-funded wallet back with its owner key ──────
  const [mode, setMode] = useState<"create" | "restore">("restore");
  const [restoreKey, setRestoreKey] = useState("");
  const [restoreRevocationAck, setRestoreRevocationAck] = useState(false);
  const [preview, setPreview] = useState<OwnerPreview | null>(null);
  const [previewFunding, setPreviewFunding] = useState<Funding | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const restorePreviewGeneration = useRef(0);
  useEffect(() => {
    ++restorePreviewGeneration.current;
    setPreview(null);
    setPreviewFunding(null);
    setPreviewing(false);
    setRestoreRevocationAck(false);
    return () => { ++restorePreviewGeneration.current; };
  }, [chainId]);
  // Swapping the ACTIVE wallet for another one you own. Without this you'd have
  // to "discard" a funded wallet just to reach the restore tab — the exact scary
  // click that strands people. Switching archives the outgoing wallet instead.
  const [switching, setSwitching] = useState(false);
  // Owner-added tokens from settings. These are NOT tradable by virtue of being
  // listed — the tradable set lives inside the signed session key, so listing a
  // token only takes effect when a grant covering it is signed here.
  const [customTokens, setCustomTokens] = useState<CustomToken[]>([]);
  // The deployed V4SelfSwap for this install, read from /settings. Sealed into
  // the wall at signing — which is why it is read here and not at trade time.
  const [v4Adapter, setV4Adapter] = useState<`0x${string}` | undefined>(undefined);
  const [ponsAdapter, setPonsAdapter] = useState<`0x${string}` | undefined>(undefined);
  /** The class-vault FACTORY. Each account’s own vault is derived from it at sign time. */
  const [classFactory, setClassFactory] = useState<`0x${string}` | undefined>(undefined);
  /** Chosen on this page, for one permission; for any other the form shows what that one was signed with. */
  const [trencherChoice, setTrencherChoice] = useState<{ grant: Grant | null; on: boolean } | null>(null);
  const autonomousTrencher = trencherChoice && samePermission(trencherChoice.grant, grant) ? trencherChoice.on : !!grantTrencher(grant);
  const setAutonomousTrencher = (on: boolean) => setTrencherChoice({ grant, on });
  // The basket matters here for the same reason: /settings offers every registry
  // symbol, but only the ones sealed into the signature can be sold.
  const [basketSymbols, setBasketSymbols] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    const generation = ++accountReadGeneration.current;
    const quiet = quietly.current;
    quietly.current = false;
    // What somebody typed stays until it is known whose it is (below).
    const typed = form.current;
    const stored = loadGrant("spot");
    setSavedWallets(listSavedWallets("spot"));
    // The chain selector FOLLOWS the loaded grant. renewKey now signs on the
    // SELECTED chain (so the page cannot lie), which makes this sync load-
    // bearing: without it the selector defaults to testnet, and a mainnet
    // owner clicking "renew (free)" would silently re-sign their real-money
    // wallet onto the sandbox — the same silent-chain bug, mirrored. The caps
    // follow for the same reason: the form should open showing what the
    // current key actually carries.
    const openForm = () => {
      if (!stored) return;
      setChainId(requestedChain() ?? stored.chainId);
      setCaps(stored.caps);
      setCapText({});
    };
    if (!typed) openForm();
    if (!now.current.ready) setBackedUp(localStorage.getItem(BACKUP_KEY) === "1");
    reading.current = generation;
    /** This read may still say something: it is the newest one, and nothing was signed or sent since it began. */
    const heard = () => {
      if (!active || generation !== accountReadGeneration.current) return false;
      if (now.current.working) readAgain.current = true;
      return !readAgain.current;
    };
    void fetchAccountForSession(null)
      .then(async (result) => {
        if (!heard()) return;
        if (quiet && (result.kind === "failed" || result.kind === "unverified")) return;
        if (result.kind !== "ready") throw result.kind === "changed" ? new Error("Account changed while loading.") : result.error;
        const { session: verifiedSession } = result.account;
        const s = result.account.status as { exists: boolean; gasSponsored?: boolean | null; grant?: Grant };
        // A browser's saved key may belong to a different hosted login. Keep it
        // for recovery, but never display or sign it as this tenant's agent.
        const matchesServerGrant = stored && s.grant?.smartAccount?.toLowerCase() === stored.smartAccount.toLowerCase() &&
          s.grant.chainId === stored.chainId &&
          (!s.grant.sessionKeyAddress || !stored.sessionKeyAddress || s.grant.sessionKeyAddress.toLowerCase() === stored.sessionKeyAddress.toLowerCase());
        // Another browser may have replaced a permission for this same account.
        // Adopt the current server grant, retaining the old full key for recovery.
        let trustedStored = s.exists ? (matchesServerGrant ? stored : null) : (!verifiedSession.hosted ? stored : null);
        if (!s.exists && !trustedStored) {
          // Stopping deliberately deletes the server grant. Historical signed
          // bindings preserve this tenant's renewal path across a refresh;
          // an address or DID merely claimed in localStorage is insufficient.
          for (const candidate of [stored, ...loadRecoveryGrants("spot")]) {
            if (await trustedSavedGrant(candidate, verifiedSession, window.location.origin)) {
              trustedStored = candidate;
              break;
            }
          }
        }
        if (!heard()) return;
        /**
         * WHAT WAS TYPED AND TICKED BELONGS TO ONE LOGIN AND ONE PERMISSION.
         *
         * Every return to this tab reads the account again. If it is still the
         * same one, the owner goes on where they were: their limits, their
         * network, their ticks. If it is another, nothing of theirs is left:
         * the form shows what is signed now, no box is ticked, and what the
         * last action ended in was said to somebody else.
         */
        // Nobody was signed in yet: then whoever signed in here has typed it.
        const known = typed !== null && (sameAccountSession(typed.session, verifiedSession) || (typed.session.hosted && !typed.session.address));
        const kept = known && samePermission(typed.grant, trustedStored ?? (s.exists ? s.grant ?? null : null));
        if (!kept) {
          if (typed) {
            setChainId(MAINNET);
            setCaps(PRESETS[0]!.caps);
            setCapText({});
            // What is saved in this browser may be somebody else's.
            if (known || trustedStored) openForm();
          }
          setCapError("");
          setTrencherChoice(null);
          setRenewalAck(false);
          setRevokeAck(false);
          setRestoreRevocationAck(false);
          // "Real funds" was said by this login about a network, not about a permission.
          if (!known) setMainnetAck(false);
        }
        if (typed && !known) {
          setError(null);
          setRenewed(false);
          setStartOverNote(null);
          setSecurityMessage(null);
          setSecurityError(null);
          setReveal(false);
          setAck(false);
          setSwitching(false);
          ++restorePreviewGeneration.current; // a key that is still being looked at was theirs too
          setRestoreKey("");
          setPreview(null);
          setPreviewFunding(null);
          setPreviewing(false);
        }
        setBackedUp(localStorage.getItem(BACKUP_KEY) === "1");
        setGrant(trustedStored);
        if (trustedStored && !s.exists) {
          if (!kept) {
            setChainId(requestedChain() ?? trustedStored.chainId);
            setCaps(trustedStored.caps);
            setCapText({});
          }
          setBackedUp(true);
        }
        setSession({ hosted: verifiedSession.hosted, address: verifiedSession.address as `0x${string}` | null });
        setServerArmed(s.exists);
        setAccountReadFailed(false);
        if (s.exists && !trustedStored) {
          /**
           * A SECOND BROWSER IS NOT A LOST WALLET.
           *
           * Signing in from incognito, a phone, or any machine that did not
           * mint the agent left this screen with `grant === null`, so it fell
           * to `restore` — a panel that asks for the owner PRIVATE KEY. For a
           * Privy-owned agent there is no such key to paste: the owner is the
           * embedded wallet behind their login, and merrymen never holds it.
           * So the one screen that changes trading limits offered the single
           * thing that account can never do, and re-signing was unreachable
           * from anywhere but the original browser. A tester got out by hand-
           * writing the server's grant into localStorage — which works, and is
           * a trap: see below.
           *
           * Nothing secret is needed to re-sign. `renewKey` uses the smart
           * account, the caps and the chain, and takes its signature from the
           * Privy owner, which travels with the login. All three are in this
           * response already.
           *
           * NEVER WRITTEN TO localStorage. `merrymen.grant.v1` is the browser's
           * own full-fat copy — session key, and on a legacy agent the OWNER
           * key, which is the smart account's sudo validator and is not bound
           * by the wall. `/api/grants` strips all three
           * (`grants/route.ts`), so persisting what comes back would replace
           * the only copy of those keys with an object that has none. This
           * lives in React state for the life of the screen and nowhere else.
           */
          /**
           * ADOPTED FOR DISPLAY WHATEVER THE BINDING SAYS — and this is the
           * half the first fix got wrong, which is why the report came back.
           *
           * It gated adoption on `binding.version === "privy-did-owner-v1"`,
           * as though the question were "how is this agent bound". It is not.
           * READING your own agent needs no owner at all: the address, the
           * balances, the caps and the expiry are the server's answer to a
           * request it already authenticated. The owner only decides whether
           * this browser can SIGN, and `resignBy` below is the one place that
           * decides it.
           *
           * So the gate refused three cohorts that had every right to see
           * their agent — a legacy grant, a grant whose binding does not
           * verify, and, the one the reporters are almost certainly in, a
           * grant minted BEFORE `binding` existed at all, where `.version` is
           * undefined and the check reads false. Each of them landed on a form
           * asking for a private key, having asked to look at their wallet.
           *
           * What that costs is exactly what was reported: an owner in a second
           * browser could not read their own limits, let alone change them,
           * and the way out was pasting the server's grant into localStorage
           * by hand from a console — which works, and is a trap, because the
           * server's copy has the session key stripped out and writing it over
           * the real one destroys what it replaces.
           *
           * NEVER WRITTEN TO localStorage — the paragraph above is why. State
           * for the life of the screen, and nowhere else.
          */
          if (s.grant) {
            // Retain a proven legacy owner while adopting the current public
            // permission. Never copy the stale serialized grant/session secret.
            let currentGrant = s.grant;
            if (stored?.demoOwnerPrivateKey && stored.smartAccount.toLowerCase() === s.grant.smartAccount.toLowerCase()) {
              try {
                const owner = privateKeyToAccount(stored.demoOwnerPrivateKey as `0x${string}`);
                if (owner.address.toLowerCase() === s.grant.owner.toLowerCase()) {
                  currentGrant = { ...s.grant, demoOwnerPrivateKey: stored.demoOwnerPrivateKey };
                }
              } catch { /* A mismatched or invalid saved key cannot authorize this grant. */ }
            }
            setGrant(currentGrant);
            // THE SAME INTENT ON THE OTHER ARM. This branch serves a hosted
            // Privy owner signed in from any browser that did not mint the
            // agent — which is most of them — so an intent applied only to the
            // localStorage arm above would miss exactly the cohort that cannot
            // re-sign any other way.
            if (!kept) {
              setChainId(requestedChain() ?? s.grant.chainId);
              setCaps(s.grant.caps);
              setCapText({});
            }
            // NOTHING TO WRITE DOWN *HERE*, which is not the same as backed
            // up. A Privy agent has no owner key in any browser; a legacy one
            // has it in the browser that minted it and not in this one. Either
            // way this screen cannot show a key, so gating it behind "I have
            // saved my key" blocks the page on a task it cannot offer.
            setBackedUp(true);
          } else {
            // `exists` with no grant body: the server knows of an agent it
            // could not hand back. Restore is the only honest offer.
            setMode("restore");
          }
        }
        setGasSponsored(s.gasSponsored === true);
      })
      .catch(() => { if (heard()) { setServerArmed(null); setSession(null); setGrant(null); setAccountReadFailed(true); } })
      .finally(() => { if (reading.current === generation) reading.current = 0; });
    fetch("/api/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((v: { values?: { customTokens?: unknown[]; basketSymbols?: string[]; v4AdapterAddress?: string; ponsAdapterAddress?: string; ponsClassVaultFactory?: string }; defaults?: { basketSymbols?: string[] } } | null) => {
        const list = (v?.values?.customTokens ?? []).filter(isValidCustomToken);
        setCustomTokens(list as CustomToken[]);
        setBasketSymbols(v?.values?.basketSymbols ?? v?.defaults?.basketSymbols ?? []);
        const a = v?.values?.v4AdapterAddress;
        setV4Adapter(typeof a === "string" && /^0x[0-9a-fA-F]{40}$/.test(a) ? (a as `0x${string}`) : undefined);
        const pa = v?.values?.ponsAdapterAddress;
        setPonsAdapter(typeof pa === "string" && /^0x[0-9a-fA-F]{40}$/.test(pa) ? (pa as `0x${string}`) : undefined);
        // THE STATION THAT WAS MISSING. `classFactory` was declared, typed into
        // this very response shape, threaded into all three signing calls — and
        // never assigned, so `setClassFactory` appeared exactly once in the
        // file: its own declaration. Every grant signed here carried
        // `ponsClassVaultFactory: undefined`, session.ts skipped the whole vault
        // block, no GRANT_PONS_CLASS marker was minted, and the worker's class
        // route returned at `if (!vault)` on every tick forever. The feature
        // was unreachable from the only screen that can reach it.
        const cf = v?.values?.ponsClassVaultFactory;
        setClassFactory(typeof cf === "string" && /^0x[0-9a-fA-F]{40}$/.test(cf) ? (cf as `0x${string}`) : undefined);
      })
      .catch(() => {
        if (quiet) return;
        setCustomTokens([]);
        setBasketSymbols([]);
      });
    return () => { active = false; };
  }, [accountReadVersion]);

  async function verifyCurrentAccount() {
    const expected = session;
    const generation = accountReadGeneration.current;
    if (serverArmed === null || !expected) throw new Error("We couldn't confirm this account. Try again after it reloads.");
    const result = await fetchAccountForSession(expected);
    const freshGrant = result.kind === "ready" ? result.account.status.grant as { smartAccount?: string; chainId?: number; sessionKeyAddress?: string } | undefined : undefined;
    if (generation !== accountReadGeneration.current || result.kind !== "ready" ||
        (grant && result.account.status.exists &&
          (freshGrant?.smartAccount?.toLowerCase() !== grant.smartAccount.toLowerCase() ||
           freshGrant?.chainId !== grant.chainId ||
           (freshGrant?.sessionKeyAddress && grant.sessionKeyAddress && freshGrant.sessionKeyAddress.toLowerCase() !== grant.sessionKeyAddress.toLowerCase())))) {
      keepForm();
      accountReadGeneration.current++;
      setServerArmed(null);
      setSession(null);
      setGrant(null);
      setAccountReadFailed(true);
      throw new Error("This account changed. Check the wallet again before signing or discarding.");
    }
    return result.account;
  }

  /** Re-push the stored grant so the worker obeys it again (undo a desync). */
  async function reArm() {
    if (working) return;
    // From the press on, not only from the request: the check before it takes a while too.
    setReArming(true);
    try { await handOverAgain(); } finally { setReArming(false); }
  }
  async function handOverAgain() {
    try { await verifyCurrentAccount(); } catch (e) { setError(e instanceof Error ? e.message : "Could not confirm this account."); return; }
    const stored = loadGrant("spot");
    if (stored && needsPermissionReplacement(stored)) {
      setError("This saved permission was selected for revocation and cannot be re-armed. Review and renew below; your owner recovery access is kept.");
      return;
    }
    if (!stored?.serialized) {
      // THE BUTTON THAT DID NOTHING, second edition. Re-arming re-POSTs the
      // browser's own grant, and this browser may be holding an ADOPTED one —
      // read from the server for display and re-signing, with the session key
      // stripped out. There is nothing here to push back. Silent return was
      // this panel's original bug; say it instead, and point at the control
      // that does work from here.
      setError(
        "this browser doesn't hold a copy of the signed key — it's reading your agent from the server. " +
          "Re-sign the key below instead, which arms the worker with a fresh one.",
      );
      return;
    }
    // STRIP THE OWNER KEY BEFORE RE-POSTING. loadGrant() reads the localStorage
    // copy, and that one ALWAYS carries demoOwnerPrivateKey — it is the root of
    // client-side recovery. Posting it verbatim tripped the hosted owner-key
    // refusal every single time, so the desync panel's only escape button could
    // never work on the hosted service no matter how correct the grant was.
    const { demoOwnerPrivateKey: _ownerKey, ...g } = stored;
    if (stopComesFirst()) return;
    setError(null);
    try {
      const r = await fetch("/api/grants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Explicit, matching the mint-time POST. This is fetch's default for a
        // same-origin request, so it is not a fix — it just stops the two grant
        // POSTs looking like they disagree about whether auth matters.
        credentials: "same-origin",
        body: JSON.stringify(g),
      });
      if (r.ok) {
        setServerArmed(true);
        onAccountChanged?.();
      } else {
        // The button that did nothing. `if (r.ok)` with no else meant a refusal
        // left the banner up, re-enabled the button, and said NOTHING — so the
        // only feedback was "press it again", forever. Show what the server
        // said, read as the handoff reads it (owner-facing words kept).
        setError(await refusalOfResponse(r));
      }
    } catch {
      setError("couldn't reach the server to re-arm this wallet.");
    }
  }

  // Poll the account's on-chain balances (on the GRANT's chain) at the fund step.
  const refreshFunding = useCallback(async (addr: `0x${string}`, forChain: number) => {
    const of = holder(addr, forChain);
    const held = await readBalances(addr, forChain).catch(() => null);
    // An answer that comes late, about an account that is no longer on the page.
    const { grant: shown } = now.current;
    if (!shown || holder(shown.smartAccount, shown.chainId) !== of) return;
    // transient RPC error — keep the last reading, and say that it is the last one
    setFunding((was) => (held ? { of, held, unread: false } : { of, held: was?.of === of ? was.held : null, unread: true }));
  }, []);
  // Another account's money is never shown as this one's, not even until the next look.
  const mine = grant && balances?.of === holder(grant.smartAccount, grant.chainId) ? balances : null;
  const funding = mine?.held ?? null;
  /** The last look failed. `funding` is then what an earlier one saw, or null: never read, which is not empty. */
  const fundingUnread = mine?.unread ?? false;

  useEffect(() => {
    if (!grant || !backedUp) return;
    refreshFunding(grant.smartAccount, grant.chainId);
    const id = setInterval(() => refreshFunding(grant.smartAccount, grant.chainId), 8000);
    return () => clearInterval(id);
  }, [grant, backedUp, refreshFunding]);

  /**
   * A CAP THAT CANNOT BE SIGNED AS ZERO.
   *
   * `min={1}` on the input is advisory — it styles the spinner and it is what a
   * browser validates on FORM SUBMIT, which this is not. Clearing the field, or
   * typing a 0, produced `Number("") === NaN` or a literal 0 and sealed it.
   *
   * AND A SIGNATURE CANNOT BE EDITED. An agent signed with `maxDrawdownPct: 0`
   * is bricked permanently: policy.ts computes `0bps >= 0bps` and refuses every
   * non-exit intent for the life of the grant, so the account cannot trade, and
   * no amount of funding, gas or re-configuring reaches it. Only a re-sign
   * does. One agent on the fleet is in exactly that state right now, rejecting
   * with `drawdown-breaker — 0bps >= 0bps` on every tick.
   *
   * THIS TIGHTENS THE RAIL. It removes a way to seal a permission that makes
   * the agent unusable; it cannot widen one, because every bound below is the
   * floor, never the ceiling.
   */
  /**
   * WHAT THE OWNER TYPED, HELD AS TEXT UNTIL IT READS AS A NUMBER.
   *
   * The inputs below are `type="text"` and not `type="number"`, and that is
   * the load-bearing part. A number input hands JavaScript an EMPTY STRING for
   * anything its own locale cannot parse, so a comma keystroke arrived here
   * indistinguishable from a cleared field — and the old handler turned both
   * into the floor. The raw text has to survive long enough to be read.
   *
   * `caps` only moves on a clean read, so a half-typed value never becomes the
   * number that would be signed, and the summary underneath keeps showing the
   * last figure the owner actually chose.
   */
  const [capText, setCapText] = useState<Partial<Record<keyof GrantCaps, string>>>({});
  const [capError, setCapError] = useState("");
  const capShown = (k: keyof GrantCaps) => capText[k] ?? String(caps[k]);
  // Validate every displayed cap, including an invalid legacy grant loaded
  // untouched. Raw edits also cannot renew using a last-valid hidden number.
  const capsInputInvalid = (Object.keys(CAP_FIELDS) as (keyof GrantCaps)[]).some(key =>
    !parseAmount(capShown(key), CAP_FIELDS[key]).ok,
  );
  /**
   * The renewal panel's "Renew monthly" tap: the lifetime field set to the
   * monthly default, as if the owner had typed it there. Only `expiryDays`
   * moves, and only in the form — the diff, the acknowledgement and the sign
   * button that follow are the same ones any edit goes through.
   */
  const monthlyChosen = capShown("expiryDays") === String(DEFAULT_PERMISSION_DAYS);
  const chooseMonthly = () => {
    setCapText((t) => ({ ...t, expiryDays: String(DEFAULT_PERMISSION_DAYS) }));
    setCaps((c) => ({ ...c, expiryDays: DEFAULT_PERMISSION_DAYS }));
    setCapError("");
  };
  const set = (k: keyof GrantCaps) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setCapText((t) => ({ ...t, [k]: raw }));
    const r = parseAmount(raw, CAP_FIELDS[k]);
    if (r.ok) {
      setCaps((c) => ({ ...c, [k]: r.value }));
      setCapError("");
      return;
    }
    setCapError(
      r.reason === "ambiguous"
        ? `That reads as either ${r.readings.join(" or ")} — which did you mean?`
        : r.reason === "out-of-range"
          ? `Enter a number between ${r.min} and ${r.max}.`
          : r.reason === "empty"
            ? "This limit needs a number."
            : "That is not a number I can read.",
    );
  };

  // Tokens listed in settings that THIS signature doesn't actually cover.
  // Settings can't reach into an already-signed key, so the gap is real: without
  // a re-sign the agent would watch the token and then revert at the wall when
  // it tried to sell. Better to say so here than to discover it as a failed op.
  const uncoveredNames = grant
    ? [
        ...uncoveredBasketSymbols(basketSymbols, grant),
        ...tokenCoverage(customTokens, grant).uncovered.map((t) => t.symbol),
      ]
    : [];

  /**
   * TOKENS THE OWNER ADDED AND NEVER PUT IN THE BASKET.
   *
   * A different problem from `uncoveredNames`, with a different remedy, and the
   * panel below promised the wrong one for it: that re-signing fixes it, with the
   * same wallet, the same funds and the same caps. For a token that is not in
   * the basket, re-signing fixes NOTHING — the grant will cover it and no
   * strategy will ever propose it, because `legsForUniverse` intersects the
   * watch set with `basketSymbols`. An owner who followed that sentence signed,
   * waited, and came back to ask why his agent still only traded stocks.
   */
  const watchedNotTraded = customTokens
    .map((t) => t.symbol)
    .filter((sym) => !basketSymbols.includes(sym));

  const isMainnet = chainId === MAINNET;
  // Mainnet is real money — the create button stays locked until the user
  // explicitly acknowledges real funds and the owner-key custody risk.
  const createBlocked = isMainnet && !mainnetAck;
  const restoreCurrentGrant = preview && grant?.smartAccount.toLowerCase() === preview.smartAccount.toLowerCase() ? grant : null;
  const restoreNetworks = [...(restoreCurrentGrant && restoreCurrentGrant.chainId !== chainId ? [restoreCurrentGrant.chainId] : []), chainId];

  async function onCreate() {
    if (status !== null || createBlocked) return;
    setError(null);
    if (!grant && !switching) {
      window.location.href = "/create";
      return;
    }
    // Refuse rather than mint something the server will throw away. /grant is
    // reachable directly — the connect step lives in the /app rail — so someone
    // can land here signed out, and hosted binding needs a wallet AND a session.
    if (session === null) {
      setError("still checking your session — give it a second and try again.");
      return;
    }
    if (session.hosted && !session.address) {
      setError("Sign in with your wallet first — a hosted agent is linked to the wallet you sign in with.");
      return;
    }
    if (stopComesFirst()) return;
    const crossing = watchForStop();
    setStatus("starting…");
    try {
      await verifyCurrentAccount();
      if (chainId === MAINNET && privyOwner) {
        for (const candidate of [grant, loadGrant("spot"), ...loadRecoveryGrants("spot")]) {
          if (candidate?.owner.toLowerCase() === privyOwner.account.address.toLowerCase() &&
              await trustedSavedGrant(candidate, session, window.location.origin)) {
            setSwitching(false);
            setGrant(candidate);
            setBackedUp(true);
            setError("This signing wallet already owns this account. Review and renew its existing permission below instead of creating another grant.");
            setStatus(null);
            return;
          }
        }
      }
      const options = {
        caps,
        onStatus: setStatus,
        chainId,
        extraTokens: customTokens,
        v4AdapterAddress: v4Adapter,
        ponsAdapterAddress: await verifiedAdapter(ponsAdapter, chainId, setStatus),
        ponsClassVaultFactory: classFactory,
        hostedAs: session.hosted ? (session.address ?? undefined) : undefined,
        assertCurrent: crossing.assertCurrent,
      };
      if (chainId === MAINNET && !privyOwner) {
        throw new Error("New mainnet wallets require your signed-in embedded owner wallet. Sign in to create one; existing recovery keys can still restore their original wallets.");
      }
      const { local: g, handoff: said } = chainId === MAINNET
        ? await createPrivyOwnedWallet(privyOwner!.account, privyOwner!.did, options)
        : await createAgentWallet(options);
      const handoff = crossing.heldBack() ? said : await handedOver(g, said);
      setGrant(g);
      // Take the ARMED state from what the server actually said. This used to be
      // left at whatever the mount-time fetch found — which is `false` on a first
      // visit, because there was no grant yet — so a brand-new wallet dropped
      // straight into the "this wallet isn't active" desync panel even when the
      // handoff had succeeded. The panel is for a wallet the server has genuinely
      // forgotten, not for one it just accepted.
      setServerArmed(handoff.ok);
      if (handoff.ok) onAccountChanged?.();
      if (!handoff.ok) setError(handoff.error ?? "the server refused this grant");
      crossing.say(handoff.ok);
      setStatus(null);
    } catch (e) {
      setStatus(null);
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  /** Which account does this owner key control, and what's in it? Read-only. */
  async function checkOwnerKey() {
    const generation = ++restorePreviewGeneration.current;
    setError(null);
    setPreview(null);
    setPreviewFunding(null);
    setRestoreRevocationAck(false);
    const key = restoreKey.trim();
    const selectedChain = chainId;
    if (!/^0x[0-9a-fA-F]{64}$/.test(key)) {
      setError("that isn't an owner key — expected 0x followed by 64 hex characters.");
      return;
    }
    setPreviewing(true);
    try {
      const p = await previewOwnerAccount(key as `0x${string}`, selectedChain, "spot");
      if (generation !== restorePreviewGeneration.current) return;
      const balance = await readBalances(p.smartAccount, selectedChain).catch(() => null);
      if (generation !== restorePreviewGeneration.current) return;
      setPreview(p);
      setPreviewFunding(balance);
    } catch (e) {
      if (generation === restorePreviewGeneration.current) setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (generation === restorePreviewGeneration.current) setPreviewing(false);
    }
  }

  /** Invalidate earlier permissions before restoring an owner-authorized grant. */
  async function onRestore() {
    if (status !== null || !preview || !restoreRevocationAck || createBlocked) return;
    if (stopComesFirst()) return;
    const crossing = watchForStop();
    const ownerKey = restoreKey.trim() as `0x${string}`;
    const expectedAccount = preview.smartAccount as `0x${string}`;
    const selectedChain = chainId;
    const previousGrant = grant?.smartAccount.toLowerCase() === expectedAccount.toLowerCase() ? grant : null;
    setError(null);
    setRenewed(false);
    setStatus("starting…");
    try {
      await verifyCurrentAccount();
      // A login's two wallets share one owner key, and the grant POST that
      // ends this restore refuses another one. Asked first, so a restore the
      // POST would refuse stops nothing and signs nothing.
      const perpsRefusal = await restorePerpsRefusal(privateKeyToAccount(ownerKey).address, fetch, session?.hosted === true);
      if (perpsRefusal) throw new Error(perpsRefusal);
      // Every network revoked below must be able to pay its own fee before the
      // service is stopped; an empty account would be stopped for nothing.
      if (!session?.hosted) await assertInstallHasBundler();
      for (const network of new Set([previousGrant?.chainId ?? selectedChain, selectedChain])) {
        await assertRevocationFunded({ smartAccount: expectedAccount, chainId: network });
      }
      const options = {
        caps,
        onStatus: setStatus,
        chainId: selectedChain,
        extraTokens: customTokens,
        v4AdapterAddress: v4Adapter,
        ponsAdapterAddress: await verifiedAdapter(ponsAdapter, selectedChain, setStatus),
        ponsClassVaultFactory: classFactory,
        hostedAs: session?.hosted ? (session.address ?? undefined) : undefined,
        expectAccount: expectedAccount,
        assertCurrent: crossing.assertCurrent,
      };
      // The same trial a renewal makes, and before the same steps: a permission
      // that cannot be signed (too many coins, another owner's key) is found out
      // while the old one still stands. It signs nothing that could be used.
      await preflightAgentGrant(privateKeyToAccount(ownerKey), options);
      crossing.assertCurrent();
      // The preview account is immutable for this operation; a changed input
      // cannot revoke one wallet and then sign for another.
      if (previousGrant) {
        saveRecoveryGrant(previousGrant);
        markPermissionForReplacement(previousGrant);
        setReplacementRequired(true);
      }
      await stopAgentForReplacement(
        "spot",
        session?.hosted ? session.address : undefined,
        previousGrant?.smartAccount ?? expectedAccount,
        previousGrant?.sessionKeyAddress,
      );
      setServerArmed(false);
      // A network move leaves funds and copied session keys on the old chain.
      // Both chains must confirm revocation before replacement can overwrite it.
      if (previousGrant && previousGrant.chainId !== selectedChain) {
        await revokeFromBrowser({ ownerKey, smartAccount: expectedAccount, chainId: previousGrant.chainId }, setStatus);
      }
      const revocation = await revokeFromBrowser({ ownerKey, smartAccount: expectedAccount, chainId: selectedChain }, setStatus);
      crossing.assertCurrent();
      const { local: g, handoff: said } = await restoreAgentWallet(ownerKey, { ...options, minimumValidationNonce: revocation.validNonceFrom });
      const handoff = crossing.heldBack() ? said : await handedOver(g, said);
      // They just pasted the owner key, so it's demonstrably backed up — skip the
      // backup gate and drop them straight into the funded/manage view.
      localStorage.setItem(BACKUP_KEY, "1");
      setBackedUp(true);
      setGrant(g);
      setRestoreKey("");
      setPreview(null);
      setSwitching(false); // the restored wallet IS the active one now
      // Was an unconditional `true` — the mirror of the create bug: it claimed the
      // worker had the grant whether or not the server took it, so a refusal was
      // reported as a live agent.
      setServerArmed(handoff.ok);
      if (handoff.ok) onAccountChanged?.();
      if (!handoff.ok) setError(handoff.error ?? "the server refused this grant");
      crossing.say(handoff.ok);
      setStatus(null);
    } catch (e) {
      setStatus(null);
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  /** Replace permissions only after owner-authorized on-chain revocation confirms. */
  const [renewing, setRenewing] = useState(false);
  const [renewed, setRenewed] = useState(false);
  const [renewalAck, setRenewalAck] = useState(false);
  const [replacementRequired, setReplacementRequired] = useState(false);
  useEffect(() => {
    setReplacementRequired(grant ? needsPermissionReplacement(grant) : false);
  }, [grant]);
  const [securityBusy, setSecurityBusy] = useState(false);
  /** Something here ends in a running permission, or ends one. The rope waits for it (renewal-on.ts). */
  const signing = status !== null || renewing || securityBusy || reArming;
  useEffect(() => (signing ? renewalBegins() : undefined), [signing]);
  /** Something is being signed or sent from here. */
  const working = signing || discarding;
  now.current = { grant, session, working, ready: serverArmed !== null };
  // Whoever closes the tab now is asked first: they would never read how it ended.
  useEffect(() => {
    if (!working) return;
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", stay);
    return () => window.removeEventListener("beforeunload", stay);
  }, [working]);
  /**
   * NOTHING IS READ OVER WHAT IS BEING SIGNED. Coming back to this tab in the
   * middle of a renewal leaves the page as it is, and no answer from before its
   * end stands over its own. The account is read once it is over, and until
   * that is answered the page says how the action ended.
   */
  useEffect(() => {
    if (working) {
      if (reading.current) readAgain.current = true;
      return;
    }
    setError((said) => (said === ONE_MOMENT ? null : said));
    setSecurityError((said) => (said === ONE_MOMENT ? null : said));
    if (!readAgain.current) return;
    readAgain.current = false;
    quietly.current = now.current.ready;
    tryAccountAgain();
  }, [working]); // eslint-disable-line react-hooks/exhaustive-deps
  /**
   * A STOP COMES FIRST, whoever asked for it and in whichever tab. What is
   * signed over one that still counts, or waits for its answer, would trade on
   * after it: so nothing begins then, and nothing that began before is handed
   * over once somebody has asked for a stop.
   */
  function stopComesFirst(): boolean {
    if (working) {
      setError(ONE_MOMENT);
      return true;
    }
    if (!stopOn() && !stopAskedLately() && currentStopFence().pending === 0) return false;
    setError("A stop is on its way, so nothing was signed. Try again once it is through, or taken back.");
    return true;
  }
  function watchForStop() {
    const began = Date.now(), stops = currentStopFence().generation;
    const asked = () => stopAskedSince(began) || currentStopFence().generation !== stops;
    const first = "A stop was asked for meanwhile, so no new permission was started.";
    let held = false;
    return {
      /** Handed to the signer too, which asks before it saves the new permission and again before it sends it. */
      assertCurrent: () => { if (asked()) { held = true; throw new Error(first); } },
      /** Kept back here for the stop, so it was never sent: there is nothing to ask the server for. */
      heldBack: () => held,
      /** Once the server has answered: whether it was kept back here, or a stop crossed it on the way. */
      say: (handedOver: boolean) => {
        if (held) setError(first);
        else if (handedOver && asked()) setError("A stop was asked for while this permission was on its way to the server, so it may be running. Check, and stop again if you want it stopped.");
      },
    };
  }
  const [securityMessage, setSecurityMessage] = useState<string | null>(null);
  const [securityError, setSecurityError] = useState<string | null>(null);
  const [revokeAck, setRevokeAck] = useState(false);
  const renewalFocus = useRef<"complete" | "form" | null>(null);
  useEffect(() => {
    if (!renewalFocus.current) return;
    const target = document.getElementById(renewalFocus.current === "complete" ? "renewal-complete" : RESIGN_ANCHOR);
    renewalFocus.current = null;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "center" });
  }, [renewed]);
  const privyOwner = usePrivyOwner();
  /**
   * CAN THIS BROWSER RE-SIGN THIS AGENT, and by which owner.
   *
   * Two owners, one control. A legacy agent re-signs from the owner key in this
   * browser's localStorage; a Privy agent re-signs from the embedded wallet,
   * which merrymen never holds and never can. Both land in `renewKey` below, so
   * there is still exactly ONE signing control with one set of conditions —
   * the thing this file already learned the hard way.
   *
   * A PRIVY AGENT HAD NO RE-SIGN AT ALL until now: this returned early on the
   * missing owner key, and the panel rendered a dead end telling the owner to
   * paste a key that does not exist for their account. Since `CreateAgent`
   * mints Privy-owned agents whenever the beta flag is on, that was the cohort
   * least able to widen its own wall — and widening it is the only way a coin
   * an agent found becomes a coin it can trade.
   */
  const resignBy: "owner-key" | "privy" | null = grant?.demoOwnerPrivateKey
    ? "owner-key"
    : isPrivyOwned(grant) && privyOwner
      ? "privy"
      : null;

  function ownerWallet(forChain = grant!.chainId) {
    return {
      smartAccount: grant!.smartAccount as `0x${string}`,
      chainId: forChain,
      ...(resignBy === "privy" ? { ownerAccount: privyOwner!.account } : { ownerKey: grant!.demoOwnerPrivateKey as `0x${string}` }),
    };
  }
  /** The address a re-sign signs with (renewKey's signer), or null when this browser has none. */
  function resignerAddress(): string | null {
    if (resignBy === "privy") return privyOwner?.account.address ?? null;
    if (resignBy === "owner-key" && grant?.demoOwnerPrivateKey) return privateKeyToAccount(grant.demoOwnerPrivateKey as `0x${string}`).address;
    return null;
  }

  async function stopOrRevoke(revoke: boolean) {
    if (!grant || securityBusy || renewing || (revoke && (!resignBy || !revokeAck))) return;
    // A permission on its way to the server could arrive after this stop, and run.
    if (working) { setSecurityError(ONE_MOMENT); return; }
    setSecurityBusy(true);
    setSecurityError(null);
    setSecurityMessage(null);
    try {
      try { saveRecoveryGrant(grant); } catch (e) {
        if (revoke) throw e;
        setSecurityError("Browser recovery details could not be saved. Keep this page open to manage this wallet after stopping.");
      }
      markPermissionForReplacement(grant);
      setReplacementRequired(true);
      // A service outage must not veto the owner’s separate on-chain authority.
      try {
        await verifyCurrentAccount();
        await stopAgentForReplacement("spot", session?.hosted ? session.address : undefined, grant.smartAccount, grant.sessionKeyAddress);
        setServerArmed(false);
        onAccountChanged?.();
        setSecurityMessage("Stop request accepted. The worker stops on its next check; earlier session keys are not yet revoked on-chain.");
      } catch (e) {
        if (!revoke) throw e;
        setSecurityError(`The service stop was not confirmed: ${e instanceof Error ? e.message : String(e)}. On-chain revocation is being attempted separately.`);
      }
      if (revoke) {
        const result = await revokeFromBrowser(ownerWallet(), setSecurityMessage);
        setSecurityMessage(`Earlier permissions on ${chainLabel(grant.chainId)} are revoked on-chain. Transaction: ${result.transactionHash}. Your wallet and withdrawal access are kept.`);
        setRevokeAck(false);
      }
    } catch (e) {
      setSecurityError(e instanceof Error ? e.message : "Could not confirm this action. Your wallet was kept.");
    } finally {
      setSecurityBusy(false);
    }
  }

  async function renewKey() {
    if (!grant || !resignBy || renewing || securityBusy || !renewalAck || capsInputInvalid ||
        (chainId === MAINNET && grant.chainId !== MAINNET && !mainnetAck)) return;
    if (stopComesFirst()) return;
    const crossing = watchForStop();
    let stopped = false;
    let revoked = false;
    let preflightPassed = false;
    setError(null);
    setRenewed(false);
    setStatus("checking your permission…");
    setRenewing(true);
    try {
      // THIS SCREEN RENEWS THE SPOT WALLET, AND ONLY IT. Its account read
      // (verifyCurrentAccount → fetchAccountForSession) is Spot's GET
      // /api/grants, and its revocation (ownerWallet → revokeFromBrowser)
      // derives the owner's Kernel account at index 0. A Perps grant renewed
      // here would be checked against the wrong wallet, asked for ETH a paper
      // Perps wallet never holds, and, past that, have its stop accepted and
      // then fail its revocation against an account its owner key does not
      // control: a stopped Perps wallet and no renewal. loadGrant("spot")
      // never hands this screen one; a grant naming any other wallet, or one
      // this build does not know (grantPurpose throws), is refused here,
      // before anything is read, stopped, revoked or signed. The Perps
      // renewal, with D6's exemption (perps-renewal.ts), is the Perps desk's
      // (perps slice 5, PR 3).
      const wallet = grantPurpose(grant);
      if (wallet !== "spot") throw new Error("A Perps wallet is not renewed from this screen. Nothing was stopped or signed.");
      const current = await verifyCurrentAccount();
      // A login's two wallets share one owner key, and the grant POST that
      // ends this renewal is held to the Perps wallet (refused for another
      // owner, or for a Perps wallet it cannot read). Asked first, before the
      // Trencher read and the fee check (each of which tells the owner to do
      // something first), and before anything is marked, stopped, revoked or
      // signed, with the key this renewal re-signs with, so a renewal the POST
      // would refuse changes nothing. A signer that is not this grant's owner
      // is the preflight's to refuse (renewalPerpsRefusal reads nothing then).
      const perpsRefusal = await renewalPerpsRefusal(resignerAddress(), String(grant.owner));
      if (perpsRefusal) throw new Error(perpsRefusal);
      // ── ONE SNAPSHOT FOR THE PREFLIGHT AND THE MINT ─────────────────────────
      //
      // What the signer decides about the previous grant (session.ts
      // priorPerpFor: carry a Lighter key forward, refuse, or nothing) is
      // decided TWICE, by the preflight before anything is stopped or revoked
      // and by the mint after. Both must decide over the same inputs, taken
      // once, here: the server's view at this click (the account read just
      // made, which verifyCurrentAccount has already held to this account) and
      // one snapshot of this browser's own grants for this wallet. Without
      // them the preflight saw no previous grant at all while the mint read
      // storage itself, after the replacement journal had been written, so a
      // carried key that no longer fit was refused only after the old
      // permission was gone. `undefined` is "not read", which the signer
      // treats as unknown and never as "holds none".
      const previousGrant: unknown = current.status.exists ? current.status.grant : null;
      const localGrants = localGrantsSnapshot(wallet);
      const priorTrencher = grantTrencher(grant);
      if (priorTrencher && (!autonomousTrencher || chainId !== grant.chainId || (TRENCHER_FACTORY && TRENCHER_FACTORY.toLowerCase() !== priorTrencher.factory))) {
        const client = createPublicClient({chain: grant.chainId === MAINNET ? robinhoodChain : robinhoodTestnet, transport: http()});
        const code = await client.getCode({address:priorTrencher.vault});
        if (code && code !== "0x") {
          const [held,cash] = await Promise.all([
            client.readContract({address:priorTrencher.vault,abi:TRENCHER_VAULT_ABI,functionName:"tokens"}),
            client.readContract({address:CASH.USDG,abi:erc20Abi,functionName:"balanceOf",args:[priorTrencher.vault]}),
          ]);
          if (held.length || cash > 0n) throw new Error("There are still coins or dollars in your launch vault. Sell them or take the money out first. Your permission has not been changed.");
        }
      }
      if (autonomousTrencher && !TRENCHER_FACTORY) throw new Error("The verified Trencher deployment is unavailable; your existing permission has not been replaced.");
      // Revocation is self-funded on every network it runs on. An account with
      // no ETH is refused here, before the stop below leaves its agent idle.
      if (!session?.hosted) await assertInstallHasBundler(wallet);
      for (const network of new Set([grant.chainId, chainId])) {
        await assertRevocationFunded({ smartAccount: grant.smartAccount as `0x${string}`, chainId: network });
      }
      // FETCH SETTINGS AT CLICK TIME, not from mount state. This is the exact
      // button an owner presses right after saving a new token or the adapter
      // address in /settings — and the mount-time fetch predates that save, so
      // re-signing from stale state silently sealed a wall WITHOUT the thing
      // they just added, with nothing failing until the first no-exit reject.
      let freshTokens: CustomToken[];
      let freshAdapter: `0x${string}` | undefined;
      let freshPons: `0x${string}` | undefined;
      let freshClassFactory: `0x${string}` | undefined;
      try {
        const r = await fetch("/api/settings", { cache: "no-store" });
        if (!r.ok) throw new Error("settings unavailable");
        const body: unknown = await r.json();
        if (!body || typeof body !== "object" || !("values" in body) ||
            !body.values || typeof body.values !== "object" || Array.isArray(body.values)) {
          throw new Error("invalid settings response");
        }
        const v = body.values as Record<string, unknown>;
        if (v.customTokens !== undefined &&
            (!Array.isArray(v.customTokens) || !v.customTokens.every(isValidCustomToken))) {
          throw new Error("invalid custom tokens");
        }
        const addressSetting = (value: unknown): `0x${string}` | undefined => {
          if (value === undefined || value === "") return undefined;
          if (typeof value !== "string" || !/^0x[0-9a-fA-F]{40}$/.test(value)) {
            throw new Error("invalid adapter settings");
          }
          return value as `0x${string}`;
        };
        freshTokens = (v.customTokens ?? []) as CustomToken[];
        freshAdapter = addressSetting(v.v4AdapterAddress);
        freshPons = addressSetting(v.ponsAdapterAddress);
        freshClassFactory = addressSetting(v.ponsClassVaultFactory);
        setCustomTokens(freshTokens);
        setV4Adapter(freshAdapter);
        setPonsAdapter(freshPons);
        setClassFactory(freshClassFactory);
      } catch {
        // An unavailable response is not an empty settings record: signing
        // stale mount state could silently leave out the adapter just saved.
        throw new Error("Could not refresh your trading settings. Retry when settings are available.");
      }
      // The SELECTED chain and the CURRENT caps — not the old grant's. The old
      // behaviour reused grant.chainId and grant.caps, so renewing while the
      // selector showed mainnet silently re-signed on testnet, and any cap the
      // owner had just edited in the form was ignored. What the page shows is
      // what gets signed, or the page is lying.
      const options = {
        caps,
        onStatus: setStatus,
        chainId,
        extraTokens: freshTokens,
        v4AdapterAddress: freshAdapter,
        ponsAdapterAddress: await verifiedAdapter(freshPons, chainId, setStatus),
        ponsClassVaultFactory: freshClassFactory,
        trencherFactory: autonomousTrencher && TRENCHER_FACTORY && /^0x[0-9a-fA-F]{40}$/.test(TRENCHER_FACTORY) ? TRENCHER_FACTORY as `0x${string}` : undefined,
        hostedAs: session?.hosted ? (session.address ?? undefined) : undefined,
        /**
         * THE ACCOUNT WE ARE RE-SIGNING, stated so the signer can refuse.
         *
         * A re-sign and a brand-new agent are the same call with a different
         * owner. For the owner-key path that cannot diverge — the key comes out
         * of THIS grant. For Privy it very much can: `usePrivyOwner` returns
         * whichever embedded wallet is connected right now, so a different
         * login in the same browser derives a different account, mints a second
         * agent, and leaves this one's funds exactly where they are, with
         * nothing failing anywhere. mintGrant refuses instead.
         */
        expectAccount: grant.smartAccount as `0x${string}`,
        purpose: wallet,
        // The ONE snapshot taken at the top of this click, the same object in
        // the preflight below and in the mint (which spreads these options).
        previousGrant,
        localGrants,
        assertCurrent: crossing.assertCurrent,
      };
      // Check the canonical replacement before any persistent mutation, stop,
      // or revocation. This produces no key/signature to reuse after revoking.
      await preflightAgentGrant(
        resignBy === "privy" ? privyOwner!.account : privateKeyToAccount(grant.demoOwnerPrivateKey as `0x${string}`),
        options,
      );
      preflightPassed = true;
      crossing.assertCurrent();
      // Invalidate first: a new grant signed before this receipt would carry
      // the old enable nonce and be invalidated along with the old permission.
      // Preserve only public recovery inputs for an adopted second-browser grant.
      saveRecoveryGrant(grant);
      markPermissionForReplacement(grant);
      setReplacementRequired(true);
      await stopAgentForReplacement(wallet, session?.hosted ? session.address : undefined, grant.smartAccount, grant.sessionKeyAddress);
      stopped = true;
      let revocation = await revokeFromBrowser(ownerWallet(), setStatus);
      if (chainId !== grant.chainId) revocation = await revokeFromBrowser(ownerWallet(chainId), setStatus);
      revoked = true;
      crossing.assertCurrent();
      // TWO OWNERS, ONE CONTROL. Everything above — the fresh settings, the
      // selected chain, the current caps, the adapter verification — is shared;
      // only where the signature comes from differs.
      const { local: g, handoff: said } =
        resignBy === "privy"
          ? await createPrivyOwnedWallet(privyOwner!.account, privyOwner!.did, { ...options, minimumValidationNonce: revocation.validNonceFrom })
          : await restoreAgentWallet(grant.demoOwnerPrivateKey as `0x${string}`, { ...options, minimumValidationNonce: revocation.validNonceFrom });
      const handoff = crossing.heldBack() ? said : await handedOver(g, said);
      setGrant(g);
      // Same correction as create/restore: report what the server said, so a
      // renewed key that the server refused doesn't read as a renewed agent.
      setServerArmed(handoff.ok);
      if (!handoff.ok) setError(handoff.error ?? "the server refused the renewed grant");
      crossing.say(handoff.ok);
      if (handoff.ok) renewalFocus.current = "complete";
      setRenewed(handoff.ok);
      setRenewalAck(false);
    } catch (e) {
      if (stopped) setServerArmed(false);
      setError(`${revoked ? "Earlier permissions were revoked, but a replacement was not activated. " : stopped ? "The service accepted the stop request. " : !preflightPassed ? "This attempt kept your existing permission unchanged. " : ""}${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setStatus(null);
      setRenewing(false);
      // Once the old permission is stopped the server's answer has changed,
      // renewed or not: live again, or held for this renewal.
      if (stopped) onAccountChanged?.();
    }
  }

  function confirmBackup() {
    localStorage.setItem(BACKUP_KEY, "1");
    setBackedUp(true);
  }

  /** A yes to this question, about the wallet it was asked for: on paper it may stand there for minutes. */
  async function sure(words: string): Promise<boolean> {
    const about = now.current, mine = {};
    question.current = mine;
    let yes = false;
    try { yes = ask ? await ask(words) : window.confirm(words); } catch { /* no answer is no yes */ }
    if (question.current !== mine) return false; // a newer question took its place, or the page is gone
    question.current = null;
    if (!yes) return false;
    const { grant: there, session: who, working: busy, ready } = now.current;
    if (!busy && ready && about.session && who && sameAccountSession(about.session, who) && samePermission(about.grant, there)) return true;
    setError("Something changed while the question stood, so nothing was discarded. Check the wallet, then try again.");
    return false;
  }

  async function discard() {
    // Nothing is thrown away while something is being signed, stopped or sent, nor before it is known whose it is.
    if (working || phase !== "ready") return;
    // Discarding forgets THIS wallet's keys from the browser. If it still holds
    // funds, those funds don't move — they stay in the smart account, reachable
    // only with the owner key. Make the user acknowledge that before they can
    // strand money by starting over (exactly the trap that loses funded wallets).
    // A balance nobody could read, or has read yet, is not an empty one.
    const heldUnread = grant !== null && (funding === null || fundingUnread);
    if ((funding?.usdgUnits ?? 0n) > 0n || heldUnread) {
      const amt = funding ? funding.usdg.toFixed(2) : "some";
      const okToDrop = await sure(
        ((funding?.usdgUnits ?? 0n) > 0n ? `This wallet still holds ${amt} USDG.\n\n` : `What this wallet holds isn't known right now, so it may still hold money.\n\n`) +
          `Discarding it here does NOT move the funds — they stay in the smart account and can ` +
          `only be reached with THIS wallet's owner key. Back that key up first, or sweep the ` +
          `funds out now by running:  merrymen recover\n\n` +
          `Discard anyway?`,
      );
      if (!okToDrop) return;
    }
    /**
     * AND SAY WHAT "START OVER" ACTUALLY DOES, WHICH IS LESS THAN IT SOUNDS.
     *
     * Reported: "Should positions and trades also become empty when starting
     * over in paper mode?" — followed by "They still appear", with a portfolio
     * showing two positions and five trades beside a freshly seeded $1,000.
     *
     * They do, and the reason is not a stale cache. An account signed in with
     * X is derived from the wallet behind that login, and that owner does not
     * change when this button is pressed — so the next agent resolves to THE
     * SAME smart account, and the same account has the same book. What is
     * discarded is the signed key, not the history. (An account made from a
     * browser-generated owner key does get a new address, because a new key is
     * generated with it, which is why this reads as inconsistent.)
     *
     * Clearing the book is worker-side work: the ledger the portfolio reads is
     * mirrored from the child every tick, so deleting rows anywhere above the
     * child is undone within a minute — which is why this said so BEFORE the
     * click rather than letting somebody conclude the reset silently failed.
     *
     * IT NOW ASKS THE WORKER TO DO IT. The practice reset, queued with the
     * discard below, is the one command the child can act on, and the child
     * REFUSES IT ON THE LIVE RAIL: real positions and trades are never deleted
     * by anything here. On paper it puts the paper cash back, drops the
     * simulated positions, and closes the old fills into a new accounting
     * epoch — kept on disk for forensics, counted toward nothing. Queued
     * unconditionally because only the worker knows which rail it is on; this
     * screen would be guessing.
     */
    if (grant && !grant.demoOwnerPrivateKey) {
      const okToKeepHistory = await sure(
        `Starting over forgets the signed key, and your account address does not change.\n\n` +
          `It comes from the login you signed in with, so the next agent lands on the same ` +
          `address.\n\n` +
          `If you are on PAPER, the paper book restarts: cash back to the starting stake, ` +
          `positions cleared, and earlier paper trades kept on file but no longer counted.\n\n` +
          `If you are trading for REAL, nothing is deleted — your positions, trades and P&L stay ` +
          `exactly as they are.\n\nStart over anyway?`,
      );
      if (!okToKeepHistory) return;
    }
    // Destroy the worker-side handoff — otherwise the "discarded" grant stays
    // armed and the worker keeps trading on it (kill-switch semantics) — AND
    // ask for the paper book to be restarted. The reset is best-effort and
    // unconditional: only the worker knows which rail it is on (or, while its
    // book is held, the orchestrator, which asks the ledger), and each refuses
    // a live agent outright, so nothing real can be cleared.
    //
    // ONE REQUEST, SENT NOW, WITH keepalive. The reset finds its agent through
    // the grant this discards, so the two cannot simply be fired side by side
    // (the DELETE won that race in production and the reset answered 401,
    // 2026-09-21T16:24:24Z), and a DELETE held back until the reset answered
    // was never sent at all by a tab closed in the meantime, with this page
    // already forgetting the grant it would need to try again. The server
    // orders the two instead (/api/grants/discard, lib/start-over.ts): the
    // account is read, the grant removed as DELETE /api/grants removes it,
    // then the reset queued. keepalive, so closing the tab straight after
    // pressing this still delivers the kill.
    const discardedGrant = loadGrant("spot");
    setDiscarding(true);
    setError(null);
    setStartOverNote(null);
    let paperReset: unknown;
    try {
      const res = await fetch("/api/grants/discard", { method: "POST", keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expectedTenant: session?.hosted ? session.address : undefined }) });
      if (!res.ok) {
        const body = await res.json().catch(() => null) as { error?: string; paperReset?: unknown } | null;
        setError(body?.error ?? `The server did not discard the grant (${res.status}). Your wallet is still saved here; try again.`);
        // AN INCOMPLETE START OVER CAN STILL HAVE QUEUED THE RESET: a Perps
        // wallet that would not stop answers 503 after the Spot half is done
        // (discard/route.ts startedOver). Said, and kept for the retry, which
        // finds no agent left to reset.
        if (body?.paperReset === "queued") {
          resetQueuedEarlier.current = true;
          setStartOverNote("The paper book's reset was queued.");
        }
        onAccountChanged?.();
        return;
      }
      paperReset = (await res.json().catch(() => null) as { paperReset?: unknown } | null)?.paperReset;
      onAccountChanged?.();
    } catch {
      setError("The server could not confirm the kill. Your wallet is still saved here; check the connection and try again.");
      return;
    } finally {
      setDiscarding(false);
    }
    // NO RESET QUEUED IS SAID, NOT LEFT TO LOOK LIKE ONE. The kill above
    // happened either way; the practice reset is the half that finds its agent
    // through the grant (lib/start-over.ts), so a grant already stopped finds
    // nothing ("no-agent"), and a queue that cannot be written fails. Both
    // used to end on the same clean page as a reset that was queued
    // (2026-11-18: an owner whose agent was stopped pressed Start over twice;
    // neither queued one). Only the words change: nothing here retries it or
    // touches the book. An answer that names no outcome says nothing.
    const queuedEarlier = resetQueuedEarlier.current;
    resetQueuedEarlier.current = false;
    setStartOverNote(
      paperReset === "no-agent"
        ? queuedEarlier
          ? "Your agent's permission is discarded. The paper book's reset was queued by your earlier press."
          : "Your agent's permission is discarded, but this Start over found no running agent, so no reset was queued and the paper book was not restarted."
        : paperReset === "failed"
          ? "Your agent's permission is discarded, but the reset could not be queued, so the paper book was not restarted."
          : null,
    );
    // Another tab or a wallet switch can save a newer grant while the server
    // answers. This response is not permission to clear that wallet or backup.
    const currentGrant = loadGrant("spot");
    if (currentGrant?.smartAccount !== discardedGrant?.smartAccount || currentGrant?.serialized !== discardedGrant?.serialized) {
      setError("The saved wallet changed while the kill was pending. The newer wallet and its backup were kept; check its status before trying again.");
      return;
    }
    try {
      clearGrant("spot");
      localStorage.removeItem(BACKUP_KEY);
    } catch (e) {
      setServerArmed(false);
      setError(`The service accepted the stop, but browser cleanup failed. Your recovery data was kept. ${e instanceof Error ? e.message : String(e)}`);
      return;
    }
    // What was just thrown away is not looked up again by itself.
    readAgain.current = false;
    setRenewed(false);
    setGrant(null);
    setBackedUp(false);
    setReveal(false);
    setAck(false);
    setMainnetAck(false);
    setFunding(null);
    // AND THE CHAIN, WHICH THIS FORGOT — the bug a tester walked into.
    //
    // "Start over" left `chainId` and `caps` holding whatever the discarded
    // wallet had, including a testnet selection made from the checkbox below.
    // Since the mount effect only assigns them `if (stored)`, and there is no
    // stored grant after a discard, the next re-sign sealed a chain nobody had
    // chosen on this screen — reported as "it goes to the Backup page and
    // chooses mainnet mode", and in the mirror case as a key signed for 46630
    // while the worker trades 4663, which the chat then reports as "funds sent
    // here will sit unused".
    //
    // A start-over that leaves the two things a signature seals behind is not
    // one. Both go back to the same defaults a first-time owner gets.
    setChainId(MAINNET);
    setCaps(PRESETS[0]!.caps);
    setCapText({});
  }

  /**
   * Which caps the form now differs from the SIGNED ones, in words.
   *
   * The re-sign panel lets caps be edited in place, and an owner who tweaked a
   * number and scrolled away should not discover the change by reading a
   * receipt later. Derived from `grant.caps` rather than from a snapshot of the
   * form, so it stays true no matter how the edit was made — including a preset
   * click higher up the page.
   */
  const capChanges = grant
    ? (
        [
          ["per-trade", caps.perTradeUsdg, grant.caps.perTradeUsdg, "USDG"],
          ["daily", caps.dailyUsdg, grant.caps.dailyUsdg, "USDG"],
          ["trades/day", caps.maxOpsPerDay, grant.caps.maxOpsPerDay, ""],
          ["expiry", caps.expiryDays, grant.caps.expiryDays, "days"],
          ["breaker", caps.maxDrawdownPct, grant.caps.maxDrawdownPct, "%"],
        ] as const
      )
        .filter(([, now, was]) => now !== was)
        .map(([label, now, was, unit]) => `${label} ${was}${unit && ` ${unit}`} → ${now}${unit && ` ${unit}`}`)
    : [];
  const capsEdited = capChanges.length > 0;
  /**
   * Every difference the re-sign would introduce, chain included.
   *
   * The chain move is the biggest change available on this panel and it was the
   * one the notice did not mention — so it leads.
   */
  const allChanges =
    grant && chainId !== grant.chainId
      ? [`chain ${grant.chainId === MAINNET ? "Robinhood Chain" : "testnet"} → ${chainId === MAINNET ? "Robinhood Chain" : "testnet"}`, ...capChanges]
      : capChanges;
  const anyChange = allChanges.length > 0;

  const gasFunded = (funding?.gasWei ?? 0n) > 0n;
  // CAN IT ACTUALLY START? Not the same question as 'does it hold ETH' once a
  // sponsor pays the fee. Through the shared rule rather than a fourth local
  // spelling of it — the console and the settings checklist ask it too, and
  // this page is the one that tells a new owner they are done.
  const canTrade = canStart({
    balances: {
      ethWei: String(funding?.gasWei ?? 0n),
      cashUsdg: String(funding?.usdgUnits ?? 0n),
    },
    gasSponsored,
  });
  const usdgFunded = (funding?.usdgUnits ?? 0n) > 0n;
  // Once a grant exists, the truth is what's IN it — not the selector state.
  const activeChainId = grant ? grant.chainId : chainId;
  const grantIsTestnet = grant?.chainId === TESTNET;
  // This browser thinks it has a wallet, but the server/worker no longer holds
  // its grant — the wallet is inert until re-armed (or should be discarded).
  const desynced = grant !== null && serverArmed === false;

  // Which step the wizard is on, derived from the SAME state that gates the
  // phases below — presentation only, no logic changed. -1 = the desync recovery
  // panel (its own screen, off the numbered track).
  const wizStep = desynced ? -1 : !grant || switching ? 0 : !backedUp ? 1 : 2;

  // ARRIVING AT /grant#resign — from the Telegram "Sign now" button or a
  // dashboard banner. The section below renders only once the grant has
  // loaded, long after the browser's own jump to the anchor gave up, so the
  // owner landed at the top of the page. Scroll there ourselves, once, the
  // first time it exists (resign-anchor.ts says why only once).
  const resignJumped = useRef(false);
  useEffect(() => {
    const present = document.getElementById(RESIGN_ANCHOR) !== null;
    if (!shouldJumpToResign(window.location.hash, resignJumped.current, present)) return;
    resignJumped.current = true;
    // Instant, like a real anchor jump: a smooth scroll is driven by animation
    // frames, which a hidden tab or an in-app browser may never deliver.
    document.getElementById(RESIGN_ANCHOR)?.scrollIntoView({ block: "start" });
  }, [wizStep, grant, serverArmed, replacementRequired]);

  // SIGNED IN ON THIS SCREEN. It loads the grant once, on mount, as whoever
  // was signed in then — so an owner who opened a "Sign now" link signed out
  // (Telegram's in-app browser usually is), then signed in here, kept seeing
  // the restore form. Load again as them; the hash survives the reload, so the
  // jump above then lands on the section they came for.
  // Guarded against a reload loop — resign-anchor.ts `shouldReloadAfterSignIn`.
  const hasGrantRef = useRef(false);
  hasGrantRef.current = grant !== null;
  useEffect(() => {
    // Returning from another tab may mean the hosted cookie now belongs to a
    // different owner. Remove the old signing surface before re-reading it.
    const revalidate = () => {
      // A question on the page stays there: the account is read behind it, and
      // a yes counts only for the login and permission it was asked about.
      if (question.current) quietly.current = true;
      if (now.current.working || question.current) return tryAccountAgain();
      keepForm();
      accountReadGeneration.current++;
      setServerArmed(null);
      setSession(null);
      setGrant(null);
      setAccountReadFailed(false);
      setAccountReadVersion((n) => n + 1);
    };
    const visible = () => { if (document.visibilityState === "visible") revalidate(); };
    window.addEventListener(SIGNED_IN_EVENT, revalidate);
    document.addEventListener("visibilitychange", visible);
    return () => {
      window.removeEventListener(SIGNED_IN_EVENT, revalidate);
      document.removeEventListener("visibilitychange", visible);
    };
  }, []);
  useEffect(() => {
    const again = () => {
      if (now.current.working) return; // read again when it is over, without a reload
      let lastAt: number | null = null;
      try {
        lastAt = Number(sessionStorage.getItem(SIGNED_IN_RELOAD_KEY) ?? 0);
      } catch {
        lastAt = null;
      }
      if (!shouldReloadAfterSignIn(hasGrantRef.current, lastAt, Date.now())) return;
      try {
        sessionStorage.setItem(SIGNED_IN_RELOAD_KEY, String(Date.now()));
      } catch {
        return; // cannot remember that we reloaded, so do not
      }
      window.location.reload();
    };
    window.addEventListener(SIGNED_IN_EVENT, again);
    return () => window.removeEventListener(SIGNED_IN_EVENT, again);
  }, []);
  const RAIL = ["Wallet", "Backup", "Funds", "Ready"] as const;
  const KICKS = ["Step one · set the wall", "Step two · back up the key", "Step three · fund the account"];

  /**
   * WHAT A SCREEN MAY DRAW. An HTTP error cannot establish that the server
   * discarded this wallet: until the authenticated status is known no action
   * is drawn, only the wallets saved in this browser and the last security
   * words. Those need no server, so an outage never hides a recovery key.
   */
  const phase: "checking" | "failed" | "ready" =
    serverArmed === null ? (accountReadFailed ? "failed" : "checking") : "ready";

  // ── The presses the old drawing wrote inline, each with its own body ───────
  function tryAccountAgain() {
    if (now.current.working) { readAgain.current = true; return; }
    keepForm();
    accountReadGeneration.current++; setAccountReadFailed(false); setAccountReadVersion((n) => n + 1);
  }
  const afterSignOut = () => window.location.reload();
  const reArmOrReview = () => {
    if (session?.hosted || replacementRequired) document.getElementById(RESIGN_ANCHOR)?.scrollIntoView({ block: "center" });
    else void reArm();
  };
  const keepCurrentWallet = () => {
    setSwitching(false);
    setError(null);
    setPreview(null);
    setRestoreKey("");
  };
  const goCreate = () => {
    window.location.href = "/create";
  };
  const chooseRestoreMode = () => {
    setMode("restore");
    setError(null);
  };
  const typeRestoreKey = (e: React.ChangeEvent<HTMLInputElement>) => { ++restorePreviewGeneration.current; setRestoreKey(e.target.value); setPreview(null); setPreviewFunding(null); setPreviewing(false); setRestoreRevocationAck(false); };
  const choosePreset = (p: (typeof PRESETS)[number]) => { setCaps(p.caps); setCapText({}); setCapError(""); };
  /** SCROLLS, does not sign: one signing control, and everything else points at it. */
  const showResign = () => document.getElementById("resign")?.scrollIntoView({ behavior: "smooth", block: "center" });
  const refreshBalances = () => grant && refreshFunding(grant.smartAccount, grant.chainId);
  const editPermissionsAgain = () => {
    setChainId(grant!.chainId); setCaps(grant!.caps); setCapText({}); setCapError("");
    setMainnetAck(false); setRenewalAck(false); renewalFocus.current = "form"; setRenewed(false);
  };
  const moveChain = (e: React.ChangeEvent<HTMLInputElement>) => {
    setChainId(e.target.checked ? (grant!.chainId === MAINNET ? TESTNET : MAINNET) : grant!.chainId);
    setMainnetAck(false);
  };
  const switchWallet = () => {
    setRenewed(false);
    setSwitching(true);
    setMode("restore");
    setError(null);
  };
  /** Null while the permission has more days left than the shared window, or nobody here can renew it. */
  const expiryNotice = () => {
    const secsLeft = grant!.expiresAt - Math.floor(Date.now() / 1000);
    // `resignBy`, not the owner key: a Privy agent's key expires on
    // exactly the same clock, and hiding the warning from the one
    // cohort that could not act on it was two problems, not one.
    // The shared window (`RENEW_SOON_DAYS`), so this note, the desk's
    // chip and the reminders all start on the same day.
    if (secsLeft > RENEW_SOON_DAYS * 86_400 || !resignBy) return null;
    const expired = secsLeft <= 0;
    return { secsLeft, expired };
  };

  // WHEN EACH BUTTON IS DEAD, by name, so a new drawing cannot leave a
  // condition out. The same conditions the old drawing writes on its buttons;
  // useSpotGrant.test.ts holds the two together.
  const stopBlocked = securityBusy || renewing;
  const revokeBlocked = securityBusy || renewing || !revokeAck;
  const reArmBlocked = working;
  const discardBlocked = working;
  const restoreBlocked = status !== null || createBlocked || !preview || !restoreRevocationAck;
  const renewBlocked = renewing || securityBusy || !renewalAck || capsInputInvalid || (chainId === MAINNET && grant?.chainId !== MAINNET && !mainnetAck);

  return {
    phase, caps, chainId, setChainId, mainnetAck, setMainnetAck, status, error, grant, backedUp, reveal, setReveal,
    ack, setAck, funding, gasSponsored, serverArmed, accountReadFailed, session, savedWallets, reArming, discarding,
    startOverNote, mode, restoreKey, restoreRevocationAck, setRestoreRevocationAck, preview, previewFunding,
    previewing, switching, customTokens, basketSymbols, v4Adapter, autonomousTrencher, setAutonomousTrencher,
    reArm, refreshFunding, capError, capShown, capsInputInvalid, monthlyChosen, chooseMonthly, set, uncoveredNames,
    watchedNotTraded, isMainnet, createBlocked, restoreCurrentGrant, restoreNetworks, onCreate, checkOwnerKey,
    onRestore, renewing, renewed, renewalAck, setRenewalAck, replacementRequired, securityBusy, securityMessage,
    securityError, revokeAck, setRevokeAck, privyOwner, resignBy, resignerAddress, stopOrRevoke, renewKey,
    confirmBackup, discard, capChanges, capsEdited, allChanges, anyChange, gasFunded, canTrade, usdgFunded,
    activeChainId, grantIsTestnet, desynced, wizStep, RAIL, KICKS, tryAccountAgain, afterSignOut, reArmOrReview,
    keepCurrentWallet, goCreate, chooseRestoreMode, typeRestoreKey, choosePreset, showResign, refreshBalances,
    editPermissionsAgain, moveChain, switchWallet, expiryNotice, stopBlocked, revokeBlocked, reArmBlocked,
    discardBlocked, restoreBlocked, renewBlocked, working, fundingUnread,
  };
}
