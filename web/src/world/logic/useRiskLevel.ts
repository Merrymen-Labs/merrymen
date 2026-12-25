"use client";
/**
 * HOW MUCH RISK, AS ONE QUESTION, WITHOUT ITS DRAWING.
 *
 * Moved word for word out of the old limits panel. Six settings dials follow
 * from the level. The two signed limits do not: no settings write can move
 * either, and every drawing of this has to say so beside the choice.
 */
import { useEffect, useState } from "react";
import { RISK_PROFILES, levelOf, type RiskLevel } from "@merrymen/core";

export type RiskChoice = ReturnType<typeof useRiskLevel>;

export function useRiskLevel({ onDone }: { onDone: () => void }) {
  const [current, setCurrent] = useState<RiskLevel | null>(null);
  const [busy, setBusy] = useState<RiskLevel | null>(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<RiskLevel | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/settings", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((s: { values?: Record<string, unknown> } | null) => {
        // `levelOf` returns null for a hand-tuned book, and null is rendered as
        // nothing selected — never rounded to the nearest level, or opening this
        // screen and touching nothing would move five dials on the next save.
        if (alive) setCurrent(levelOf((s?.values ?? {}) as never));
      })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const choose = async (level: RiskLevel) => {
    setBusy(level); setError(""); setSaved(null);
    try {
      const put = await fetch("/api/settings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(RISK_PROFILES[level].settings),
      });
      if (!put.ok) {
        const j = (await put.json().catch(() => null)) as { errors?: string[] } | null;
        throw new Error(j?.errors?.join(" ") ?? `that was refused (${put.status})`);
      }
      setCurrent(level); setSaved(level); onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  return { current, busy, error, saved, choose };
}
