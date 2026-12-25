"use client";
/** WHERE PERPS IS NOT OFFERED. The door is shut, and the way out for money is open all the same. */
import { OnHill } from "../../../../frame/hill";
import { Gold, Plate, Say, Why } from "../../../../kit";
import { useWords } from "../../../../words";
import { Golds } from "../drawn";
import { PERPS } from "../words";

export function NotOffered() {
  const say = useWords("perps", PERPS);
  return <OnHill label={say("title")} className="hut">
    <Say>{say("notOffered")}</Say><Why>{say("notOfferedWhy")}</Why>
    <div className="hut-boards"><Plate href="/withdraw?wallet=perps">{say("out")}</Plate></div>
    <Golds><Gold href="/money">{say("back")}</Gold></Golds>
  </OnHill>;
}
