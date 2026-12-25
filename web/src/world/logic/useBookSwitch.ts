"use client";
/**
 * THE OWNER'S SWITCH FOR THE PUBLIC BOOK.
 *
 * THIS IS THE CONSENT, so it names everything the flag publishes — every
 * reader of `publicBook`, not only this page's figures: trade sizes and dollar
 * P&L (this page, and the feed), what the agent holds and how much (this page's
 * Positions), and its name as a holder on the page of every token it holds
 * (read-token.ts). It used to say only "trade sizes and dollar P&L" and that
 * "percentages are public either way", which undersold the holdings on the one
 * control that decides them.
 *
 * Off by default and off until the owner says otherwise. What it shows is what
 * the SERVER last read, moved only after a save the server confirmed; a save
 * that failed, or that an older server silently dropped, says so here instead
 * of leaving a switch that moved over a page that did not.
 */
import { useEffect, useState } from "react";
import { saveBook } from "@/terminal/profile-view";
import { useOneOwner } from "./settings-save";

/** The full sentence beside the switch, for either way it stands. */
export const bookWords = (shown: boolean): string =>
  shown
    ? "Anyone can see this agent's trade sizes and dollar P&L, what it holds and how much, and its name as a holder on the token pages of what it holds. Its return and the percentage on each trade are public either way."
    : "Its return and the percentage on each trade are public. Turn this on to also publish its trade sizes and dollar P&L, what it holds and how much, and its name as a holder on the token pages of what it holds.";
export const BOOK_LABEL = "Publish this agent's book: its trade sizes and dollar P&L, what it holds and how much, and its name as a holder on token pages";

export function useBookSwitch({ on, onChanged, owner }: {
  on: boolean;
  onChanged?: () => void;
  /** The login this was drawn for (session.address): the save is for them and nobody else. Null on somebody's own machine. */
  owner: string | null;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<boolean | null>(null);
  const stillHere = useOneOwner(owner, () => { setSaving(false); setError(""); setSaved(null); });
  // Once the page's own read agrees with the save, the read is the truth again.
  useEffect(() => { if (saved === on) setSaved(null); }, [on, saved]);
  const shown = saved ?? on;
  const change = async (next: boolean) => {
    if (saving) return;
    setSaving(true);
    setError("");
    const r = await saveBook(next, owner);
    if (!stillHere(owner)) return;
    setSaving(false);
    if (!r.ok) { setError(r.message); return; }
    setSaved(next);
    onChanged?.();
  };
  // From inside the drawing: while a save is out, a touch does nothing.
  const toggle = saving ? () => {} : (next: boolean) => void change(next);

  return { saving, error, saved, shown, change, toggle, words: bookWords(shown), label: BOOK_LABEL };
}
