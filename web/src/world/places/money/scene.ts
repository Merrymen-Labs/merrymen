"use client";
/** WHAT THE PICTURE IS TOLD, the same on every page of this place: how full the two pockets are, and who sits there while nobody has an agent. */
import { useEffect, useState } from "react";
import { useOwner, useWorld } from "../../frame/frame";
import { useGuest } from "../../frame/him";
import { draftLook } from "../../logic/looks";
import { lookOf, type Look } from "../../look";
import { pocketsOf } from "./pockets";
import type { Who } from "./who";

export function useScene(who: Who, spot: string) {
  const world = useWorld(), o = useOwner(), { dollars, wei } = pocketsOf(o.account?.status), last = o.stoppedBook?.figures?.equityUsdg ?? null;
  useEffect(() => { world.go("money", spot); }, [world, spot]);
  // The chest is as full as the pocket, or as it was when somebody last looked. Nothing read, and it lies under a cloth.
  const nobody = who === "out" || who === "none", shown = who === "own" ? dollars : who === "stopped" ? last : nobody || who === "perps" ? 0 : null, open = who === "own" || who === "stopped";
  const eth = who === "own" && wei !== null ? Number(wei) / 1e18 : nobody || who === "perps" ? 0 : null;
  useEffect(() => { world.data("chest", { open, dollars: shown, eth }); }, [world, open, shown, eth]);
  // Where nobody has an agent yet, the one they were dressing sits there; before that, somebody.
  const [guest, setGuest] = useState<Look | null>(null); useEffect(() => setGuest(nobody ? draftLook() ?? lookOf("") : null), [nobody]); useGuest(guest);
}
