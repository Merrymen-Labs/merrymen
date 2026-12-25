/** THE WORDS OF THE TWO HUTS, held to the rules the whole app is written by. */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { it } from "node:test";
import { SOLANA, SOLANA_BACK, SOLANA_KEY, SOLANA_OUT } from "./solana/words";
import { DOOR, PERPS, PERPS_BACK } from "./words";

const HERE = new URL(".", import.meta.url), all = (dir: string) => readdirSync(new URL(dir, HERE)).filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$|^words\.ts$|^stand-in/.test(f)).map((f) => dir + f), source = (f: string) => readFileSync(new URL(f, HERE), "utf8");
const files = [...all("./"), ...all("./perps/"), ...all("./solana/")], BOOKS = { PERPS, PERPS_BACK, DOOR, SOLANA, SOLANA_BACK, SOLANA_OUT, SOLANA_KEY }, every = Object.entries(BOOKS).flatMap(([book, words]) => Object.entries(words).map(([key, text]) => [`${book}.${key}`, text as string] as const));

it("promises nothing that nobody can keep, and uses no word of the trade", () => {
  const never = [/24\/7/i, /never sleeps/i, /while you sleep/i, /guarante/i, /\bsafe(ly|r)?\b/i, /risk.?free/i, /\bsmart\b/i, /beats? the market/i, /\bfree\b/i, /\binstant/i, /never have to trust/i, /on-chain limits/i, /we'll e?mail/i, /last four/i, /\bfailed\b/i, /\bepoch\b/i, /\bslot\b/i, /\bmarket cap\b/i, /\bleg\b/i, /\bthee\b|\bsire\b|\bye\b/i, /—/, /\blol\b/i];
  for (const [key, words] of every) for (const n of never) assert.ok(!n.test(words), `${key}: ${n} in "${words}"`);
});
it("nobody is he or she", () => { for (const [key, words] of every) assert.ok(!/\b(he|she|his|him|her)\b/i.test(words), `${key}: ${words}`); });
it("every hole has a name a sentence can be filled with", () => { for (const [key, words] of every) assert.ok(!/\{(?!\w+\})/.test(words), key); });
it("nothing is said to be bought, closed or stopped by a button: a button only asks for it", () => { for (const [key, words] of every) assert.ok(!/^(Done|Bought|Closed|Stopped|Sold)[.!]$/.test(words), `${key}: ${words}`); });
it("practice is said by the plank and where somebody decides, not in every line", () => { const n = every.filter(([, w]) => /practice/i.test(w)).length; assert.ok(n < 36, `${n} sentences say practice`); });

it("no English is written into a drawing: words are kept where they can be translated", () => {
  // Commands for a terminal and a wallet's own names are the same in every language.
  const same = /^(MERRYMEN_SOLANA_RECOVER_RPC|USDG|SOL)$/;
  for (const f of files.filter((x) => x.endsWith(".tsx"))) {
    const code = source(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "").replace(/<Code>[\s\S]*?<\/Code>/g, "");
    const between = [...code.matchAll(/(?<!=)>\s*([A-Za-z][A-Za-z ,.'’!?-]{2,})\s*</g)].map((m) => m[1]!.trim()).filter((t) => !same.test(t) && !/^(string|number|boolean|void|null|never|ReactNode|T|HTML\w+|SVG\w+)$/.test(t) && !/\b(return|const|extends)\b/.test(t));
    assert.deepEqual(between, [], `${f} has words between tags`);
    for (const m of code.matchAll(/\b(?:aria-label|label|title|placeholder|alt|hint)="([^"]*[a-z]{3}[^"]*)"/g)) assert.fail(`${f}: ${m[0]}`);
  }
});
it("every word is used where its book is open, so that nobody translates what nobody reads", () => {
  for (const [book, words] of Object.entries(BOOKS)) {
    // The small files without a drawing choose a word and don't open the book themselves.
    const code = files.filter((f) => !f.endsWith(".tsx") || new RegExp(`\\b${book}\\b`).test(source(f))).map(source).join("\n"), made = [...code.matchAll(/`([A-Za-z]*(?:\$\{[^`}]*\}[A-Za-z]*)+)`/g)].map((m) => m[1]!)
      // A key put together from parts counts only where at least three letters of it stand there, or a hole would match every word there is.
      .filter((t) => t.replace(/\$\{[^}]*\}/g, "").length >= 3).map((t) => new RegExp(`^${t.replace(/\$\{[^}]*\}/g, "\\w*")}$`));
    // "What is open" is made of two parts, and neither of them stands there in letters.
    if (book === "PERPS") for (const say of ["of", "sum", "bare"]) for (const many of ["One", "Two", "Three", "Many"]) made.push(new RegExp(`^${say}${many}$`));
    assert.deepEqual(Object.keys(words).filter((k) => !new RegExp(`["'\`]${k}["'\`]`).test(code) && !made.some((r) => r.test(k))), [], book);
  }
});
