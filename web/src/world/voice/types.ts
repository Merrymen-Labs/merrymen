/** The three who can stand there. Each has one voice, and it is theirs wherever they speak. */
export type Body = "robin" | "john" | "wren";
/** What is heard without a word, in every language. `sounds.mjs` beside the maker says what each of them is. */
export type Utter =
  | "giggle" | "laugh" | "gasping" | "chuckle" | "whoa" | "whoaoa" | "yell" | "oof" | "hm" | "huh" | "mmm" | "hmm" | "oh" | "joy" | "aha" | "sigh" | "ow" | "hup" | "yawn" | "hum" | "sneeze" | "dizzy" | "groan" | "phew" | "pant" | "nuh" | "strain";
/** Where it is, how many seconds it lasts, and when it bursts, for a sneeze that begins with a breath. */
export type Clip = [file: string, secs: number, hit?: number];
/** Where it is, how many seconds it lasts, and when each word of it begins. */
export type Line = [file: string, secs: number, words: number[]];
export type Voice = { sounds: Partial<Record<Utter, Clip[]>>; /** By the very words that stand on the page. */ lines: Record<string, Line>; /** What is most likely needed first. */ early: { sounds: Utter[]; lines: string[] } };
