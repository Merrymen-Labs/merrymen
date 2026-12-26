/** The three who can stand there. Each has one voice, and it is theirs wherever they speak. */
export type Body = "robin" | "john" | "wren";
/** What is heard without a word, in every language. What each of them is stands in make/sounds.mjs. */
export type Utter =
  | "giggle" | "laugh" | "gasping" | "chuckle" | "whoa" | "whoaoa" | "yell" | "oof" | "hm" | "huh" | "mmm" | "hmm" | "oh" | "joy" | "aha" | "sigh" | "ow" | "hup" | "yawn" | "hum" | "sneeze" | "dizzy" | "groan" | "phew" | "pant" | "nuh" | "strain";
/** Where it is, how many seconds it lasts, and when it bursts: a sneeze begins with a breath. */
export type Clip = [file: string, secs: number, hit?: number];
/** Where it is, how many seconds it lasts, and when each word of it begins. */
export type Line = [file: string, secs: number, words: number[]];
export type Voice = {
  sounds: Partial<Record<Utter, Clip[]>>;
  /** By the very words that stand on the page. */
  lines: Record<string, Line>;
  /** Words that are a sound already: a yell, written down. */
  same?: Record<string, Utter>;
  /** What is most likely needed first. */
  early: { sounds: Utter[]; lines: string[] };
};
/** What the page hears while a sentence is spoken. */
export type Told = { /** The word with this number begins. */ word(i: number): void; end(): void; /** Nobody will say it: there is no such recording, or it did not come in time. `cry`: these words are a sound, and that is heard. */ none(cry?: boolean): void };
