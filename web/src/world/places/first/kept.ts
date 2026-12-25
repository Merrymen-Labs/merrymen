/**
 * WHAT A FIRST VISIT LEAVES IN THIS BROWSER, so that a reload, a phone call or a closed tab loses nothing: the name, how
 * far they got, and the number they chose. The face is kept beside it (`draftLook`).
 *
 * It opens a page again and never does anything: no signature, no sign-in and no payment starts from what is written here.
 */
import { usdFixed } from "@/lib/format";
import { CAP_FIELD, parseAmount } from "@/lib/parse-amount";

export const FIRST_KEY = "merrymen.first.v1";
/** The pages a person walks through, in this order. What comes after the signature is decided by what was signed. */
export const WALK = ["meet", "connect", "number", "yes"] as const;
export type Asked = (typeof WALK)[number] | "coins";

export interface Kept {
  name: string;
  step: Asked;
  /** Dollars, at most on one buy. Null while nothing was chosen. */
  number: number | null;
  /** Dollars in one day. Null: five times the number. */
  day: number | null;
  /** What it may buy: null is new coins it finds by itself; otherwise the stocks on the list they picked. */
  list: string[] | null;
  /** The account that this visit made. Until they are through, its last pages open again. */
  made: string | null;
}
export const NOTHING: Kept = { name: "", step: "meet", number: null, day: null, list: null, made: null };
export const NAME_MAX = 24;
export const PER_DAY = 5;

/** A name as it may be written in the sky: one line, no letters that hide, at most 24. */
export const tidy = (raw: string): string => [...raw.normalize("NFC").replace(/[\p{C}\s]+/gu, " ").trimStart()].slice(0, NAME_MAX).join("");

/** The page an address names, `/create#number`; anything else names none. */
export const askedOf = (open: string | null): Asked | null => (open && STEPS.has(open) ? (open as Asked) : null);
const STEPS: ReadonlySet<string> = new Set<Asked>([...WALK, "coins"]);
/** An amount only counts when the field it goes into would take it as it is. */
const amount = (x: unknown): number | null => { if (typeof x !== "number" || !Number.isFinite(x)) return null; const r = parseAmount(String(x), CAP_FIELD); return r.ok && r.value === x ? x : null; };

export function readKept(raw: string | null): Kept {
  if (!raw) return NOTHING;
  try {
    const x = JSON.parse(raw) as Record<string, unknown>; if (!x || typeof x !== "object") return NOTHING;
    const number = amount(x.number), day = amount(x.day);
    return {
      name: typeof x.name === "string" ? tidy(x.name).trim() : "", step: typeof x.step === "string" && STEPS.has(x.step) ? (x.step as Asked) : "meet",
      number, day: number !== null && day !== null && day >= number ? day : null,
      list: Array.isArray(x.list) ? [...new Set(x.list.filter((v): v is string => typeof v === "string" && /^[A-Z0-9.]{1,12}$/.test(v)))].slice(0, 60) : null, made: typeof x.made === "string" && /^0x[0-9a-f]{40}$/i.test(x.made) ? x.made.toLowerCase() : null,
    };
  } catch { return NOTHING; }
}
export function loadKept(): Kept { try { return readKept(localStorage.getItem(FIRST_KEY)); } catch { return NOTHING; } }
/** False where this browser will not remember: then the page says so, once. */
export function saveKept(k: Kept): boolean { try { localStorage.setItem(FIRST_KEY, JSON.stringify(k)); return true; } catch { return false; } }
export function dropKept(): void { try { localStorage.removeItem(FIRST_KEY); } catch { /* there was nothing */ } }

/** The most in one day for this number: what they set, else five times it. */
export const dayOf = (k: Pick<Kept, "number" | "day">): number | null => k.number === null ? null : k.day ?? Math.round(k.number * PER_DAY * 100) / 100;
/** Can the number and its day both be written into the permission as they are? */
export function fits(number: number | null, day: number | null): number is number { return number !== null && day !== null && amount(number) !== null && amount(day) !== null && day >= number; }
/** The largest number whose day still fits. */
export const MOST = Math.floor((CAP_FIELD.max / PER_DAY) * 100) / 100;
/** A limit exactly as it will be signed: "$10", "$2.75", "$1,250.50". Never rounded, however large. */
export const dollars = (n: number): string => usdFixed(n, Number.isInteger(n) ? 0 : 2);
/** What one entry into a new coin is planned at (worker, TRENCHER_FAST). Below it such an agent hardly ever buys. */
export const PLANNED = 2.5;
