"use client";

/**
 * TURNING A SAVED BOT ON, WITHOUT ITS DRAWING.
 *
 * Moved word for word out of the old strip on Home. It lives in the button
 * itself, and the button only stands there while the bot is saved and switched
 * off and the owner has been read.
 *
 * A SAVED BOT THAT IS SWITCHED OFF, turned on from here: the one setting this
 * press changes, for the owner Settings was read for (the route refuses a
 * different signed-in wallet), then the row re-reads what the server says.
 */
import { useState } from "react";
import { leftOut, useOneOwner } from "./settings-save";

export type TurnOnTelegram = ReturnType<typeof useTurnOnTelegram>;

export function useTurnOnTelegram({ owner, refresh }: { owner: string | null; refresh: () => Promise<boolean> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const stillHere = useOneOwner(owner, () => { setBusy(false); setError(null); });
  async function turnOn() {
    if (busy) return;
    setBusy(true); setError(null);
    try {
      const r = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(owner ? { telegramEnabled: true, owner } : { telegramEnabled: true }),
      });
      if (!r.ok) {
        const body = (await r.json().catch(() => null)) as { errors?: unknown } | null;
        const first = Array.isArray(body?.errors) && typeof body.errors[0] === "string" ? body.errors[0] : null;
        throw new Error(first ?? "Couldn't turn Telegram on. Try again.");
      }
      const missed = await leftOut(r, { telegramEnabled: true });
      if (missed) throw new Error(missed);
      await refresh();
    } catch (e) {
      if (stillHere(owner)) setError(e instanceof Error && e.message ? e.message : "Couldn't turn Telegram on. Try again.");
    } finally { if (stillHere(owner)) setBusy(false); }
  }
  return { busy, error, turnOn };
}
