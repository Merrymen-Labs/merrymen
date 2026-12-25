"use client";
/** THE TWO HUTS: accounts of their own beside the agent. Getting money out of Perps is a page that is always there. */
import { useFrame, useOwner } from "../../../frame/frame";
import { PerpsHut } from "./perps/hut";
import { PerpsOut } from "./perps-out";
import { SolanaHut } from "./solana/hut";

export default function Huts() {
  const { here } = useFrame(), { epoch } = useOwner();
  if (here.page === "solana") return <SolanaHut />;
  if (here.page === "perps-out") return <PerpsOut />;
  // Another login finds nothing of the one before: no typed limit, no tick, no answer. Money on its way out is another matter, it stays until it is known how it ended.
  return <PerpsHut key={epoch} />;
}
