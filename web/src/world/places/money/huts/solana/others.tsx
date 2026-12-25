"use client";
/**
 * COINS THE FORD DOES NOT SELL. Only when the market itself offers nothing for all of one, it may be written off, and only
 * after somebody said so to a question that says it can't be undone.
 */
import { useRef } from "react";
import { Address, Gold, YesCard } from "../../../../kit";
import { permissionExpiry } from "../../../../logic/solana-permission";
import { WSOL, type SolanaDesk } from "../../../../logic/useSolanaDesk";
import { useWords } from "../../../../words";
import { useBring } from "../bring";
import { nameOfMint, short } from "./said";
import { SOLANA } from "./words";

export function Others({ d }: { d: SolanaDesk }) {
  const say = useWords("solana", SOLANA), book = d.book, lim = d.binding?.limits ?? null, card = useRef<HTMLDivElement>(null), place = useRef<HTMLElement>(null);
  // Wrapped SOL is what the ford sells; it stands here only when nobody buys all of it back.
  const lots = (book?.positions ?? []).filter((p) => p.mint !== WSOL || d.dustOffer(p)), asks = lots.find((p) => d.dustOffer(p)?.confirming) ?? null; useBring(card, asks?.mint ?? null, place);
  if (!lots.length) return null;
  return <section ref={place} tabIndex={-1} className="hut-others" aria-label={say("others")}><h2>{say("others")}</h2>
    {lots.map((p) => { const offer = d.dustOffer(p), sum = say("lot", { n: short(p.amountRaw, p.decimals) ?? "", mint: nameOfMint(p.mint) }); return <div key={p.mint} className="hut-lot">
      <p className="hut-line hut-loud">{sum}</p><Address value={p.mint} label="" copy={false} />
      {!offer ? <p><Gold small onPress={() => d.pressCheckDust(p)} busy={d.busy}>{say("check")}</Gold></p>
        : offer.confirming ? <div ref={card} tabIndex={-1}><YesCard title={say("offSay")} lines={[sum, say("offLines"), say("offRoom")]} warn={say("offNever")} yes={say("offYes")} no={say("offNo")} onYes={d.pressWriteOff} onNo={d.keepLot} busy={d.busy} /></div>
        : <><p className="hut-line">{say("nobody")}</p><p><Gold small onPress={() => d.askWriteOff(offer)} busy={d.busy}>{say("writeOff")}</Gold></p></>}
    </div>; })}
    {lim && lim.expiresAtMs <= Date.now() && <p className="hut-line" role="status">{say("offLimits", { time: permissionExpiry(lim.expiresAtMs) })}</p>}
  </section>;
}
