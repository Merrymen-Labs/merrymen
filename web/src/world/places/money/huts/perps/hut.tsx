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
import { useOrder } from "./ask";
import { Front } from "./front";
import { Happened } from "./happened";
import { Market } from "./market";
import { NoDeposit } from "./no-deposit";
import { Numbers } from "./numbers";
import { Permission } from "./permission";
import { NotOffered } from "./shut";
import { StopAllPage } from "./stop-all";
import { WayIn } from "./way-in";

/** The permission and "no deposit" are the same page wherever Perps is offered or not; only then comes the question whether it is. */
export function PerpsHut() {
  const { here } = useFrame(), { modeOffered } = useOwner();
  if (here.open === "permission") return <Permission offered={modeOffered} />;
  if (here.open === "no-deposit") return <NoDeposit />;
  return modeOffered || here.open === "stop-all" ? <Account open={here.open} /> : <NotOffered />;
}

function Account({ open }: { open: string | null }) {
  const state = usePerpsAccount(), o = useOwner(), signedIn = o.account?.session.address ?? null;
  // Somebody signed in or out somewhere else on this page: the hut asks again who it is.
  useEffect(() => { state.refresh(); }, [signedIn]);
  return <>
    <Desk key={perpsDeskKey(state)} state={state} open={open} />
    {open === "stop-all" && <StopAllPage session={state.account?.session ?? null} onDone={state.refresh} />}
  </>;
}

function Desk({ state, open }: { state: ReturnType<typeof usePerpsAccount>; open: string | null }) {
  const d = usePerpsDesk({ state }), order = useOrder(d), { modeOffered } = useOwner();
  if (open === "stop-all") return null;
  if (open === "market") return <Market d={d} />;
  if (d.phase !== "connected") return <WayIn d={d} />;
  if (open === "activity") return <Happened d={d} />;
  if (open === "numbers") return <Numbers d={d} />;
  return <Front order={order} offered={modeOffered} more={open === "more"} />;
}
