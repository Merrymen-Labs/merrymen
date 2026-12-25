"use client";
/** MONEY: the burrow under the grass. Which page of it stands on the hill, and where in the burrow the picture is taken. */
import dynamic from "next/dynamic";
import { useEffect } from "react";
import { useFrame, useOwner, useWorld } from "../../frame/frame";
import { Front } from "./front";
import { whoOf } from "./who";

const Huts = dynamic(() => import("./huts"));
const SPOT: Record<string, string> = { in: "in", out: "out", permission: "wall", end: "belt", account: "keys", perps: "hut", solana: "hut", "perps-out": "hut" };

export default function Money() {
  const world = useWorld(), { here } = useFrame(), who = whoOf(useOwner()), spot = SPOT[here.page] ?? "";
  useEffect(() => { world.go("money", spot); }, [world, spot]);
  if (here.page === "perps" || here.page === "solana" || here.page === "perps-out") return <Huts />;
  return <Front who={who} more={here.open === "more"} />;
}
