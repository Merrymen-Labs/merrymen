"use client";
/** THE TWO HUTS: accounts of their own beside the agent. Getting money out of Perps is a page that is always there. */
import { useFrame } from "../../../frame/frame";
import { PerpsHut } from "./perps/hut";
import { PerpsOut } from "./perps-out";
import { SolanaHut } from "./solana/hut";

export default function Huts() {
  const { here } = useFrame();
  if (here.page === "solana") return <SolanaHut />;
  if (here.page === "perps-out") return <PerpsOut />;
  return <PerpsHut />;
}
