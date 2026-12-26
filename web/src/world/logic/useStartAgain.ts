"use client";

/**
 * STARTING AGAIN AFTER A STOP: one press, and two ways behind it.
 *
 * - This browser holds the agent's permission. The press is a full page load
 *   of /grant#resign, the one place that renews one. It signs nothing here.
 * - Nothing is saved here. One number, one yes, and `create(false, true)` signs
 *   (useCreate.ts goLive). It refuses anybody with a saved permission, so the
 *   look for one comes first, here as there.
 *
 * WHO THEY WERE IS READ FIRST. create() writes a name and a way of trading into
 * the settings, and what it starts out with is a newcomer's. A stopped agent
 * has both on file: they are read, and until they are there is no press.
 *
 * Call it in the hill or the place that shows a stopped agent, above anything
 * that animates, and keep it there while `phase` is "signing".
 */
import { useEffect, useRef, useState } from "react";
import { SETTINGS_DEFAULTS } from "@merrymen/core";
import { CAP_FIELD, parseAmount } from "@/lib/parse-amount";
import type { Grant } from "@/lib/session";
import type { AccountState } from "@/terminal/account-state";
import { requestJson } from "@/terminal/request-json";
import { useCreate } from "./useCreate";
import { knownAccount } from "./who-signs";

export type StartAgainPhase = "none" | "checking" | "unread" | "renew" | "connect" | "number" | "signing" | "not-stored" | "signed";
export type StartAgain = ReturnType<typeof useStartAgain>;

export const RENEW = "/grant#resign";

/** From /grant itself, setting the address would only move the hash, and the page there still holds what it read before the stop. */
export function fullLoad(href: string, at: Pick<Location, "href" | "pathname" | "search" | "reload"> = window.location) {
  const to = new URL(href, at.href);
  const onlyTheHash = to.pathname === at.pathname && to.search === at.search;
  at.href = href;
  if (onlyTheHash) at.reload();
}

interface Kept { owner?: string | null; values?: { agentName?: string; strategy?: string; assetMode?: "all" | "stocks" | "crypto"; basketSymbols?: string[] } }

export function useStartAgain({ account, accountFailed = false, refreshAccount, open = fullLoad }: {
  account: AccountState | null;
  /** The account could not be read. */
  accountFailed?: boolean;
  refreshAccount: () => void;
  open?: (href: string) => void;
}) {
  const make = useCreate({ account, accountFailed, onRefresh: refreshAccount, onBack: () => {}, onDone: () => {} });
  const { setName, setStrategy, setAssetMode, setBasket } = make;
  const [tries, setTries] = useState(0);
  /** What the settings say they were, and whose settings those are. */
  const [kept, setKept] = useState<{ of: string; read: boolean } | null>(null);
  const pressed = useRef(false);
  const stood = useRef<{ of: string; phase: StartAgainPhase; saved: Grant["caps"] | undefined } | null>(null);
  const session = account?.session;
  const login = session ? (session.hosted ? session.address?.toLowerCase() ?? null : "self-hosted") : null;
  const known = login && kept?.of === login ? kept : null;
  // Once per login: every look at the account searches this browser again, and a second read would undo what was typed since.
  const wanted = make.phase === "ready" && !account?.status.exists && !make.grant && !known?.read;

  useEffect(() => {
    if (!wanted || !login) return;
    let here = true;
    setKept(null);
    void requestJson<Kept>("/api/settings").then(({ owner, values }) => {
      if (!here) return;
      if (!values || (login !== "self-hosted" && owner?.toLowerCase() !== login)) throw new Error("somebody else's settings");
      if (values.agentName?.trim()) setName(values.agentName.trim());
      // None chosen is the worker's own default, never a newcomer's first choice.
      setStrategy(values.strategy || SETTINGS_DEFAULTS.strategy);
      if (values.assetMode) setAssetMode(values.assetMode);
      if (values.basketSymbols?.length) setBasket(values.basketSymbols);
      setKept({ of: login, read: true });
    }).catch(() => { if (here) setKept({ of: login, read: false }); });
    return () => { here = false; };
  }, [wanted, login, tries, setName, setStrategy, setAssetMode, setBasket]);

  const found = ((): StartAgainPhase => {
    if (make.busy) return "signing";
    if (pressed.current && make.grant) return make.armed ? "signed" : "not-stored";
    if (account?.status.exists) return "none";
    switch (make.phase) {
      case "resume": return "renew";
      // Until this browser was searched, nobody can say that a sign-in is what is missing.
      case "no-signer": return make.recovery ? "connect" : "checking";
      case "loading": case "checking": return "checking";
      case "failed": case "check-failed": return "unread";
      case "ready": return !known ? "checking" : known.read ? "number" : "unread";
      default: return "none";
    }
  })();

  // THE HILL DOES NOT BLINK. Every look at the account searches this browser again; until that search is back, what it
  // found for this login a moment ago stands. create() makes its own search right before it signs.
  const again = found === "checking" && !make.recovery && stood.current?.of === login ? stood.current : null;
  const phase = again?.phase ?? found, saved = again ? again.saved : make.recovery?.grant?.caps;
  if (login && (found === "renew" || found === "number" || found === "connect")) stood.current = { of: login, phase: found, saved };

  // What is signed anew is for the account this sign-in owns. Where the agent had another one, its money does not come along.
  const last = account && !account.status.exists && phase !== "renew" ? knownAccount(account) : null;
  const signer = (session?.hosted ? session.address : make.privyOwner?.account.address)?.toLowerCase();

  // Signed and stored: ask now, so nobody waits for the next look at the account.
  useEffect(() => { if (make.armed && pressed.current) refreshAccount(); }, [make.armed]); // eslint-disable-line react-hooks/exhaustive-deps

  const once = parseAmount(make.trade, CAP_FIELD), daily = parseAmount(make.day, CAP_FIELD);
  const typed = once.ok && daily.ok && once.value <= daily.value ? { perTradeUsdg: once.value, dailyUsdg: daily.value } : null;

  return {
    phase,
    /** For the bow's words: the old numbers where they are renewed, else what is about to be signed; null while that is not two good amounts. */
    limits: phase === "renew" ? (saved ? { perTradeUsdg: saved.perTradeUsdg, dailyUsdg: saved.dailyUsdg } : null) : typed,
    startAgain: () => {
      if (phase === "renew") open(RENEW);
      else if (phase === "number") { pressed.current = true; make.goLive(); }
    },
    /** The account the agent had, where this sign-in does not open it: say so before the bow. Null too when nobody could name one. */
    oldAccount: last?.owner && signer && last.owner.toLowerCase() !== signer ? last : null,
    /** It is the account the agent had that starts again. False too when nobody could name the old one: then say what a recovery key would mean. */
    sameAccount: !!signer && last?.owner?.toLowerCase() === signer,
    readAgain: () => { refreshAccount(); setTries((n) => n + 1); },
    /** Signed, but the service did not take it: hands the same permission over again. */
    retry: make.retryActivation,
    name: make.name, setName, strategy: make.strategy, basket: make.basket, trade: make.trade, setTrade: make.setTrade, day: make.day, setDay: make.setDay,
    circleShort: make.circleShort, energyShort: make.energyShort, tier: make.tier, status: make.status, error: make.error, grant: make.grant,
  };
}
