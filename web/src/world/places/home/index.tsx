"use client";
/** HOME and the hills that rise from it. The address says which one; each is fetched when it is first opened. */
import dynamic from "next/dynamic";
import { useFrame } from "../../frame/frame";
import { useNow } from "../../frame/now";
import Front from "./front";

const Talk = dynamic(() => import("./talk")), Play = dynamic(() => import("./play")), Hills = dynamic(() => import("./hills")), StartAgain = dynamic(() => import("./start-page")), Chart = dynamic(() => import("./chart")), Visitor = dynamic(() => import("../first/visitor"));

export default function Home() {
  const { here } = useFrame(), { s } = useNow();
  if (here.page === "talk") return <Talk />; if (here.page === "play") return <Play />;
  if (here.page === "holdings" || here.page === "trades" || here.page === "trade" || here.page === "wants") return <Hills />;
  // The prices are there for everybody, also for a visitor.
  if (here.page === "chart") return <Chart />;
  // Whoever is there: somebody who is signing on it must not lose it because the account is read anew.
  if (here.page === "start") return <StartAgain />;
  return s.kind === "visitor" ? <Visitor /> : <Front />;
}
