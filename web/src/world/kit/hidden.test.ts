/**
 * WORDS THAT ARE NOT SHOWN ARE NOT ONLY WAITING FOR A STYLE SHEET.
 *
 * The old little explanation hid its text with CSS alone: an ordinary span at opacity 0 until somebody hovered the glyph.
 * Then it was used on a screen that did not load that one sheet, and four paragraphs of explanation stood in the middle of
 * the wallet for good. Nothing hangs on a hover any more: what can be opened is a Fold, whose words are not in the page before
 * they are asked for, and `hidden` afterwards (things.test.ts). Two things still lean on the sheet, and it is with them
 * wherever they are drawn: `hidden` itself, which any rule about display would undo, and the words that are only for the ear.
 */
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { test } from "node:test";

const SRC = join(import.meta.dirname, "..", ".."), read = (p: string) => readFileSync(p, "utf8"), SHEET = join(SRC, "world/world.css"), css = read(SHEET).replace(/\/\*[\s\S]*?\*\//g, "");
const all = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? all(join(dir, e.name)) : [join(dir, e.name)]));
/** Everything a file brings along, itself included. */
function brings(from: string): Set<string> {
  const seen = new Set<string>(), todo = [from];
  for (let f = todo.pop(); f; f = todo.pop()) { if (seen.has(f)) continue; seen.add(f); if (!/\.tsx?$/.test(f)) continue; for (const m of read(f).replace(/import type[^;]*;/g, "").matchAll(/(?:from|import)\s*\(?\s*"((?:@\/|\.)[^"]+)"/g)) { const at = m[1]!.startsWith("@/") ? join(SRC, m[1]!.slice(2)) : join(dirname(f), m[1]!), is = [at, `${at}.tsx`, `${at}.ts`, join(at, "index.tsx"), join(at, "index.ts")].find((p) => /\.\w+$/.test(p) && existsSync(p)); if (is) todo.push(is); } }
  return seen;
}

test("the sheet takes back whatever another rule says about something hidden, and shows nobody the words for the ear", () => {
  assert.match(css, /\.mw \[hidden\]\s*\{\s*display:\s*none\s*!important/); assert.match(css, /\.mw-sr\s*\{[^}]*position:\s*absolute;[^}]*width:\s*1px;[^}]*overflow:\s*hidden/);
});
test("that sheet is loaded by every page that has such words", () => {
  const pages = all(join(SRC, "app")).filter((p) => /\/(page|layout|error|not-found)\.tsx$/.test(p)); let some = 0;
  for (const page of pages) { const files = brings(page), needs = [...files].filter((f) => f.endsWith(".tsx") && /\bmw-sr\b|<Fold\b/.test(read(f))); if (!needs.length) continue; some++; assert.ok(files.has(SHEET), `${relative(SRC, page)} draws ${relative(SRC, needs[0]!)} without world.css`); }
  assert.ok(some > 5, `only ${some} pages were found`);
});
