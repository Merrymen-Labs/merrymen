"use client";
/** MONEY: the burrow under the grass. Which page of it stands on the hill, and where in the burrow the picture is taken. */
import dynamic from "next/dynamic";
import { useFrame, useOwner } from "../../frame/frame";
import { Add } from "./add";
import { Front } from "./front";
import { Out } from "./out";
import { useScene } from "./scene";
import { whoOf } from "./who";

const Huts = dynamic(() => import("./huts")), Papers = dynamic(() => import("./papers"));
const SPOT: Record<string, string> = { in: "in", out: "out", permission: "wall", end: "belt", account: "keys", perps: "hut", solana: "hut", "perps-out": "hut" };
const HUTS = ["perps", "solana", "perps-out"], PAPERS = ["permission", "end", "account"];

export default function Money() {
  const { here } = useFrame(), who = whoOf(useOwner()); useScene(who, SPOT[here.page] ?? "");
  if (HUTS.includes(here.page)) return <Huts />;
  if (here.page === "in") return <Add who={who} open={here.open} />;
  if (here.page === "out") return <Out who={who} />;
  if (PAPERS.includes(here.page)) return <Papers who={who} spot={SPOT[here.page]!} />;
  return <Front who={who} more={here.open === "more"} />;
}
