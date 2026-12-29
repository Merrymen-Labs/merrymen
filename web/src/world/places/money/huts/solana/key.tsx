"use client";
/** AN OFFLINE COPY OF THE OWNER KEY, behind the builder's own switch. The key is shown by the wallet's own window and never comes here: there is no field for one on this page, and there never will be. */
import type { ReactNode } from "react";
import { OnHill } from "../../../../frame/hill";
import { Address, Fold, Gold, Note, Plate, Say, Tick, Why } from "../../../../kit";
import type { SolanaDesk } from "../../../../logic/useSolanaDesk";
import { useKnown } from "../../../../logic/useKnown";
import { useSolanaRecovery } from "../../../../logic/useSolanaRecovery";
import { Spoken, useWords } from "../../../../words";
import { Golds, OnDoor } from "../drawn";
import { SOLANA, SOLANA_KEY } from "./words";

const Code = ({ children }: { children: ReactNode }) => <code className="hut-code">{children}</code>;
export function OwnerKey({ d }: { d: SolanaDesk }) {
  const say = useWords("solana-key", SOLANA_KEY), front = useWords("solana", SOLANA), real = d.binding!.requestedMode === "live";
  return <>
    <OnDoor real={real}>{front(real ? "plankReal" : "plank")}</OnDoor>
    <OnHill key="key" label={say("title")} title={say("short")} className="hut hut-permit">
      {d.recoveryCard ? <Card key={`recovery-${d.signer.did}`} card={d.recoveryCard} exportKey={d.signer.exportKey} /> : <><Say>{say("none")}</Say><Why>{say("noneWhy")}</Why></>}
      <Golds><Gold href="/solana">{say("back")}</Gold></Golds>
    </OnHill>
  </>;
}
function Card({ card, exportKey }: { card: NonNullable<SolanaDesk["recoveryCard"]>; exportKey: () => Promise<void> }) {
  const say = useWords("solana-key", SOLANA_KEY), k = useSolanaRecovery({ programId: card.programId, exportKey }), them = useKnown();
  const rpc = <p className="hut-line">{say.with("rpc", { name: <Code>MERRYMEN_SOLANA_RECOVER_RPC</Code>, command: <Code>read -rs MERRYMEN_SOLANA_RECOVER_RPC; export MERRYMEN_SOLANA_RECOVER_RPC</Code> })}</p>, open = say.with("rpcPublic", { flag: <Code>--rpc &lt;https-url&gt;</Code> });
  return <>
    <Say>{say("title")}</Say><Why>{say("why")}</Why>
    <Fold label={say("where")}><Address value={card.owner} label={say("owner")} /><Address value={card.programId} label={say("program")} />{k.sha && <Address value={k.sha} label={say("sha")} />}<Address value={card.vault} label={say("vault")} /></Fold>
    <section className="hut-part"><h2>{say("one")}</h2><Note tone="warn">{say("warn")}</Note>
      <div className="hut-tick"><Tick checked={k.understood} onChange={k.setUnderstood} disabled={k.busy}>{say("tick")}</Tick></div>
      {k.error && <p className="hut-bad" role="alert"><Spoken>{k.error}</Spoken></p>}
      <div className="hut-boards"><Plate onPress={() => them.known("key", k.open)} busy={k.busy || them.asking} disabled={k.cannotExport && !k.busy} why={!k.understood ? say("tickFirst") : undefined}>{say("open")}</Plate></div>{them.no && <p className="hut-bad" role="alert">{them.no}</p>}
      <div role="status" aria-live="polite">{k.closed && <p className="hut-said">{say("closed")}</p>}</div><p className="hut-line hut-quiet">{say("before")}</p></section>
    {k.sha ? <section className="hut-part"><h2>{say("twoSend")}</h2><p className="hut-line">{say("twoSendWhy")}</p>{rpc}
      <p><Code>merrymen solana-recover --program {card.programId} --key-file - --send</Code></p>
      <p className="hut-line">{say.with("sendHow", { flag: <Code>--key-file -</Code>, example: <Code>pbpaste | merrymen solana-recover …</Code> })} {open} {say("sendPays")}</p>
      <p className="hut-line">{say.with("sendPlan", { plan: <Code>--owner {card.owner}</Code>, send: <Code>--key-file - --send</Code>, sendFlag: <Code>--send</Code> })}</p></section>
      : <section className="hut-part"><h2>{say("twoPlan")}</h2><p className="hut-line">{say("twoPlanWhy")}</p>{rpc}
        <p><Code>merrymen solana-recover --program {card.programId} --owner {card.owner}</Code></p><p className="hut-line">{say("planHow")} {open} {say("planThen")}</p></section>}
  </>;
}
