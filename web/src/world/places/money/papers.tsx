"use client";
/**
 * THE PAPERS THAT LIE HERE: what your agent may do, how it is ended or thrown away, and your keys. All of them stand on one
 * mount of the permission, so that what somebody typed, ticked or began to sign is the same on every one of these pages.
 */
import { useEffect } from "react";
import { useFrame, useOwner } from "../../frame/frame";
import { useNow } from "../../frame/now";
import { useQuiet } from "../../frame/show";
import { useSpotGrant } from "../../logic/useSpotGrant";
import { useWords } from "../../words";
import { useStay } from "./bits";
import { Permission } from "./permission";
import { useSteps } from "./renewal";
import type { Who } from "./who";
import { MONEY } from "./words";

export default function Papers({ who }: { who: Who }) {
  const say = useWords("money", MONEY), { here, world } = useFrame(), o = useOwner(), { stop } = useNow(), g = useSpotGrant({ onAccountChanged: o.refreshAccount }), steps = useSteps(g);
  const signing = g.renewing || g.securityBusy || g.status !== null; useStay(signing, say("imSigning")); useQuiet(signing, "a permission is signed");
  // The rope hangs in the frame and says nothing to this mount: once it is through, the account is asked again.
  const through = stop.phase === "stopped"; useEffect(() => { if (through) g.tryAccountAgain(); }, [through]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!signing) return; world.go("money", "sign"); return () => world.go("money", "wall"); }, [world, signing]);
  void here; return <Permission g={g} steps={steps} who={who} wallets={null} />;
}
