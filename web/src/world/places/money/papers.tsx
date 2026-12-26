"use client";
/**
 * THE PAPERS THAT LIE HERE: what your agent may do, how it is ended or thrown away, and your keys. All of them stand on one
 * mount of the permission, so that what somebody typed, ticked or began to sign is the same on every one of these pages.
 */
import { useEffect, useState } from "react";
import { useFrame, useOwner } from "../../frame/frame";
import { useNow } from "../../frame/now";
import { useQuiet } from "../../frame/show";
import { useSpotGrant } from "../../logic/useSpotGrant";
import { useStopAll } from "../../logic/useStopAll";
import { useWords } from "../../words";
import { Account } from "./account";
import { useAsked } from "./asking";
import { useStay } from "./bits";
import { useBrought } from "./brought";
import { End, useEnding, useThrown } from "./end";
import { Kept } from "./keys";
import { Permission } from "./permission";
import { useSteps } from "./renewal";
import type { Who } from "./who";
import { MONEY } from "./words";

export default function Papers({ who, spot }: { who: Who; /** Where in the burrow this page's picture is taken. */ spot: string }) {
  const say = useWords("money", MONEY), { here, world } = useFrame(), o = useOwner(), { stop } = useNow();
  const { asked, ask } = useAsked();
  const g = useSpotGrant({ onAccountChanged: o.refreshAccount, ask }), steps = useSteps(g), brought = useBrought(g), ending = useEnding(g), thrown = useThrown(g);
  const [taken, setTaken] = useState(false), all = useStopAll({ session: o.account?.session ?? null, onDone: () => { setTaken(true); o.refreshAccount(); } });
  const signing = g.renewing || g.securityBusy || brought.on || g.status !== null; useStay(signing || g.discarding || all.sending, say("imSigning")); useQuiet(signing, "a permission is signed");
  // The rope hangs in the frame and says nothing to this mount: once it is through, the account is asked again.
  const through = stop.phase === "stopped"; useEffect(() => { if (through) g.tryAccountAgain(); }, [through]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!signing) return; world.go("money", "sign"); return () => world.go("money", spot); }, [world, signing, spot]);
  const askAll = () => { setTaken(false); if (!all.reviewBlocked) all.openReview(); };
  // Somebody else signed in, in another window of this browser, and only the frame noticed: what was read here is the former
  // one's. It is read again, and until it is, none of it stands here. What is being signed goes on; the hook asks whose it is itself.
  const at = o.account?.session.address?.toLowerCase(), read = g.session?.address?.toLowerCase(), former = !g.working && !all.sending && g.phase === "ready" && !!at && !!read && at !== read;
  useEffect(() => { if (former) g.tryAccountAgain(); }, [former]); // eslint-disable-line react-hooks/exhaustive-deps
  const whose: Who = former ? "reading" : who;
  if (here.page === "end") return <End g={g} who={whose} all={all} taken={taken} onAll={askAll} ending={ending} asked={asked} thrown={thrown} />;
  if (here.page === "account") return <Account g={g} who={whose} open={here.open} brought={brought} />;
  return <Permission g={g} steps={steps} who={whose} wallets={<Kept wallets={g.savedWallets} all />} />;
}
