"use client";
/** THE MARKET: up in the oak, where coins hang as paper lanterns and stocks as kites. */
import { useEffect, useState } from "react";
import { useFrame, useOwner } from "../../frame/frame";
import { useGuest } from "../../frame/him";
import { draftLook } from "../../logic/looks";
import { lookOf, type Look } from "../../look";
import { solanaAddress } from "../../logic/coins";
import { Coin } from "./Coin";
import { useEnlarged } from "./enlarged";
import { Far } from "./Far";
import { Find } from "./Find";
import { Front } from "./Front";
import { Scouted } from "./Scouted";
import { listOf } from "./useMarket";

export default function Market() {
  const { here, offered } = useFrame(); useSomebody(); useEnlarged();
  return here.page === "coin" ? offered.finder && solanaAddress(here.id) ? <Far key={here.id} id={here.id!} /> : <Coin id={here.id ?? ""} /> : here.page === "find" ? <Find /> : here.page === "scout" ? <Scouted /> : <Front list={listOf(here.open ?? "")} />;
}

/** Whoever has no agent yet sees the one they were dressing leaning on the rail; before that, somebody. */
function useSomebody() {
  const { account, mine, stoppedAgent } = useOwner(), nobody = !!account && !mine && !stoppedAgent && !account.status.exists, [guest, setGuest] = useState<Look | null>(null);
  useEffect(() => setGuest(nobody ? draftLook() ?? lookOf("") : null), [nobody]); useGuest(guest);
}
