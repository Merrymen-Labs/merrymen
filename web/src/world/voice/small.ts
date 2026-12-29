/** What is heard where a whole scene is not played: a small pose, one still picture. And when somebody is glad, or sighs. */
import type { Act, ToyName } from "../engine/api";
import type { Utter } from "./types";

/** For whoever wants less movement, and of the painted one. */
export const SMALL: Partial<Record<ToyName, Utter>> = { poke: "hm", stroke: "mmm", tickle: "giggle", lift: "oh", throw: "hmm", circle: "hmm", clap: "chuckle", walk: "hm", race: "hmm", acorn: "oh" };

/** Glad, or a sigh: only where both amounts are proven, and where one can see which of the two piles is the taller one. */
export function relief(a: Pick<Act, "cost" | "back">, coins = 13): "joy" | "sigh" | null {
  const { cost, back } = a; if (typeof cost !== "number" || typeof back !== "number" || !(cost > 0) || !(back >= 0)) return null;
  const most = Math.max(cost, back), tall = (usd: number) => Math.round((usd / most) * coins); return tall(back) === tall(cost) ? null : back > cost ? "joy" : "sigh";
}

const NEWS: Partial<Record<Act["kind"], Utter>> = { buy: "aha", failed: "oh", dropped: "oh", refused: "hmm", looked: "hmm", moneyIn: "whoa", lossStop: "sigh", expiring: "hmm", expired: "oh", renewed: "aha", started: "hup", woke: "yawn" };
/** News that is shown as one picture. What is only practice, or the third of its kind today, is said without a sound, as in the drawn country. */
export function breathOf(a: Act): Utter | null { return a.practice || a.short ? null : a.kind === "sell" ? relief(a) : NEWS[a.kind] ?? null; }
/** Words of his own, and worth a voice: not what somebody else answered, and not what is only shown in passing. */
export const ownLine = (a: Act) => !a.from && a.kind !== "said" && !a.practice && !a.short;
/** About so many letters of what is said during an act are given a voice: a quarter of a minute. */
export const ACT_LETTERS = 240;
/** Whoever has picked another language hears no sentence, also where the page itself is still in English: only the sounds without words. The voices speak English, and nobody has heard them speak anything else. */
export const english = () => typeof document === "undefined" || /^(en\b|$)/i.test(document.documentElement.lang);
