"use client";
/**
 * THE FACE GOES WITH THEM. Whoever was met before there was an account gets their face on the server as soon as they have
 * an address there. Only the agent that was made in this browser on that visit is dressed: a face somebody only looked at
 * never ends up on an agent they already had, and one that was dressed since keeps its clothes. It lives in WorldApp, once:
 * the address often comes only after they have left the first visit.
 */
import { useEffect, useRef } from "react";
import { useOwner } from "../../frame/frame";
import { draftLook, useMyLook } from "../../logic/looks";
import { dropKept, loadKept } from "./kept";

const DRAFT = "merryman.look.v1:draft";
export function HandFace(): null {
  const { mineSlug, account } = useOwner(), owner = account?.session.address ?? null, made = account?.status.grant?.smartAccount?.toLowerCase() ?? null, { wear } = useMyLook(mineSlug, owner), asked = useRef<string | null>(null);
  useEffect(() => {
    if (!mineSlug || !owner || !made || asked.current === mineSlug || loadKept().made !== made) return; const look = draftLook(); if (!look) return; asked.current = mineSlug;
    void (async () => {
      const r = await fetch("/api/look", { cache: "no-store" }); if (!r.ok) return; const b = (await r.json()) as { slug?: string | null; look?: unknown }; if (b.slug && b.slug !== mineSlug) return;
      if (b.look || (await wear(look)) === "server") { try { localStorage.removeItem(DRAFT); } catch { /* then it is asked again, and answered the same */ } if (!loadKept().name) dropKept(); }
    })().catch(() => {});
  }, [mineSlug, owner, made, wear]);
  return null;
}
