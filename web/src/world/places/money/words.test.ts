/** THE WORDS OF THE MONEY PLACE, held to the rules the whole app is written by. */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { it } from "node:test";
import { MONEY } from "./words";

const HERE = new URL(".", import.meta.url), files = readdirSync(HERE).filter((f) => f.endsWith(".tsx")), source = (f: string) => readFileSync(new URL(f, HERE), "utf8");

it("promises nothing that nobody can keep", () => {
  const never = [/24\/7/i, /never sleeps/i, /while you sleep/i, /guarantee/i, /\bsafe(ly|r)?\b/i, /risk.?free/i, /\bsmart\b/i, /beats? the market/i, /\bfree\b/i, /\binstant/i, /never have to trust/i, /on-chain limits/i, /we'll e?mail/i, /last four/i, /\bfailed\b/i, /\bepoch\b/i, /\bslot\b/i, /\bthee\b|\bsire\b|\bye\b/i, /—/];
  for (const [key, words] of Object.entries(MONEY)) for (const n of never) assert.ok(!n.test(words), `${key}: ${n} in "${words}"`);
});
it("nobody is he or she", () => { for (const [key, words] of Object.entries(MONEY)) assert.ok(!/\b(he|she|his|him|her)\b/i.test(words), `${key}: ${words}`); });
it("every hole has a name a sentence can be filled with", () => { for (const [key, words] of Object.entries(MONEY)) assert.ok(!/\{(?!\w+\})/.test(words), key); });

it("no English is written into a drawing: words are kept where they can be translated", () => {
  for (const f of files) {
    const code = source(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "");
    const between = [...code.matchAll(/>\s*([A-Za-z][A-Za-z ,.'’!?-]{2,})\s*</g)].map((m) => m[1]!.trim()).filter((t) => !/^(string|number|boolean|void|null|never|ReactNode|T)$/.test(t) && !/\b(return|const|extends)\b/.test(t));
    assert.deepEqual(between, [], `${f} has words between tags`);
    for (const m of code.matchAll(/\b(?:aria-label|label|title|placeholder|alt|hint|small|big)="([^"]*[a-z]{3}[^"]*)"/g)) assert.fail(`${f}: ${m[0]}`);
  }
});
it("every word is used, so that nobody translates what nobody reads", () => {
  const all = [...files, ...readdirSync(HERE).filter((f) => /\.ts$/.test(f) && !/\.test\.ts$|^words\.ts$|^stand-in\.ts$/.test(f))].map(source).join("\n");
  const unused = Object.keys(MONEY).filter((k) => !new RegExp(`["'\`]${k}["'\`]`).test(all)); assert.deepEqual(unused, []);
});
