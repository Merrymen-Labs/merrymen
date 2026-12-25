"use client";
/** THE FIRST TIME: one bow sets everything up, and every stone turns green when its step is really there. What did not work is offered again, and what is there stays. */
import { OnHill } from "../../../../frame/hill";
import { Address, Bow, Gold, Quill, Say, Stones, Why, type Stone } from "../../../../kit";
import { SOLANA_OTHER_SIGN_IN } from "@/lib/solana-sign-in";
import { SETUP_LABELS, type SolanaDesk } from "../../../../logic/useSolanaDesk";
import { useWords } from "../../../../words";
import { Golds, OnDoor } from "../drawn";
import { NoteLine } from "../perps/front";
import { Told } from "./told";
import { SOLANA } from "./words";

/** A practice account trades only when all of it is there. One for real money is set up on its own pages, step by step. */
export const unfinished = (d: SolanaDesk): boolean => !d.binding || (d.binding.requestedMode === "paper" && (!d.binding.limits || (!!d.status?.runtime && !d.status.runtime.paper)));

export function SetUp({ d }: { d: SolanaDesk }) {
  const say = useWords("solana", SOLANA), b = d.binding ?? null, busy = d.busy || d.setupAsked, step = d.setupStep;
  const there: Record<string, boolean> = { wallet: !!d.signer.address || !!b, verify: !!b, limits: !!b?.limits, portfolio: !!d.status?.runtime?.paper }, names = { wallet: say("sWallet"), verify: say("sVerify"), limits: say("sLimits"), portfolio: say("sPortfolio", { cash: d.cashShown }) } as const;
  // The next step only begins once the server answered the one before it, so what lies behind the step it is on is really there.
  const ids = Object.keys(names) as (keyof typeof names)[], behind = step ? ids.indexOf(step) : 0, items: Stone[] = ids.map((id, i) => ({ id, label: names[id], state: there[id] || i < behind ? "done" : "missing" }));
  return <>
    <OnDoor>{say("plank")}</OnDoor>
    <OnHill key="setup" label={say("title")} className="hut hut-in">
      {d.otherLogin ? <><Say>{say("twoSay")}</Say><NoteLine art="key" alert>{SOLANA_OTHER_SIGN_IN}</NoteLine></> : <>
        <Say>{say(b ? "setGoOn" : "setSay")}</Say><Why>{b ? say("setGoOnWhy") : say(d.signer.ready ? "setWhy" : "connecting")}</Why>
        <Stones items={items} at={step ?? items.find((x) => x.state === "missing")?.id ?? null} label={say("steps")} />
        {b && !there.portfolio && <div className="hut-amount"><Quill short inputMode="decimal" label={say("startWith")} value={d.initialCash} onChange={d.setInitialCash} max={12} disabled={busy} /></div>}
        <Bow onDraw={b ? d.pressCreate : d.startSetup} busy={busy} disabled={(b ? d.busy : d.cannotSetUp) && !busy} why={d.signer.ambiguous ? say("ambiguous") : !d.signer.ready ? say("connecting") : undefined}>{say(b ? "setOn" : "setPress")}</Bow>
        <div role="status" aria-live="polite">{step && <p className="hut-said">{SETUP_LABELS[step]}</p>}</div>
      </>}
      <Told d={d} />
      {b && <div className="hut-addr"><Address value={b.owner} label={say("wallet")} /></div>}
      <Golds quiet>{!busy && <Gold small onPress={d.pressRefresh}>{say("again")}</Gold>}<Gold small href="/money">{say("back")}</Gold></Golds>
    </OnHill>
  </>;
}
