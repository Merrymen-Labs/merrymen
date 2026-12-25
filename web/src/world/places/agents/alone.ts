"use client";
/** SOMEBODY ALONE: on the path where they walk in with what they just did, on the rise of their own page, or the reader's own beside the field of flags. */
import { useEffect, useRef } from "react";
import type { Seat } from "../../engine/api";
import { useFrame, useOwner } from "../../frame/frame";
import { useGuest } from "../../frame/him";
import { lookOf } from "../../look";

const NOBODY = lookOf("");
export function useAlone(spot: "path" | "page" | "field", seat: Seat | null) {
  const { world } = useFrame(), { mineSlug, stoppedAgent } = useOwner(), sent = useRef<string | null>(null), key = JSON.stringify(seat);
  useEffect(() => { world.go("agents", spot); }, [world, spot]);
  useEffect(() => { if (sent.current === key) return; sent.current = key; world.cast(seat ? [seat] : []); }, [world, seat, key]);
  // Without an agent of the reader's own the picture still needs a body before it is drawn at all. The camp hides it.
  useGuest(mineSlug || stoppedAgent ? null : NOBODY);
}
