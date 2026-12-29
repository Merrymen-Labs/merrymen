"use client";
/** WHERE TO SEND IT: the address whole and in fours, its picture code, and what may come here and what may not. */
import { useState, type ReactNode } from "react";
import { QrCode } from "@/terminal/QrCode";
import { useFrame } from "../../frame/frame";
import { Address, Paper, Plate } from "../../kit";
import { Touch } from "../../kit/touch";
import { useCopyAddress } from "../../logic/useCopyAddress";
import { useWords } from "../../words";
import { Boards } from "./bits";
import { MONEY } from "./words";

export function AddressSheet({ value, name, only, not, label, foot, more }: { value: string; name: string; /** Where it is not the agent's own address: what it is, and what goes wrong with it. */ label?: string; foot?: string; /** What may be sent here. */ only: string; /** What is easily taken for it. */ not?: string; more?: ReactNode }) {
  const say = useWords("money", MONEY), { wide, w } = useFrame(), { copied, error, copy } = useCopyAddress(value), [large, setLarge] = useState(false), size = large ? Math.min(264, w - 96) : wide ? 150 : w < 350 ? 98 : 116;
  return <>
    <Paper className="mny-code" seed={7} label={label ?? say("addressOf", { name })}>
      <div className="mny-code-a" data-large={large || undefined}>
        <Touch className="mny-qr" onPress={() => setLarge(!large)} label={say(large ? "qrSmaller" : "qrLarger", { name })} expanded={large} sound="paper"><QrCode value={value} label={say("qr", { name })} size={size} /></Touch>
        <div><p className="mny-only">{only}</p>{not && <p>{not}</p>}</div>
      </div>
      <Address value={value} label={label ?? say("addressOf", { name })} copy={false} />
      <p className="mny-small">{foot ?? say("stuck")}</p>{more}
    </Paper>
    <Boards><Plate onPress={copy}>{say("copyAddress")}</Plate></Boards>
    {/* It never says that it copied what it did not: an old address in a deposit is money sent to the wrong place. */}
    {error ? <p className="mny-told mny-told-no" role="alert">{say("copyNo")}</p> : <p className="mny-told" role="status">{copied ? say("copied") : ""}</p>}
  </>;
}
