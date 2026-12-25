"use client";
/**
 * TELL YOUR AGENT HOW TO WORK, AND APPROVE WHAT THAT CHANGES, WITHOUT ITS DRAWING.
 *
 * Moved word for word out of the old box at the top of the settings.
 *
 * Asked for by an owner: "a user should be able to tell their agent how they
 * want it to work and it converts that into settings then just asks for a
 * button's approval". This is the top of the Settings page doing exactly that,
 * for every setting the page has, and the landing spot for the "Review &
 * approve" button the agent sends from Telegram (or proposes in Chat) when a
 * change is one only the dashboard may make.
 *
 * TWO WAYS IN, ONE PANEL:
 *   - typed here: read in the browser by packages/core's catalog
 *     (understandSettingsText), no model and no network until Approve;
 *   - a link (?propose=…): the agent's proposal, decoded and re-validated
 *     against the same catalog.
 *
 * A LINK IS A SUGGESTION, NEVER AN INSTRUCTION. It is unsigned — a worker has
 * no secret the web shares — so anyone could write one. Nothing changes until
 * the owner, signed in, reads the diff and taps Approve; real-money and safety
 * changes carry their warning; secrets are never carried at all. Approve calls
 * the same PUT /api/settings the Save button does, with only these keys, bound
 * to this owner, so every bound the route enforces still applies.
 */
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { LiveHold } from "@/lib/live-trading-words";
import {
  PROPOSAL_PARAM,
  buildProposal,
  catalogEntry,
  decodeProposalLink,
  formatCatalogValue,
  understandSettingsText,
  type Proposal,
} from "@merrymen/core";
import { inTheApp } from "../../../../worker/src/setting-places";
import { leftOutOf } from "./settings-save";

export interface SettingsProposalProps {
  /** The saved values, as GET /api/settings returned them. */
  values: Readonly<Record<string, unknown>>;
  /** The defaults, so a never-saved setting reads as what it really is. */
  defaults: Readonly<Record<string, unknown>>;
  /** The account the page was loaded for; sent with the save so it binds to them. */
  owner: string | null;
  /** Tickers a basket may name. */
  symbols: readonly string[];
  hosted: boolean;
  /** What Merrymen itself holds back for this agent (live-trading-words.ts): the first line may then not say plainly that real money is on. */
  liveHold?: LiveHold;
  /**
   * Whether this deployment runs Fomo research (/api/auth/session `fomo`).
   * False: the Fomo switches are left out of any proposal, as the save would
   * ignore them. Null or absent (not known yet): nothing is left out.
   */
  fomo?: boolean | null;
  /** After a successful approval, so the page can re-read what is saved. */
  onApplied: () => void;
}

/** A proposal's changes without the Fomo switches, where the deployment does not run Fomo. */
function withoutFomoWhereOff<T extends { key: string }>(changes: readonly T[], fomo: boolean | null | undefined): T[] {
  return fomo === false ? changes.filter((c) => !/^fomo/.test(c.key)) : [...changes];
}

export const EXAMPLES = ["each buy $20, stop loss 8%", "be more careful", "only trade stocks", "message me once an hour", "hunt memecoins"];

const shown = (key: string, v: unknown) => {
  const e = catalogEntry(key);
  return e ? formatCatalogValue(e, v) : String(v ?? "not set");
};

/**
 * WHAT THE AGENT IS DOING, IN FIVE LINES.
 *
 * The page below has every dial; most owners want to know a handful of things
 * — is this real money, what does it buy, how much at a time, when does it
 * sell — and had to read a long form to find them. Every value is rendered by
 * the catalog's own formatter, the same words the chat uses.
 */
export function glanceLines(v: Readonly<Record<string, unknown>>, hold: LiveHold = null): string[] {
  // Held back, it does not practise either.
  const meanwhile = hold === "orders-held" ? " — Merrymen is holding its orders back for now" : v.paperTradingEnabled ? " — practising with simulated cash" : "";
  const money = !v.liveTradingEnabled
    ? `Real money: off${meanwhile}`
    : hold === "not-open"
      ? `Real money: not open for this agent yet${meanwhile}`
      : hold === "orders-held"
        ? `Real money: on hold${meanwhile}`
        : hold === "sells-only"
          ? "Real money: on, selling only for now"
          : "Real money: on";
  const buys = v.assetMode === "stocks" ? "stocks only" : v.assetMode === "crypto" ? "crypto only" : "stocks and crypto";
  return [
    money,
    `Strategy: ${shown("strategy", v.strategy)} · buys ${buys}`,
    `Each buy: ${shown("buyPerTickUsdg", v.buyPerTickUsdg)} · stop loss: ${shown("strategistStopLossBps", v.strategistStopLossBps)} · take profit: ${shown("takeProfitBps", v.takeProfitBps)}`,
    `Launchpad buying: ${v.classSnipeEnabled && Number(v.classPerEntryUsdg) > 0 ? "on" : "off"} · new-coin scanning: ${shown("discoveryEnabled", v.discoveryEnabled)}`,
    `Telegram trade messages: ${Number(v.telegramNotifyEveryMin) > 0 ? `one summary every ${v.telegramNotifyEveryMin} min` : "one per trade"}`,
  ];
}

export type TellHim = ReturnType<typeof useTellHim>;

export function useTellHim(props: SettingsProposalProps) {
  const current = useMemo(() => ({ ...props.defaults, ...props.values }), [props.defaults, props.values]);
  const [text, setText] = useState("");
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [fromLink, setFromLink] = useState(false);
  const [status, setStatus] = useState<"idle" | "applying" | "applied">("idle");
  const [error, setError] = useState<string | null>(null);
  const [applied, setApplied] = useState<string[]>([]);

  // THE AGENT'S LINK, ONCE, after the saved values are in hand: a diff against
  // defaults would show changes that are not changes. And once the page knows
  // whether this deployment runs Fomo (`fomo` null is not yet known): read
  // before that, a link's Fomo switches would be shown for approval where
  // they do nothing.
  const linkRead = useRef(false);
  useEffect(() => {
    if (linkRead.current || props.fomo === null) return;
    linkRead.current = true;
    let param: string | null = null;
    try {
      param = new URLSearchParams(window.location.search).get(PROPOSAL_PARAM);
    } catch {
      return;
    }
    if (!param) return;
    const changes = withoutFomoWhereOff(decodeProposalLink(param), props.fomo);
    setFromLink(true);
    setProposal(inTheApp(buildProposal(changes, current, { symbols: props.symbols, hosted: props.hosted })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.fomo]);

  const understand = () => {
    setError(null);
    setStatus("idle");
    setApplied([]);
    setFromLink(false);
    setProposal(inTheApp(buildProposal(withoutFomoWhereOff(understandSettingsText(text), props.fomo), current, { symbols: props.symbols, hosted: props.hosted })));
  };

  const clearLink = () => {
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has(PROPOSAL_PARAM)) {
        url.searchParams.delete(PROPOSAL_PARAM);
        window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
      }
    } catch {
      /* nothing to clear */
    }
  };

  const dismiss = () => {
    setProposal(null);
    setError(null);
    clearLink();
  };

  const approve = async () => {
    if (!proposal?.rows.length) return;
    setStatus("applying");
    setError(null);
    const body: Record<string, unknown> = Object.fromEntries(proposal.rows.map((r) => [r.key, r.after]));
    if (props.owner) body.owner = props.owner;
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; errors?: string[]; error?: string; ignored?: string[] };
      if (!res.ok || !j.ok) {
        setStatus("idle");
        setError(j.errors?.join(" ") || j.error || "Nothing was saved. Try again, or change it below.");
        return;
      }
      const ignored = new Set(j.ignored ?? []);
      // What the server left out was not saved, and is said. Nothing taken at all is a refusal: the card stays.
      setError(leftOutOf(j.ignored, Object.fromEntries(proposal.rows.map((r) => [r.key, r.after]))));
      if (proposal.rows.every((r) => ignored.has(r.key))) { setStatus("idle"); return; }
      setApplied(proposal.rows.filter((r) => !ignored.has(r.key)).map((r) => `${r.label}: ${r.afterText}`));
      setStatus("applied");
      setProposal(null);
      clearLink();
      props.onApplied();
    } catch {
      setStatus("idle");
      setError("Couldn't reach the server — nothing was saved.");
    }
  };

  const rows = proposal?.rows ?? [];
  const refused = proposal?.refused ?? [];
  const nothing = proposal !== null && !rows.length && !refused.length;
  /** There is something to decide: the changes, or what was left out of them and why. */
  const proposed = proposal !== null && (rows.length > 0 || refused.length > 0);
  const saved = status === "applied" && applied.length > 0;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    understand();
  };

  return {
    current, glance: glanceLines(current, props.liveHold), text, setText, submit, understand, proposal, proposed, rows, refused, fromLink, nothing,
    status, error, applied, saved, approve, dismiss,
  };
}
