"use client";
/** WHAT IS NEEDED ONCE IN A WHILE in the Perps hut, one line each. */
import type { ReactNode } from "react";
import { Art, Row, Rows, type ArtName } from "../../../../kit";
import { useWords } from "../../../../words";
import { PERPS } from "../words";

/** `onReset` only opens the question. Null while an order is on its way. */
export function MoreWays({ onReset }: { onReset: (() => void) | null }) {
  const say = useWords("perps", PERPS), line = (art: ArtName, title: string, under: string, href: string): ReactNode => <Row key={href} art={<Art name={art} size={38} />} title={title} under={under} href={href} />;
  return <div className="hut-more"><Rows label={say("moreWays")}>
    {line("belt", say("rules"), say("rulesUnder"), "/settings?wallet=perps")}
    {line("lantern", say("permission"), say("permissionUnder"), "/grant?wallet=perps")}
    {line("map", say("numbers"), say("numbersUnder"), "/perps#numbers")}
    <Row art={<Art name="again" size={38} />} title={say("startOver")} under={onReset ? say("resetUnder") : say("waits")} onPress={onReset ?? undefined} />
    {line("chest", say("noDeposit"), say("noDepositUnder"), "/deposit?wallet=perps")}
    {line("letter", say("code"), say("codeUnder"), "/perps/join")}
    {line("rope", say("stopAll"), say("stopAllUnder"), "/perps#stop-all")}
  </Rows></div>;
}
