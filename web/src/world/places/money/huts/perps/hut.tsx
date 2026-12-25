"use client";
/**
 * THE PERPS HUT: an account of its own beside the agent, for now with practice money. What was asked of it, and the
 * answer to that, live here above the hill, so that they are still there when somebody comes back from another page of
 * the hut. Stopping everything stands outside the desk: a wallet that cannot be read must never take it away.
 */
import { useEffect } from "react";
import { usePerpsAccount } from "@/terminal/usePerpsAccount";
import { useFrame, useOwner } from "../../../../frame/frame";
import { perpsDeskKey, usePerpsDesk } from "../../../../logic/usePerpsDesk";
import { NotOffered } from "./shut";
import { Front } from "./front";
import { useOrder } from "./ask";
import { WayIn } from "./way-in";

export function PerpsHut() {
  const state = usePerpsAccount(), o = useOwner(), { here } = useFrame(), signedIn = o.account?.session.address ?? null;
  // Somebody signed in or out somewhere else on this page: the hut asks again who it is.
  useEffect(() => { state.refresh(); }, [signedIn]);
  if (!o.modeOffered) return <NotOffered />;
  return <Desk key={perpsDeskKey(state)} state={state} open={here.open} />;
}

function Desk({ state, open }: { state: ReturnType<typeof usePerpsAccount>; open: string | null }) {
  const d = usePerpsDesk({ state }), order = useOrder(d), { modeOffered } = useOwner();
  if (d.phase !== "connected") return <WayIn d={d} />;
  return <Front order={order} offered={modeOffered} more={open === "more"} />;
}
