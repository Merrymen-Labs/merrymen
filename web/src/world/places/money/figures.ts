/** Money and days as this place says them: "$10", "$15.40", "23 January". The same way as everywhere, so that a number is the same number wherever it stands. */
export { amount, toTheCent } from "../../logic/amount";
export { clock, day, when } from "../../logic/at";
import type { Say } from "../../words";
import type { MONEY } from "./words";

/** How long Relay needs, in this place's words. */
export const lasts = (say: Say<typeof MONEY>, seconds: number): string => (seconds < 60 ? say("underMinute") : seconds <= 60 ? say("aMinute") : say("someMinutes", { n: String(Math.ceil(seconds / 60)) }));
