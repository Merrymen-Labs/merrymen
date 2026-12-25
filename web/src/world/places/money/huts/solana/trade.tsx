"use client";
/**
 * BUYING AND SELLING SOL. First always the question what it would bring, then the least of it, as long as that holds, and
 * then one bow. The bow stands there at once, whatever is still moving in the picture. What was only sent is never said to
 * be bought, and a price that moved is never taken for somebody.
 */
import { useRef } from "react";
import { Art, Aside, Arrow, Bow, Gold, Plate, Quill, Say, Why, Words } from "../../../../kit";
import { clock, day, nights } from "../../../../logic/at";
import { QUICK_SHARES, type SolanaDesk } from "../../../../logic/useSolanaDesk";
import { useWords } from "../../../../words";
import { useBring } from "../bring";
import { Golds } from "../drawn";
import { Ford } from "./ford";
import { useLeft } from "./left";
import { above, full, lastWord, nameOfMint, placesOf, REQUESTED, same, settled, short, stageOf, typed } from "./said";
import { Told } from "./told";
import { SOLANA } from "./words";

/** The notches of the arrow are a quarter, a half and all of what one trade may be. It only fills the line. */
const NOTCH = QUICK_SHARES.map((_, i) => i + 1);

export function Trade({ d, slug, look }: { d: SolanaDesk; slug: string | null; look?: unknown }) {
  const say = useWords("solana", SOLANA), buy = d.side === "buy", real = d.binding?.requestedMode === "live", stage = stageOf(d), q = d.preview?.quote ?? null, live = stage === "offer" || stage === "moved", left = useLeft(live ? d.preview!.deadline : null), card = useRef<HTMLElement>(null), place = useRef<HTMLElement>(null);
  useBring(card, stage === "form" ? null : `${stage}${d.preview?.deadline ?? ""}`, place);
  const put = typed(d.amount);
  const unit = (mint: string, n: string) => say(nameOfMint(mint) === "USDG" ? "usdg" : "sol", { n }), a = q ? unit(q.inputMint, full(q.inAmount, placesOf(q.inputMint)) ?? "") : put === null ? null : say(buy ? "usdg" : "sol", { n: put });
  const least = q ? unit(q.outputMint, short(q.minOutAmount, placesOf(q.outputMint)) ?? "") : null, r = d.receipt, word = r && stage === "requested" ? lastWord(r, d.live) : null;
  const got = r?.mode === "paper" && r.outputAmountRaw && q ? short(r.outputAmountRaw, placesOf(q.outputMint)) : null, over = stage === "recorded" || (stage === "requested" && settled(word)), seconds = left === null ? 0 : Math.max(1, Math.round(left / 1000));
  return <section ref={place} tabIndex={-1} id="solana-trade" className="hut-trade-sol" aria-label={say("which")}>
    <Words items={[{ id: "buy", label: say("buy") }, { id: "sell", label: say("sell") }]} value={d.side} onPick={(id) => { if (!d.busy) d.chooseSide(id === "sell" ? "sell" : "buy"); }} label={say("which")} />
    <Ford side={d.side} slug={slug} look={look} at={over ? "far" : stage === "requested" ? "mid" : "near"} near={a === null ? null : { text: a }}
      far={got !== null && q ? { text: unit(q.outputMint, got) } : live && least ? { top: say("atLeast"), text: least, old: stage === "moved" && q ? short(d.preview!.movedFrom, placesOf(q.outputMint)) ?? undefined : undefined } : null}
      burn={live ? (left ?? 0) / Math.max(1, d.preview!.lifetime) : stage === "ended" ? 0 : null} onBank={stage === "form" && !d.busy ? (side) => { if (side !== d.side) d.chooseSide(side); } : undefined} />
    {stage === "form" ? d.limitsExpired ? <Ended d={d} /> : <Form d={d} buy={buy} real={real} />
      : <section ref={card} tabIndex={-1} className="hut-offer" role="group" aria-label={say("which")}>
        {stage === "ended" ? <>
          <Say as="p" size="m">{say("ended")}</Say><Why>{say("endedWhy")}</Why>
          <div className="hut-boards"><Plate onPress={d.pressPreview} busy={d.busy} disabled={d.cannotPreview}>{say("askAgain")}</Plate></div><Golds small><Gold small onPress={d.invalidate}>{say("change")}</Gold></Golds>
        </> : live && q ? <>
          {stage === "moved" ? <><Say as="p" size="m">{say("moved")}</Say><p className="hut-line hut-loud">{say("movedNow", { a: a ?? "", b: least ?? "", old: unit(q.outputMint, short(d.preview!.movedFrom, placesOf(q.outputMint)) ?? "") })}</p><p className="hut-line">{say("movedWhy")}</p></>
            : <Say as="p" size="m">{say("offer", { a: a ?? "", b: least ?? "" })}</Say>}
          <p className="hut-line hut-loud hut-secs" role="timer">{say(seconds === 1 ? "leftOne" : "left", { n: seconds })}</p>
          {real && <p className="hut-line hut-loud">{say("real")}</p>}
          <Bow onDraw={d.pressPlace} busy={d.busy} disabled={d.cannotPlace && !d.busy}>{say(stage === "moved" ? "yesMoved" : buy ? "yesBuy" : "yesSell")}</Bow>
          <Told d={d} />{d.error && <p className="hut-line">{say("sameAgain")}</p>}
          <Aside onPress={stage === "moved" ? d.pressPreview : d.invalidate} disabled={d.busy}>{say(stage === "moved" ? "askAgain" : "change")}</Aside>
          <p className="hut-line hut-quiet hut-fine">{stage === "offer" && `${say("offerWhy")} `}{say("exactly", { n: unit(q.outputMint, full(q.minOutAmount, placesOf(q.outputMint)) ?? "") })}</p>
        </> : r ? <>
          <Say as="p" size="m">{stage === "requested" ? say(REQUESTED[word ?? "pending"] ?? "reqOther", { status: word ?? "" }) : got !== null && q ? say("recorded", { a: a ?? "", b: unit(q.outputMint, got) }) : say("recordedBare")}</Say>
          {d.receiptAmounts(r) && <p className="hut-line">{d.receiptAmounts(r)}</p>}
          <div className="hut-boards"><Plate onPress={d.invalidate} disabled={d.busy}>{say("another")}</Plate></div>
          {r.signature && <Golds small><Gold small href={`https://solscan.io/tx/${encodeURIComponent(r.signature)}`}>{say("atSolscan")}</Gold></Golds>}
        </> : null}
      </section>}
    {!live && <Told d={d} />}
  </section>;
}

/** Its days are over: nothing is asked or traded until they are renewed, and the same limits come back with one press. */
function Ended({ d }: { d: SolanaDesk }) {
  const say = useWords("solana", SOLANA), ends = d.binding?.limits?.expiresAtMs ?? 0, now = Date.now();
  return <section className="hut-offer"><Art name="lanternOut" size={58} /><Say as="p" size="m">{say(nights(ends, now) === 0 ? "overToday" : "over", { day: day(ends, now), time: clock(ends) })}</Say><Why>{say("renewWhy")}</Why>
    <div className="hut-boards"><Plate onPress={d.pressRenew} busy={d.busy}>{say("renew")}</Plate></div></section>;
}
/** How much, and the question what that would bring. */
function Form({ d, buy, real }: { d: SolanaDesk; buy: boolean; real: boolean }) {
  const say = useWords("solana", SOLANA), quick = d.quick, spent = !quick || quick.raw <= 0n, held = quick ? say(buy ? "usdg" : "sol", { n: short(quick.held.toString(), quick.decimals) ?? "" }) : null, names = [say("q"), say("h"), buy ? say("max") : say("whole")];
  const at = quick && !spent ? NOTCH.find((n) => same(d.amount, quick.raw / QUICK_SHARES[n - 1]![1], quick.decimals)) ?? null : null;
  const why = !d.binding?.limits ? say("noLimits") : d.mode !== d.binding.requestedMode ? say("saveFirst") : real && !(buy ? d.live?.ready : d.live?.canExit) ? say(buy ? "notReady" : "noExit") : undefined;
  return <form className="hut-form" onSubmit={(e) => { e.preventDefault(); if (!d.cannotPreview) d.pressPreview(); }}>
    <div className="hut-amount"><Quill short inputMode="decimal" label={say(buy ? "goesIn" : "goesInSol")} value={d.amount} onChange={d.typeAmount} max={40} disabled={d.busy} error={held && above(d.amount, quick!.held, quick!.decimals) ? say("tooMuch", { what: held }) : undefined} hint={held ? say("have", { what: held }) : undefined} /></div>
    {!spent && <Arrow value={at} stops={NOTCH} onChange={(n) => { if (n !== null) d.fillAmount(QUICK_SHARES[n - 1]![1]); }} format={(n) => names[n - 1] ?? ""} label={say("shares")} disabled={d.busy} />}
    <div className="hut-boards"><Plate onPress={d.pressPreview} busy={d.busy} disabled={d.cannotPreview && !d.busy} why={why}>{say(d.busy ? "asking" : "ask")}</Plate></div>
  </form>;
}
