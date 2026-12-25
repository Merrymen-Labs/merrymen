"use client";
/** FIVE NUMBERS IN ONE SENTENCE. Touch one, and the arrow for it lies right underneath, with who keeps to it: the account itself, or only our software. */
import { parseAmount } from "@/lib/parse-amount";
import { Arrow, Gold, Why } from "../../kit";
import { CAP_FIELDS } from "../../logic/grant-presets";
import { useWords } from "../../words";
import { toTheCent } from "./figures";
import type { SpotGrant } from "./spot";
import { MONEY } from "./words";

export type Cap = keyof typeof CAP_FIELDS;
type Say_ = ReturnType<typeof useWords<typeof MONEY>>;
export const CAPS: Record<Cap, { label: keyof typeof MONEY; keeps: keyof typeof MONEY; stops: number[] }> = {
  perTradeUsdg: { label: "lbEach", keeps: "kpWall", stops: [5, 10, 25, 50, 200] },
  dailyUsdg: { label: "lbDay", keeps: "kpBelt", stops: [25, 50, 100, 500, 2000] },
  maxOpsPerDay: { label: "lbTrades", keeps: "kpBelt", stops: [12, 24, 48, 96, 200] },
  maxDrawdownPct: { label: "lbLoss", keeps: "kpLoss", stops: [3, 5, 10, 15, 25] },
  expiryDays: { label: "lbDays", keeps: "kpDays", stops: [7, 14, 30, 60, 90] },
};
/** A limit as it stands in a sentence. */
export function capText(k: Cap, n: number, say: Say_): string {
  return k === "perTradeUsdg" || k === "dailyUsdg" ? toTheCent(n) : k === "expiryDays" ? (n === 1 ? say("rnDay1") : say("rnDays", { n })) : k === "maxDrawdownPct" ? say("rnPct", { n }) : String(n);
}
/** What a field says right now. Null: nothing that could be signed. */
export const capNow = (g: Pick<SpotGrant, "capShown">, k: Cap): number | null => { const r = parseAmount(g.capShown(k), CAP_FIELDS[k]); return r.ok ? r.value : null; };

export function Numbers({ g, off, picked, onPick }: { g: SpotGrant; off: boolean; picked: Cap | null; onPick: (k: Cap | null) => void }) {
  const say = useWords("money", MONEY), word = (k: Cap) => { const n = capNow(g, k), text = n === null ? say("rnNo") : capText(k, n, say); return <Gold expanded={picked === k} label={say("pmNumber", { what: say(CAPS[k].label), n: text })} onPress={() => onPick(picked === k ? null : k)}>{text}</Gold>; };
  const each = capNow(g, "perTradeUsdg"), day = capNow(g, "dailyUsdg"), p = picked && CAPS[picked];
  return <>
    <p className="mny-terms">{say.with("rnSay", { each: word("perTradeUsdg"), day: word("dailyUsdg"), n: word("maxOpsPerDay"), loss: word("maxDrawdownPct"), days: word("expiryDays") })}</p>
    {!p && <p className="mny-touch">{say("rnTouch")}</p>}
    {picked && p && <div className="mny-pick" key={picked}><p className="mny-pick-l">{say(p.label)}</p>
      <Arrow label={say(p.label)} value={capNow(g, picked)} stops={p.stops} min={CAP_FIELDS[picked].min} max={CAP_FIELDS[picked].max} decimals={CAP_FIELDS[picked].maxDecimals} other format={(n) => capText(picked, n, say)} disabled={off} why={say("rnWait")}
        onChange={(n) => g.set(picked)({ target: { value: n === null ? "" : String(n) } } as never)} />
      <Why quiet>{say(p.keeps)}</Why></div>}
    {each !== null && day !== null && each > day && <Why>{say("rnOver")}</Why>}
    {g.capsInputInvalid && <p className="mny-told mny-told-no" role="alert">{g.capError || say("rnFix")}</p>}
  </>;
}
