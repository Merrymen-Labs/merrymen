"use client";
/** THE FOUR HILLS THAT OPEN FROM HOME: what is held, all trades, one trade, the coins it would like. */
import { useFrame } from "../../../frame/frame";
import Holdings from "./holdings";
import Trade from "./trade";
import Trades from "./trades";
import Wants from "./wants";

export default function Hills() {
  const { here } = useFrame();
  return here.page === "holdings" ? <Holdings /> : here.page === "trades" ? <Trades /> : here.page === "trade" ? <Trade /> : <Wants />;
}
