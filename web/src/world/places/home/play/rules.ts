/**
 * WHEN SOMEBODY MAY PLAY. Never beside something that wants an answer, never while a stop or a signature is on its way,
 * never while what happened is being shown, and never while anything is wrong with the account: then the picture says that
 * and nothing else. Pure, so that Home and the page for playing keep the same rule.
 */
import type { ToyName } from "../../../engine/api";
import { isWell, type Sentence } from "../../../logic/sentence";

export type Moment = { s: Sentence; /** A signature, a wallet, a question that must be answered. */ locked: boolean; stopping: boolean; acting: boolean };
export const mayPlay = ({ s, locked, stopping, acting }: Moment): boolean => !locked && !stopping && !acting && (isWell(s) || s.kind === "visitor");
/** Something is wrong, and worth saying; not only that the page is still being read, or that an act is on. */
export const comesFirst = ({ s, locked, stopping }: Moment): boolean => locked || stopping || !(isWell(s) || s.kind === "visitor" || s.kind === "reading");
/** The toys that stand on the page as words, in this order. */
export const WORDS = ["poke", "stroke", "tickle", "lift", "throw"] as const satisfies readonly ToyName[];
