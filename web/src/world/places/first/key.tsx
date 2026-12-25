"use client";
/**
 * THE KEY. Whoever signed in with mail or X has nothing to write down, and one thing to know: that login is the only key.
 * Whoever has a key of their own sees it here, hidden until they ask for it, and saves it before they go on.
 */
import type { ReactNode } from "react";
import { isPrivyOwned, type Grant } from "@/lib/session";
import { Address, Art, Gold, Plate, Say, Tick } from "../../kit";
import type { Create } from "../../logic/useCreate";
import { useWords } from "../../words";
import type { SignedIn } from "./signed-in";
import { FIRST } from "./words";

export type KeyHand = Pick<Create, "backupAck" | "setBackupAck" | "reveal" | "setReveal" | "confirmPrivyBackup" | "confirmKeyBackup">;
export function TheKey({ c, grant, way, onKept }: { c: KeyHand; grant: Grant; way: SignedIn["way"] | null; onKept: () => void }): ReactNode {
  const say = useWords("first", FIRST), login = isPrivyOwned(grant), next = () => { (login ? c.confirmPrivyBackup : c.confirmKeyBackup)(grant); onKept(); };
  return <>
    <Say size="m">{login ? say("kHead", { way: say(way === "email" ? "kWayEmail" : way === "x" ? "kWayX" : "kWay") }) : say("kOwnHead")}</Say>
    <p className="fi-text">{say(login ? "kWhy" : "kOwnWhy")}</p>
    {!login ? <div className="fi-key">{c.reveal ? <Address value={grant.demoOwnerPrivateKey ?? ""} label={say("kKey")} /> : <p className="fi-key-shut"><Art name="lock" size={40} /></p>}<Gold onPress={() => c.setReveal(!c.reveal)} expanded={c.reveal}>{say(c.reveal ? "kHide" : "kShow")}</Gold></div> : null}
    <div className="fi-tick"><Tick checked={c.backupAck} onChange={c.setBackupAck}>{say(login ? "kTick" : "kSaved")}</Tick></div>
    <div className="fi-two"><Plate onPress={next} disabled={!c.backupAck} why={c.backupAck ? undefined : say("kFirst")}>{say("kNext")}</Plate></div>
  </>;
}
