/** SEVERAL SMALL THINGS IN ONE LINE. Japanese and Chinese have signs of their own for it, as wide as a letter, and no space after them. */
import { displayLocale } from "@/lib/format";

const wide = (): "ja" | "zh" | null => { const l = displayLocale(); return l.startsWith("ja") ? "ja" : l.startsWith("zh") ? "zh" : null; };
/** "a, b" */
export const comma = (): string => { const l = wide(); return l === "ja" ? "、" : l === "zh" ? "，" : ", "; };
/** The end of a sentence that is put together here. */
export const stop = (): string => (wide() ? "。" : ".");
/** What stands between two pieces of a sentence: nothing where a comma is as wide as a letter. */
export const gap = (): string => (wide() ? "" : " ");
