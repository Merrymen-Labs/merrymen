"use client";
/** WHAT STANDS WHERE NOTHING IS BUILT YET. A page of the new world that has no drawing says so in development; `bridge.test.ts` holds that none is left before this ships. */
import { useFrame } from "./frame/frame";
import { OnHill } from "./frame/hill";
import { Say, Why } from "./kit";

export const UNBUILT = ["market", "agents", "money", "settings"] as const;
export function NotYet() { const { here } = useFrame(); return <OnHill label="Not built yet"><Say as="h1">Not built yet.</Say><Why>{`${here.place} / ${here.page || "front"}${here.id ? ` / ${here.id}` : ""}${here.open ? ` # ${here.open}` : ""}`}</Why></OnHill>; }
