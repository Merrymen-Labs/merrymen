"use client";
/** A KEY THAT OPENS THE MONEY. It is shown only when somebody asks for it, for half a minute, with what it can do written beside it; and it never leaves this browser. */
import { useEffect } from "react";
import { Address, Gold, Paper, Plate, Say, Tick, Why } from "../../kit";
import { useWords } from "../../words";
import { Boards, Golds } from "./bits";
import { CONSENT } from "./consents";
import type { SpotGrant } from "./spot";
import { MONEY } from "./words";

const SHOWN_MS = 30_000;
export function OwnKey({ value, shown, onShow, word }: { value: string; shown: boolean; onShow: (on: boolean) => void; /** What to press, where "it" would not say which. */ word?: string }) {
  const say = useWords("money", MONEY); useEffect(() => { if (!shown) return; const t = setTimeout(() => onShow(false), SHOWN_MS); return () => clearTimeout(t); }, [shown]); // eslint-disable-line react-hooks/exhaustive-deps
  return shown ? <Paper className="mny-key" seed={11} label={say("kyLabel")}><Address value={value} label={say("kyLabel")} /><p>{say("kyWarn")}</p><p><Gold small onPress={() => onShow(false)}>{say("kyHide")}</Gold></p></Paper> : <p className="mny-side"><Gold onPress={() => onShow(true)}>{word ?? say("kyShow")}</Gold></p>;
}

/** Before anything else is offered: a key that was made here and that nobody has written down yet. */
export function KeepIt({ g }: { g: SpotGrant }) {
  const say = useWords("money", MONEY), key = g.grant?.demoOwnerPrivateKey;
  if (!key) return <><Say>{say("kyGone")}</Say><Golds><Gold href="/money">{say("back")}</Gold></Golds></>;
  return <><Say>{say("kySay")}</Say><Why>{say("kyWhy")}</Why><OwnKey value={key} shown={g.reveal} onShow={g.setReveal} />
    <Tick checked={g.ack} onChange={g.setAck}>{CONSENT.saved}</Tick><Boards><Plate disabled={!g.ack} why={say("kyTick")} onPress={g.confirmBackup}>{say("kyKept")}</Plate></Boards><Golds><Gold href="/money">{say("back")}</Gold></Golds></>;
}
