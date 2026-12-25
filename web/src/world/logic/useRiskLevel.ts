"use client";
/**
 * HOW MUCH RISK, AS ONE QUESTION, WITHOUT ITS DRAWING.
 *
 * Moved word for word out of the old limits panel. Six settings dials follow
 * from the level. The two signed limits do not: no settings write can move
 * either, and every drawing of this has to say so beside the choice.
 *
 * A level is saved for the owner this was drawn for and nobody else, and is
 * "saved" only when the server took all six dials: see settings-save.ts.
 */
import { useEffect, useState } from "react";
import { RISK_PROFILES, levelOf, type RiskLevel } from "@merrymen/core";
import { ownerMismatch } from "@/lib/order-owner";
import { leftOut, ownedBy, useOneOwner } from "./settings-save";

export type RiskChoice = ReturnType<typeof useRiskLevel>;

export function useRiskLevel({ onDone, owner }: {
  onDone: () => void;
  /** The login this was drawn for (session.address). Null on somebody's own machine, where nobody signs in. */
  owner: string | null;
}) {
  const [current, setCurrent] = useState<RiskLevel | null>(null);
  const [busy, setBusy] = useState<RiskLevel | null>(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<RiskLevel | null>(null);
  /** Counts up when what the dials say has to be read again. */
  const [look, setLook] = useState(0);
  const stillHere = useOneOwner(owner, () => { setCurrent(null); setBusy(null); setError(""); setSaved(null); });

  useEffect(() => {
    let alive = true;
    fetch("/api/settings", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((s: { owner?: string | null; values?: Record<string, unknown> } | null) => {
        // Read under another login by now: their level is not this owner's, so none is shown.
        if (s?.owner && ownerMismatch(owner, s.owner)) s = null;
        // `levelOf` returns null for a hand-tuned book, and null is rendered as
        // nothing selected — never rounded to the nearest level, or opening this
        // screen and touching nothing would move five dials on the next save.
        if (alive) setCurrent(levelOf((s?.values ?? {}) as never));
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [owner, look]);

  const choose = async (level: RiskLevel) => {
    setBusy(level); setError(""); setSaved(null);
    try {
      const put = await fetch("/api/settings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(ownedBy(owner, RISK_PROFILES[level].settings)),
      });
      if (!put.ok) {
        const j = (await put.json().catch(() => null)) as { errors?: string[] } | null;
        throw new Error(j?.errors?.join(" ") ?? `that was refused (${put.status})`);
      }
      const missed = await leftOut(put, RISK_PROFILES[level].settings);
      // Taken only in part, or somebody else is here by now: nobody knows what the dials say until they are read.
      if (missed || !stillHere(owner)) setLook((n) => n + 1);
      if (missed) throw new Error(missed);
      if (stillHere(owner)) { setCurrent(level); setSaved(level); onDone(); }
    } catch (e) {
      if (stillHere(owner)) setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (stillHere(owner)) setBusy(null);
    }
  };

  return { current, busy, error, saved, choose };
}
