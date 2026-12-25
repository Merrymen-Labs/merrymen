"use client";
/**
 * WHO STANDS IN THE PICTURE, AND HOW. One hand moves him: this one. How he is comes from his account (asleep, stopped, at
 * the wall); only while nothing is wrong may a page say what he does there (`usePose`). Where nobody is signed in, or a
 * page is about somebody else, that one stands there instead (`useGuest`).
 */
import { useEffect, useState, useSyncExternalStore } from "react";
import type { How, Pose } from "../engine/api";
import { speaker } from "../kit";
import { useDraftLook, useMyLook } from "../logic/looks";
import { howElsewhere, isWell } from "../logic/sentence";
import { lookOf, type Look } from "../look";
import { useFrame, useOwner } from "./frame";
import { useNow } from "./now";

type Asked = { pose: Pose | null; guest: Look | null };
let asked: Asked = { pose: null, guest: null }; const poses: symbol[] = [], poseOf = new Map<symbol, Pose>(), guests: symbol[] = [], guestOf = new Map<symbol, Look>(), ears = new Set<() => void>();
const settle = () => { const pose = poses.length ? poseOf.get(poses.at(-1)!) ?? null : null, guest = guests.length ? guestOf.get(guests.at(-1)!) ?? null : null; if (pose === asked.pose && guest === asked.guest) return; asked = { pose, guest }; for (const f of [...ears]) f(); };
const hear = (f: () => void) => { ears.add(f); return () => { ears.delete(f); }; }, NOBODY: Asked = { pose: null, guest: null };
function useAsking<T>(line: symbol[], what: Map<symbol, T>, value: T | null) { useEffect(() => { if (value === null) return; const k = Symbol(); line.push(k); what.set(k, value); settle(); return () => { line.splice(line.indexOf(k), 1); what.delete(k); settle(); }; }, [line, what, value]); }

/** While this page is open and nothing is wrong with him, he does this. The page opened last is heard. */
export function usePose(pose: Pose | null) { useAsking(poses, poseOf, pose); }
/** While this page is open, somebody else stands where he stands. Hand over the same object every time. */
export function useGuest(look: Look | null) { useAsking(guests, guestOf, look); }
export function useAsked(): Asked { return useSyncExternalStore(hear, () => asked, () => NOBODY); }
/** What his account says goes before what a page would like. */
export const howOf = (account: How | null, want: Pose | null): How => account && (account.pose !== "you" || account.grey) ? account : { pose: want ?? "you" };

/** Whose agent stood here last, so that somebody who comes back sees their own at once and never a stranger who turns into him. */
const LAST = "merrymen.last.agent", SOMEBODY = lookOf("");
const lastHere = () => { try { return localStorage.getItem(LAST); } catch { return null; } };

/** The hand itself, once in the house. While nobody knows whose agent this is, nobody is drawn; where it is known that there is none, the one somebody has begun to make stands there, or one of ours. */
export function Him() {
  const { account, mineSlug, stoppedAgent, owner: whose } = useOwner(), { s, owner } = useNow(), { here, world } = useFrame(), { pose: want, guest } = useAsked(), [before] = useState(lastHere);
  const visitor = !!account && account.session.hosted && !account.session.address, found = mineSlug ?? stoppedAgent?.slug ?? (account && !account.session.hosted ? account.status.grant?.smartAccount ?? null : null);
  useEffect(() => { try { if (found) localStorage.setItem(LAST, found); else if (visitor) localStorage.removeItem(LAST); } catch { /* then he is found anew each time */ } }, [found, visitor]);
  const none = !!account && !found && (whose.kind === "none" || whose.kind === "perps-only"), begun = useDraftLook(), draft = begun ?? SOMEBODY;
  const { look: own } = useMyLook(found ?? (visitor || none ? null : before), owner), nobody = s.kind === "unreached", { pose, grey } = howOf(want && isWell(s) ? null : here.place === "home" ? s.how : howElsewhere(s), want);
  useEffect(() => { const look = guest ?? own ?? (none ? draft : nobody ? SOMEBODY : null); if (look) { world.him(look, grey ? { pose, grey } : { pose }); speaker(look.body); } }, [world, guest, own, none, draft, nobody, pose, grey]);
  return null;
}
