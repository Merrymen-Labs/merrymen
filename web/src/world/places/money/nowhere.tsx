"use client";
/** A WALLET THE ADDRESS NAMES AND NOBODY KNOWS. Nothing is opened for it, and nothing is guessed. */
import { OnHill } from "../../frame/hill";
import { Gold, Plate, Say, Why } from "../../kit";
import { useWords } from "../../words";
import { Boards, Golds } from "./bits";
import { MONEY } from "./words";

export function Nowhere() { const say = useWords("money", MONEY); return <OnHill label={say("title")} className="mny"><div role="alert"><Say>{say("nwSay")}</Say><Why>{say("nwWhy")}</Why></div><Boards><Plate href="/home">{say("nwHome")}</Plate></Boards><Golds><Gold href="/money">{say("title")}</Gold></Golds></OnHill>; }
