"use client";
/** THE FOUR HILLS THAT OPEN FROM HOME: what is held, all trades, one trade, the coins it would like. */
import { NotYet } from "../../../bridge";
import { useFrame } from "../../../frame/frame";
import Holdings from "./holdings";

export default function Hills() {
  const { here } = useFrame();
  return here.page === "holdings" ? <Holdings /> : <NotYet />;
}
