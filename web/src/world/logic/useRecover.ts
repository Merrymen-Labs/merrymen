"use client";

/**
 * TAKING THE MONEY OUT, WITHOUT ITS DRAWING: opening, finding the account,
 * reading what is in it, the question before the press, and the send. See
 * README.md, "Money, permission, stop".
 */
import { walletUrl } from "@/lib/wallet-param";
import { explorerFor, type GrantPurpose } from "@merrymen/core";
import { useEffect, useRef, useState } from "react";
import type { LocalAccount } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { listSavedWallets, loadGrant } from "@/lib/session";
import { isAddr, normalizeAddr } from "@/lib/address";
import { paidCoin, planFromBrowser, sweepFromBrowser, redact, type BrowserWallet, type FeeNot } from "@/lib/recover-client";
import type { PrivyOwner } from "@/terminal/usePrivyOwner";
import { privyEnabled } from "@/lib/privy-client";
import { trustedSavedGrant } from "@/lib/saved-grant-binding";
import { accountOfSigner } from "./account-of-signer";
import { forgetOut, leaveOut } from "./left-out";
import { mayHaveGone } from "./may-have-gone";
import { newCoinsAt, newCoinsFound, ofNewCoins, withShown, withUnlooked, type NewCoins } from "./new-coins";
import { whoSigns, type Hand, type KnownAccount } from "./who-signs";

export interface Balance {
  symbol: string;
  amount: string;
  /** Said by every look; a screen's own rows may leave it out. */
  address?: string;
}
/**
 * A holding in the account's class vault — a SEPARATE contract, so it appears
 * in no `Balance`. `token` rather than `symbol` is the key because a class
 * token's symbol is frequently unreadable and falls back to a short address,
 * which is not unique.
 */
export interface ClassHolding {
  token: string;
  symbol: string;
  amount: string;
}
export interface Ctx {
  hasStoredKey: boolean;
  hasBundler: boolean;
  chainId?: number;
  explorer?: string;
  smartAccount?: string;
  ownerAddress?: string;
  balances?: Balance[];
  /** The class vault's contents, and the vault itself. Absent is not empty. */
  classHoldings?: ClassHolding[];
  classVault?: string | null;
  /**
   * EVERY vault, because after v2 an account has two.
   *
   * `classVault`/`classHoldings` above stay, meaning the PRIMARY one, so every
   * existing render keeps working. This is what lets the confirmation name a
   * balance sitting in the other one instead of quietly omitting it.
   */
  classVaults?: {
    vault: string;
    version: 1 | 2 | null;
    note: string | null;
    holdings: ClassHolding[];
  }[];
  /** The vault for new coins. Absent: nobody looked there. Null: there is none. */
  newCoinVault?: NewCoins | null;
  /** Labels whose balance could not be READ. Never conflate with "not held". */
  unreadable?: string[];
  error?: string;
  /** The server's explanation. Was returned, parsed, and never rendered. */
  detail?: string;
  /** Hosted: the server cannot sweep, the browser must. */
  clientSide?: boolean;
  /** Nobody answered. This is the hook's own placeholder and says nothing about the server or the account. */
  lost?: true;
}
export interface PlanRes {
  smartAccount: string;
  ownerAddress: string;
  explorer: string;
  chainId: number;
  balances: Balance[];
  /** The class vault's contents, and the vault itself. Absent is not empty. */
  classHoldings?: ClassHolding[];
  classVault?: string | null;
  /**
   * EVERY vault, because after v2 an account has two.
   *
   * `classVault`/`classHoldings` above stay, meaning the PRIMARY one, so every
   * existing render keeps working. This is what lets the confirmation name a
   * balance sitting in the other one instead of quietly omitting it.
   */
  classVaults?: {
    vault: string;
    version: 1 | 2 | null;
    note: string | null;
    holdings: ClassHolding[];
  }[];
  /** The vault for new coins. Absent: nobody looked there. Null: there is none. */
  newCoinVault?: NewCoins | null;
  /** The ETH leg: what would move, and what stays to pay for the move. */
  nativeRecoverableWei?: string;
  nativeReserveWei?: string;
  /** Labels whose balance could not be READ. Never conflate with "not held". */
  unreadable?: string[];
  error?: string;
}
export interface SweepRes {
  /** NULL when nothing moved. Typed nullable because it IS nullable — as a bare
   * string, tsc waved through a success block that rendered /tx/null. */
  txHash: string | null;
  to: string;
  smartAccount: string;
  explorer: string;
  balances: Balance[];
  /** Held, but refused to transfer. Non-empty means nothing was swept. */
  skipped?: { symbol: string; reason: string }[];
  unreadable?: string[];
  /** The ETH that went along: a number from the browser's own engine, its digits from a server. */
  nativeSweptWei?: bigint | string;
  error?: string;
}

const isKey = (v: string) => /^0x[0-9a-fA-F]{64}$/.test(v.trim());
/** Whose key this is, or null when it is none: 64 digits are not always one. */
const ownerOf = (key: string) => {
  try {
    return isKey(key) ? privateKeyToAccount(key.trim() as `0x${string}`) : null;
  } catch {
    return null;
  }
};
export const MAINNET = 4663;
export const TESTNET = 46630;
const NONE: readonly string[] = [];
const ONLY_HOME = "nothing was sent: the network fee is only paid to your own wallet, and this account has no ETH to pay it to another address.";
const ETH_UNREAD = "nothing was sent: the network fee is only paid to your own wallet, and the ETH in this account could not be read.";

export type RecoverOptions = Parameters<typeof useRecover>[0];

export function useRecover({
  wallet = "spot",
  initialOwnerKey = "",
  privyOwner: signedIn,
  /**
   * Injected ONLY so the flow test does not need a chain. Defaults to the real
   * engine, so every production render is unchanged.
   */
  planFn = planFromBrowser,
  server = null,
  session = null,
  byKey = false,
  alsoLook = NONE,
  ask = (words) => window.confirm(words),
}: {
  initialOwnerKey?: string;
  wallet?: GrantPurpose;
  /**
   * The signed-in embedded wallet, or null for a browser-key wallet.
   *
   * Null is the legacy path unchanged — every branch below falls back to the
   * pasted/stored key exactly as before, so this cannot alter recovery for a
   * wallet that has a key.
   */
  privyOwner: PrivyOwner | null;
  planFn?: typeof planFromBrowser;
  /**
   * The permission the server holds for this login, `account.status.grant`.
   * An email or X owner in a browser that saved nothing has no other way to
   * name their account. It is read here and never written into this browser.
   */
  server?: KnownAccount | null;
  /**
   * Who is signed in with us, `account.session`. With it, a permission saved
   * in this browser counts only when it is theirs (trustedSavedGrant).
   */
  session?: { hosted: boolean; address: string | null } | null;
  /**
   * "I have a recovery key": the one typed here says which account this is,
   * whoever is signed in and whatever is saved or stored.
   */
  byKey?: boolean;
  /** Coins to look for besides the known ones, by contract address. */
  alsoLook?: readonly string[];
  /**
   * The question before the press. It gets every line the owner has to read,
   * and only a yes sends. The browser's own box unless a drawing brings one.
   */
  ask?: (words: string) => boolean | Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const [ctx, setCtx] = useState<Ctx | null>(null);
  const [loadingCtx, setLoadingCtx] = useState(false);

  const [ownerKey, setOwnerKey] = useState(initialOwnerKey);
  const [chainId, setChainId] = useState<number>(MAINNET);
  const [plan, setPlan] = useState<PlanRes | null>(null);

  const [to, setTo] = useState("");
  const [busy, setBusy] = useState<null | "checking" | "sweeping">(null);
  const [result, setResult] = useState<SweepRes | null>(null);
  const [error, setError] = useState<string | null>(null);

  // ── WHOSE HAND SIGNS, AND FOR WHICH ACCOUNT ──────────────────────────────
  // The order is who-signs.ts's. The panel used to look only at what this
  // browser had saved, and told an owner in a new browser that it does not
  // hold their wallet, although the server names it.
  const login = session ? `${session.hosted} ${session.address ?? ""}` : null;
  /** Whether the permission saved in this browser is this login's own. Checked once per login; unknown until answered. */
  const [trust, setTrust] = useState<{ login: string; theirs: boolean } | null>(null);
  const savedKnown = login === null || trust?.login === login;
  useEffect(() => {
    if (!open || !session || login === null) return;
    let live = true;
    void trustedSavedGrant(loadGrant(wallet), session, window.location.origin).then((theirs) => {
      if (live) setTrust({ login, theirs });
    });
    return () => {
      live = false;
    };
    // `session` is a new object on every account read; `login` is what it says.
  }, [open, login, wallet]); // eslint-disable-line react-hooks/exhaustive-deps
  const savedHere = () => (login === null || (savedKnown && trust?.theirs) ? loadGrant(wallet) : null);
  const whose = (): Hand => byKey ? { hand: "key", account: null } :
    whoSigns({
      server, saved: savedHere(), signIn: signedIn?.account.address ?? null,
      session: privyEnabled() && !!session?.address,
    });
  const hand = open && savedKnown ? whose() : null;
  /** The sign-in, unless this account was made with a recovery key: then only that key can sign. */
  const privyOwner = hand?.hand === "key" ? null : signedIn;
  /** The recovery key this browser saved for that very account, once it is known to be theirs: nobody types it again. */
  const keyHere = (() => {
    const here = login !== null && hand?.hand === "key" ? savedHere() : null;
    return here?.smartAccount?.toLowerCase() === hand?.account?.smartAccount?.toLowerCase() ? here?.demoOwnerPrivateKey ?? "" : "";
  })();
  /** The wallet that was looked at. What was shown is what is sent. */
  const [looked, setLooked] = useState<BrowserWallet | null>(null);
  /** Nothing named this account: it was worked out from the sign-in, or from the key, so coins the owner added by hand may be missing. */
  const [workedOutFrom, setWorkedOutFrom] = useState<null | "sign-in" | "key">(null);
  /** A press failed, and the money may have gone all the same. Stays until somebody has looked again. */
  const [unsure, setUnsure] = useState(false);
  /** The account has no ETH, and sending costs a little: nothing can leave until some arrives. */
  const [needsGas, setNeedsGas] = useState(false);
  /** The house pays the fee, to these wallets of the owner's own; and the ETH the account had at that look. */
  const [fee, setFee] = useState<{ to: readonly string[]; wei: bigint; /** Nobody could read the ETH, or what a step costs: that is not "none". */ unread: boolean; /** Enough for a step of its own. */ enough: boolean } | null>(null);
  /** Why the house doesn't pay, where it has something to say about it. */
  const [feeNot, setFeeNot] = useState<FeeNot | null>(null);
  const feePaid = !!fee && fee.to.some((a) => a.toLowerCase() === normalizeAddr(to).toLowerCase()), ethUnread = !!fee?.unread, noEther = fee?.wei === 0n && !ethUnread;
  /** What costs ETH of its own stays. A speck of it is none, unless it goes to an address nobody pays for: there the account tries it as it always did. */
  const dry = !!fee && (ethUnread || noEther || (!fee.enough && (feePaid || !isAddr(to))));
  /** Every coin worth asking about: this account's own list, what the server names for it, and what was asked for here. */
  const coins = (account: string, chain: number, own?: readonly string[]) => {
    const same = server?.smartAccount?.toLowerCase() === account.toLowerCase() && (server.chainId ?? chain) === chain;
    const all = [...(own ?? []), ...((same && server.grantTokens) || []), ...alsoLook];
    const once = all.filter((a, i) => all.findIndex((b) => b.toLowerCase() === a.toLowerCase()) === i);
    return once.length ? once : own;
  };
  /** Where this account's vault for new coins is found. A Perps wallet has none. */
  const newCoinsOf = (account: string, chain: number) => (wallet === "spot" ? newCoinsAt(account, chain, [server, savedHere()]) : undefined);
  /**
   * ONE WITHDRAWAL AT A TIME, from the question until it is known how it ended.
   * The browser's own box stopped the page while it was open; a question drawn
   * on the page does not, so a second press asks nothing and sends nothing. A
   * no, or a send that failed, opens the way again. A send that went does not.
   */
  const going = useRef(false);
  async function answered(words: string): Promise<boolean> {
    if (going.current) return false;
    going.current = true;
    let yes = false;
    try {
      yes = await ask(words);
    } finally {
      if (!yes) going.current = false;
    }
    return yes;
  }

  /**
   * WHOSE MACHINE ANSWERS. A site for many holds no owner key and is never sent
   * one: there the browser does the work itself. An install of one's own is told
   * the key, once it is known to be one. It is one or the other for good, so
   * what was learned stays, also while the account is being read again.
   */
  const site = useRef<"many" | "own" | null>(null);
  if (ctx?.clientSide === true || session?.hosted === true) site.current = "many";
  else if (site.current === null && (session?.hosted === false || (ctx && !ctx.lost))) site.current = "own";

  /** The opening read. It carries nothing, and only an answer that says what is stored there counts as one. */
  async function readCtx(): Promise<Ctx> {
    let read: Ctx = { hasStoredKey: false, hasBundler: false, lost: true, error: "couldn't reach the recovery service" };
    try {
      const r = await fetch(walletUrl("/api/recover", wallet));
      const answer = (await r.json()) as Ctx | null;
      if (r.ok && typeof answer?.hasStoredKey === "boolean")
        read = byKey ? { hasStoredKey: false, hasBundler: answer.hasBundler, clientSide: answer.clientSide } : answer;
    } catch {
      /* nobody answered */
    }
    setCtx(read);
    return read;
  }

  /** Opens it, and reads again where the last read got no answer. */
  async function expand() {
    setOpen(true);
    if ((ctx && !ctx.lost) || loadingCtx) return;
    // A site for many stores no key and would only say so. It is known already, so nobody waits for it, or for a site that is down.
    if (site.current === "many") return setCtx({ hasStoredKey: false, hasBundler: false, clientSide: true });
    setLoadingCtx(true);
    await readCtx();
    setLoadingCtx(false);
  }

  /**
   * HOSTED: the server holds no owner key and says so. Do the work here.
   *
   * The panel used to fetch that refusal, drop it on the floor, and fall
   * through to a paste-a-key form whose button POSTed to a route that 403s
   * before it even parses the body. A user with money in the account saw an
   * empty form and one red line.
   */
  function browserWallet(): BrowserWallet | null {
    // A PRIVY-OWNED AGENT HAS NO KEY, AND ASKING FOR ONE STRANDS IT.
    //
    // Its owner is an embedded wallet whose key is never exported — the point of
    // it — so this form used to demand something that does not exist and the
    // account could not be recovered at all. `usePrivyOwner` hands back a viem
    // LocalAccount that signs without exposing anything, which is the same
    // signer minting already uses for this owner.
    if (privyOwner) {
      // THE ACCOUNT COMES FROM THE BROWSER'S OWN GRANT, not from `ctx`.
      //
      // Hosted, `/api/recover` returns `clientSide: true` and NO smartAccount —
      // the server holds no grant file by construction, which is the whole
      // reason this path exists. Reading it from `ctx` therefore yielded
      // undefined before a plan existed, `browserWallet()` returned null, and
      // the panel told a signed-in owner "this browser doesn't hold that
      // wallet" about their own agent. `loadGrant()` is where the hosted mint
      // actually put it.
      // AND FROM THE SERVER WHEN IT NAMES ONE FOR THIS SIGN-IN: a browser that
      // saved nothing, or saved another account, is not a reason to refuse.
      const saved = whose().account;
      const account = (smartAccount ?? saved?.smartAccount) as `0x${string}` | undefined;
      if (!account) return null;
      const chain = saved?.chainId ?? chainId;
      const here = savedHere();
      const own = here?.smartAccount?.toLowerCase() === account.toLowerCase() && (here.chainId ?? chain) === chain ? here.grantTokens : undefined;
      return {
        purpose: wallet,
        smartAccount: account,
        ownerAccount: privyOwner.account,
        chainId: chain,
        grantTokens: coins(account, chain, own),
        newCoinVault: newCoinsOf(account, chain),
      };
    }
    const key = ownerKey.trim() || keyHere;
    if (!isKey(key)) return null;
    // Prefer the stored wallet, so grantTokens (and therefore the sweep list)
    // comes from what the wall actually covers rather than the builtin floor.
    const saved = (() => {
      try {
        return listSavedWallets(wallet).find(
          (w) => (w.ownerKey ?? "").toLowerCase() === key.toLowerCase(),
        );
      } catch {
        return undefined;
      }
    })();
    if (!saved) {
      // Not saved here, but the server names the account it should open. The
      // engine refuses any key that opens another one.
      const theirs = !byKey || ownerOf(key)?.address.toLowerCase() === server?.owner?.toLowerCase();
      const named = (theirs ? server?.smartAccount : undefined) as `0x${string}` | undefined;
      if (!named) return null;
      const chain = server?.chainId ?? chainId;
      return { purpose: wallet, smartAccount: named, ownerKey: key as `0x${string}`, chainId: chain, grantTokens: coins(named, chain), newCoinVault: newCoinsOf(named, chain) };
    }
    return {
      purpose: wallet,
      smartAccount: saved.smartAccount,
      ownerKey: key as `0x${string}`,
      chainId: saved.chainId ?? chainId,
      grantTokens: coins(saved.smartAccount, saved.chainId ?? chainId, (saved as { grantTokens?: string[] }).grantTokens),
      newCoinVault: newCoinsOf(saved.smartAccount, saved.chainId ?? chainId),
    };
  }

  /** Nothing names the account, so it is the one this sign-in's wallet, or this key, owns. */
  async function workedOut(owner: LocalAccount, key?: `0x${string}`): Promise<BrowserWallet> {
    const { smartAccount: account } = await accountOfSigner(owner, chainId, wallet, key && "that key");
    return { purpose: wallet, smartAccount: account, ...(key ? { ownerKey: key } : { ownerAccount: owner }), chainId, grantTokens: coins(account, chainId), newCoinVault: newCoinsOf(account, chainId) };
  }

  async function checkInBrowser() {
    setError(null);
    const signIn = privyOwner && !whose().account && !ctx?.smartAccount ? privyOwner.account : null;
    let w = signIn ? null : browserWallet();
    const key = (ownerKey.trim() || keyHere) as `0x${string}`;
    const own = signIn ?? (w ? null : ownerOf(key));
    if (own) {
      setBusy("checking");
      try {
        w = await workedOut(own, signIn ? undefined : key);
      } catch (e) {
        setError(redact(e, key));
        setBusy(null);
        return;
      }
    }
    if (!w && ownerKey.trim()) {
      setError("that isn't a 32-byte owner key (0x + 64 hex chars).");
      setBusy(null);
      return;
    }
    if (!w) {
      setError(
        "this browser doesn't hold that wallet, so it can't withdraw here. Use `merrymen recover` on the machine with your key.",
      );
      setBusy(null);
      return;
    }
    setBusy("checking");
    try {
      const b = await planFn(w);
      setPlan({
        smartAccount: b.smartAccount,
        ownerAddress: b.ownerAddress,
        chainId: w.chainId,
        // TokenBalance already carries the display string as `amount`, and the
        // panel renders exactly that shape — so pass it through rather than
        // rebuilding it and losing `note` along the way.
        balances: b.balances,
        // THE CLASS BOOK, WHICH THIS DROPPED ON THE FLOOR.
        //
        // Restating a type is how you lose the parts of it you were not
        // thinking about — the note above `BrowserPlan` says exactly that about
        // `unreadable`, and then this object literal did it again to the class
        // vault. `as unknown as PlanRes` is why the compiler never said so.
        //
        // The consequence was silent and total: the engine reported the vault,
        // the disclosure knew how to render it, and the browser path threw the
        // data away in between — so a Privy owner recovering 1,063,408 DOGGOS
        // would have confirmed a sweep whose screen said "20.000000 USDG".
        classHoldings: b.classHoldings,
        classVault: b.classVault,
        // AND THE WHOLE BOOK. Carrying only the primary vault here is the same
        // defect the comment above describes, one version later.
        classVaults: b.classVaults,
        // And what lies in the vault for new coins, which the same press brings along.
        newCoinVault: newCoinsFound(b.newCoinVault),
        // THE ETH LEG. It moves on every recovery and was in neither
        // classHoldings nor balances, so the confirmation listed the tokens and
        // silently omitted it.
        nativeRecoverableWei: String(b.nativeRecoverableWei),
        nativeReserveWei: String(b.nativeReserveWei),
        // Same reason `unreadable` exists at all: absence and ignorance are
        // different facts, and the panel cannot tell them apart without this.
        unreadable: b.unreadable,
      } as unknown as PlanRes);
      setLooked(w);
      setWorkedOutFrom(signIn ? "sign-in" : own ? "key" : null);
      setNeedsGas(b.needsGas);
      setFee(b.feePaidTo?.length ? { to: b.feePaidTo, wei: b.gasWei, unread: b.unreadable.some((u) => u === "eth" || u === "gas price"), enough: b.nativeRecoverableWei > 0n } : null);
      setFeeNot(b.feeNot ?? null);
      setUnsure(false);
      // The one thing that stops a sweep dead, said BEFORE they press it.
      if (b.needsGas) {
        setError(
          `this account has no ETH, and a withdrawal is an on-chain operation it has to pay for. Send a little ETH to ${b.smartAccount} and try again — a few dollars is plenty.`,
        );
      }
    } catch (e) {
      setError(redact(e, w.ownerKey));
    }
    setBusy(null);
  }

  /** `own`: the fee was not paid for after all, and the owner says to take it from the account's ETH. That is another paper, and it is read back again. */
  async function sweepInBrowser(own = false) {
    setError(null);
    if (own) setFee(null);
    // Nobody sends what nobody has looked at.
    if (!known) return setError("check what's in it first.");
    if (!isAddr(to)) {
      setError("enter a valid destination address (0x + 40 hex).");
      return;
    }
    if (fee && !own && !feePaid && (noEther || ethUnread)) return setError(ethUnread ? ETH_UNREAD : ONLY_HOME);
    // The wallet that was looked at, signed for by whoever is signed in now.
    const w = looked && (looked.ownerKey || privyOwner)
      ? { ...looked, ...(looked.ownerKey ? {} : { ownerAccount: privyOwner!.account }) }
      : browserWallet();
    if (!w) {
      setError("this browser doesn't hold that wallet.");
      return;
    }
    /**
     * THE CLASS VAULT GOES IN THE CONFIRMATION, because it goes in the sweep.
     *
     * This listed `balances` alone — the SMART ACCOUNT's tokens — while the
     * operation beneath it also empties the class vault, whose contents are
     * usually the largest thing an owner is moving. The panel body shows them
     * under "Held in a separate contract"; the dialog that actually takes the
     * decision did not, so the last thing anyone read before signing named a
     * strict subset of what they were signing for.
     *
     * The server path (`sweep`, below) already lists both. Two confirmations
     * for one operation must not disclose different things, and the one that
     * disclosed less was the one hosted owners actually use.
     *
     * Class holdings come FIRST, matching the server path and the order of
     * operations: the vault is emptied into the account, then the one for new
     * coins, then everything moves.
     */
    const list =
      [
        ...classHoldings.map((h) => `${h.amount} ${h.symbol}`),
        ...newCoins.map((h) => `${h.amount} ${h.symbol}`),
        ...balances.map((b) => `${b.amount} ${b.symbol}`),
      ].join(", ") || "the balance";
    // SAID BEFORE THE PRESS, not discovered after. One approval covers one
    // vault, so a balance in the other is real, visible on this screen, and not
    // moving this time — and a confirmation that stayed silent about that would
    // be the "names less than it moves" defect inverted.
    const alsoHeld = otherVaults
      .flatMap((v) => v.holdings.map((h) => `${h.amount} ${h.symbol}`))
      .join(", ");
    if (
      !(await answered(
        `Sweep ${list} to ${normalizeAddr(to)}?\n\nThis is real and irreversible. ${housePays && !own ? "Merrymen pays the network fee." : "The account keeps a little ETH to pay for gas."}` +
          (needEther.length ? `\n\nNOT in this sweep: ${needEther.map((h) => `${h.amount} ${h.symbol}`).join(", ")}. ${ethUnread ? "Nobody could read whether the account has ETH to pay for moving it." : "The account has not enough ETH to pay for moving it."}` : "") +
          (alsoHeld
            ? `\n\nNOT in this sweep: ${alsoHeld}, held in another of your class vaults. Run this again afterwards to move it.`
            : ""),
      ))
    ) {
      return;
    }
    setBusy("sweeping");
    try {
      // WHAT WAS DISCLOSED IS WHAT IS ATTEMPTED. The engine re-plans
      // internally; handing it the class leg from the plan the owner just
      // approved is what stops the two diverging. Identity only — the engine
      // re-reads the vault balance before signing — and its failure is fatal
      // rather than a skipped line, so the account sweep cannot proceed
      // without the holding the confirmation named.
      const approvedClass =
        classVault && classHoldings.length > 0
          ? {
              vault: classVault as `0x${string}`,
              tokens: classHoldings.map((h) => h.token as `0x${string}`),
            }
          : undefined;
      leaveOut(smartAccount, normalizeAddr(to));
      const r = await sweepFromBrowser(withShown(w, newCoins), normalizeAddr(to) as `0x${string}`, approvedClass, balances.map((b) => b.symbol), feePaid && !own);
      forgetOut(smartAccount);
      setResult(withUnlooked(r as unknown as SweepRes, newCoinVault));
    } catch (e) {
      setError(redact(e, w.ownerKey));
      if (mayHaveGone(e)) setUnsure(true);
      else forgetOut(smartAccount);
      going.current = false;
    }
    setBusy(null);
  }

  /** What one's own install was told for the look. What was shown is what is sent. */
  const told = useRef<{ ownerKey: string; chainId: number } | null>(null);
  async function checkPasted() {
    setError(null);
    // Nobody has said yet what this server is. Ask that again, without the key, before anything carries one.
    if (site.current !== "own" || ctx?.lost) {
      setBusy("checking");
      const now = await readCtx();
      if (now.clientSide || site.current === "many") return checkInBrowser();
      const unknown = now.lost && site.current !== "own";
      if (unknown) setError("couldn't reach the recovery service.");
      // Its own look at the key it holds is the answer.
      if (unknown || now.hasStoredKey) return setBusy(null);
    }
    if (!isKey(ownerKey)) {
      setError("that isn't a 32-byte owner key (0x + 64 hex chars).");
      setBusy(null);
      return;
    }
    setBusy("checking");
    const what = { ownerKey: ownerKey.trim(), chainId };
    try {
      const r = await fetch(walletUrl("/api/recover", wallet), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "plan", ...what }),
      });
      const j = (await r.json()) as PlanRes;
      if (!r.ok || j.error) setError(j.error ?? "couldn't read that wallet.");
      else {
        told.current = what;
        setPlan(j);
        setUnsure(false);
      }
    } catch {
      setError("couldn't reach the recovery service.");
    }
    setBusy(null);
  }

  // HOSTED: the server told us it cannot sweep. Do it here instead of showing
  // its refusal as though the user had done something wrong.
  const clientSide = site.current === "many";

  // Balances/addresses come from the pasted-key plan if present, else the GET ctx.
  const looksAt = plan?.balances ?? ctx?.balances ?? [];
  // MONEY THE ACCOUNT DOES NOT HOLD. A class position sits in a separate
  // PonsClassVault contract, so it is in no `balances` entry — and this panel
  // never mentioned the vault at all. The engine has always swept it
  // (recover.ts:591-638); the screen simply did not say so, which on a
  // withdrawal confirmation is the difference between consent and a surprise.
  const inClass = plan?.classHoldings ?? ctx?.classHoldings ?? [], classHoldings = dry ? [] : inClass;
  const classVault = plan?.classVault ?? ctx?.classVault ?? null;
  /**
   * Every vault, falling back to the primary one for a server that predates it.
   *
   * ONE APPROVAL COVERS ONE VAULT, deliberately: `recoverFunds` sends one
   * operation per vault because the batch is atomic, and the approved intent is
   * what pins that operation's identity. So a second vault holding something is
   * DISCLOSED and then needs its own run, which the confirmation says out loud
   * — the alternative is a screen that names money this press will not move.
   */
  const classVaults =
    plan?.classVaults ??
    ctx?.classVaults ??
    (classVault ? [{ vault: classVault, version: null, note: null, holdings: inClass }] : []);
  const otherVaults = classVaults.filter(
    (v) => v.holdings.length > 0 && v.vault.toLowerCase() !== (classVault ?? "").toLowerCase(),
  );
  /** The vault for new coins, as this look found it. Undefined: nobody looked there, and that is not "nothing is there". */
  const newVault = plan ? plan.newCoinVault : ctx?.newCoinVault, newCoinVault = dry && newVault ? { ...newVault, holdings: [] } : newVault;
  /** What lies in it, and leaves with this press. */
  const newCoins = newCoinVault?.holdings ?? [];
  const smartAccount = plan?.smartAccount ?? ctx?.smartAccount;
  const explorer = plan?.explorer ?? ctx?.explorer;
  const activeChain = plan?.chainId ?? ctx?.chainId ?? chainId;
  // WHOSE FEE NOBODY PAYS. The house pays for the coins every withdrawal knows, and only for the last step. Everything
  // else goes with the account's own ETH, and stays where there is not enough of it (worker recover.ts, `sponsor`).
  const stuck = (b: Balance) => dry && !paidCoin(activeChain)(b.address);
  const balances = looksAt.filter((b) => !stuck(b));
  const needEther: Balance[] = [...looksAt.filter(stuck), ...(dry ? [...inClass, ...(newVault?.holdings ?? [])].map((h) => ({ symbol: h.symbol, amount: h.amount, address: h.token })) : [])];
  /** All of it goes in the one step that is paid for. */
  const housePays = feePaid && classHoldings.length === 0 && newCoins.length === 0 && balances.length > 0 && balances.every((b) => paidCoin(activeChain)(b.address));
  // CAN THIS WITHDRAWAL BE SUBMITTED AT ALL?
  //
  // Hosted, the answer is always yes: the relay holds the house bundler key, and
  // that is the entire reason it exists. `ctx.hasBundler` describes the SERVER’s
  // own key, which hosted is deliberately absent — so reading it alone told a
  // hosted owner to add a Pimlico key in settings, a field the hosted settings
  // route silently strips, and then disabled the button so they could not proceed
  // even if they ignored the advice. A dead end dressed as an instruction.
  const canSubmit = clientSide || (ctx?.hasBundler ?? false);
  // Do we know what's in the account yet? (stored-key ctx, or a checked paste.)
  const known = !!(plan || (ctx?.hasStoredKey && ctx));
  // "Empty" is a CLAIM, and it may only be made when everything was actually
  // read. Saying an account is empty because an RPC blinked is how somebody
  // concludes their money is gone.
  // A look that failed altogether read nothing at all.
  const unreadable = (ctx?.unreadable ?? plan?.unreadable ?? (ctx?.hasStoredKey && ctx.error && !plan ? ["the account"] : [])) as string[];
  /**
   * The ETH leg, formatted once for both the dialog and the screen.
   *
   * Null when there is nothing recoverable OR the gas price could not be read —
   * and those are deliberately the same answer HERE, because in both cases the
   * honest disclosure is to say nothing about ETH rather than to promise a
   * figure. `unreadable` already carries "gas price" when it was the latter.
   */
  const ethLeg = (() => {
    const raw = plan?.nativeRecoverableWei;
    if (raw === undefined) return null;
    const fmt = (v: bigint) => (Number(v) / 1e18).toFixed(9);
    // Nothing has to stay for a fee that somebody else pays, unless it is to fetch something later.
    if (housePays && needEther.length === 0) return fee!.wei >= 1_000_000_000n ? { recoverable: fmt(fee.wei), reserve: "0" } : null;
    const wei = BigInt(raw);
    if (wei <= 0n) return null;
    return { recoverable: fmt(wei), reserve: fmt(BigInt(plan?.nativeReserveWei ?? "0")) };
  })();

  // A vault holding is something to recover, so it cannot be "empty" either.
  const nothing = balances.length === 0 && classHoldings.length === 0 && newCoins.length === 0;
  const empty = known && nothing && unreadable.length === 0;
  // The ETH of an account may leave although nobody could look into its vault for new coins. The page says so beside it.
  const blind = known && nothing && unreadable.length > 0 && !(ethLeg && unreadable.every(ofNewCoins));

  async function sweep() {
    setError(null);
    // Nobody sends what nobody has looked at.
    if (!known) return setError("check what's in it first.");
    if (!isAddr(to)) {
      setError("enter a valid destination address (0x + 40 hex).");
      return;
    }
    // GROUPED BY CUSTODY, not flattened. The vault is emptied by a first
    // operation and the account by a second; one comma-separated list cannot
    // show an owner that a whole contract is being drained.
    const lines: string[] = [];
    if (classHoldings.length) {
      lines.push("CLASS VAULT" + (classVault ? ` ${classVault}` : ""));
      for (const h of classHoldings) lines.push(`  ${h.amount} ${h.symbol}`);
      lines.push("");
    }
    if (newCoins.length) {
      lines.push("VAULT FOR NEW COINS" + (newCoinVault?.vault ? ` ${newCoinVault.vault}` : ""));
      for (const h of newCoins) lines.push(`  ${h.amount} ${h.symbol}`);
      lines.push("");
    }
    if (balances.length) {
      lines.push(`SMART ACCOUNT ${smartAccount ?? ""}`.trimEnd());
      for (const b of balances) lines.push(`  ${b.amount} ${b.symbol}`);
      lines.push("");
    }
    // NATIVE ETH, which moves on every recovery and was in neither list above.
    // Derived from the engine's own `nativeSweep`, not recomputed here — so the
    // number the owner agrees to and the number the sweep sends come from one
    // rule. "approximately" because the gas price is read again at execution.
    if (ethLeg) {
      lines.push(
        "NATIVE ETH",
        `  approximately ${ethLeg.recoverable} ETH recoverable`,
        `  reserve remaining on the account approximately ${ethLeg.reserve} ETH`,
        "",
      );
    }
    lines.push("DESTINATION", `  ${normalizeAddr(to)}`);
    if (
      !(await answered(
        `Sweep:\n\n${lines.join("\n")}\n\nThis is real and irreversible. The account keeps a little ETH to pay for gas.`,
      ))
    ) {
      return;
    }
    // The key goes along with what it opened, so whose machine this is counts here once more. And without the key the server
    // would empty the wallet it stores itself, which is not the one that was looked at.
    if (plan && (site.current !== "own" || !told.current)) {
      going.current = false;
      setError("nothing was sent. Check what's in it again first.");
      return;
    }
    setBusy("sweeping");
    try {
      const body = { mode: "sweep", to: normalizeAddr(to), ...(plan ? told.current : {}), shown: balances.map((b) => b.symbol), ...(newCoins.length ? { newCoins: newCoins.map((h) => h.token) } : {}) };
      leaveOut(smartAccount, normalizeAddr(to));
      const r = await fetch(walletUrl("/api/recover", wallet), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = (await r.json()) as SweepRes;
      if (!r.ok || j.error) {
        setError(j.error ?? "recovery failed.");
        if (mayHaveGone(j.error)) setUnsure(true);
        else forgetOut(smartAccount);
        going.current = false;
      } else {
        forgetOut(smartAccount);
        setResult(withUnlooked(j, newCoinVault));
      }
    } catch {
      setError("couldn't reach the recovery service.");
      setUnsure(true);
      going.current = false;
    }
    setBusy(null);
  }

  /** Where this chain can be looked at. What the browser itself plans and sends carries no `explorer`. */
  const chainExplorer = (() => {
    try {
      return explorer ?? explorerFor(activeChain);
    } catch {
      return null; // a chain this build does not know: no link, and the way out stays open
    }
  })();

  /** What a screen draws, in the order the old one asked. */
  const phase: "closed" | "reading" | "result" | "form" =
    !open ? "closed" : loadingCtx || !savedKnown ? "reading" : result ? "result" : "form";

  // ── The presses the old drawing wrote inline, and when each button is dead ─
  // The same conditions the old drawing writes on its buttons;
  // useRecover.test.ts holds the two together.
  const check = () => void (clientSide ? checkInBrowser() : checkPasted());
  const recover = () => void (clientSide ? sweepInBrowser() : sweep());
  /** The fee was not paid for: the same once more, out of the account's own ETH. Where the look found too little of that, it left things out for it, so it looks again first. */
  const recoverOwn = () => (fee?.enough ? void sweepInBrowser(true) : check());
  const checkBlocked = busy !== null;
  const recoverBlocked = busy !== null || !canSubmit || !isAddr(to);
  const fromSignIn = workedOutFrom === "sign-in", fromKey = workedOutFrom === "key";
  /** Something is typed, and it is not an address yet. */
  const addressUnfinished = to.trim().length > 0 && !isAddr(to);

  // ── What a new drawing must not work out for itself ─────────────────────────
  /** The opening read failed, in its own words, and nobody has looked since. What was not read is not empty: say this, claim nothing. `expand` asks again. */
  const openError = ctx?.error && !clientSide && !plan ? ctx.error : null;
  /** Nothing is looked at, and no key is asked for, before somebody has said what this server is and what it stores. */
  const shut = !clientSide && !!ctx?.lost;
  /** Where the browser does the work, the key saved here is used. An install of one's own does it itself, and is told the key. */
  const keySavedHere = clientSide && keyHere !== "";
  /** Draw the key box: only a recovery key can open this account, and there is none to use. */
  const askForKey = phase === "form" && !shut && !plan && !ctx?.hasStoredKey && hand?.hand === "key" && !keySavedHere;
  /** There is somebody to look with, so a look, or another one, may start. It signs nothing. */
  const canLook = phase === "form" && !shut && (clientSide && hand?.hand === "sign-in" || hand?.hand === "key" && (keySavedHere || isKey(ownerKey)));

  return {
    phase, open, ctx, loadingCtx, ownerKey, setOwnerKey, chainId, setChainId, plan, to, setTo, busy, result, error,
    expand, checkInBrowser, sweepInBrowser, checkPasted, sweep, clientSide, balances, classHoldings, classVault,
    classVaults, otherVaults, newCoinVault, newCoins, smartAccount, explorer, activeChain, canSubmit, known, unreadable, ethLeg, empty, blind,
    check, recover, checkBlocked, recoverBlocked, addressUnfinished, hand, privyOwner,
    keySavedHere, fromSignIn, fromKey, unsure, needsGas, feePaidTo: fee?.to ?? null, feeNot, feePaid, housePays, noEther, ethUnread, needEther, recoverOwn, chainExplorer, openError, askForKey, canLook,
  };
}
