/**
 * TWO FINGERS ALWAYS MAKE THE PAGE BIGGER. Many things here are drawn along with a finger, and each of them says which
 * gestures it takes from the browser. None that is larger than a handle may take the one that somebody needs who cannot read
 * the page otherwise. The old page kept to that over every merryman; here they stand behind the whole page, so it is kept
 * everywhere: this reads the style sheets of the app.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";

const HERE = fileURLToPath(new URL(".", import.meta.url)), sheets = readdirSync(HERE, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".css")).map((f) => join(HERE, f));
/** Small things that are held, not looked at: the cord, the horn, and the hand of the game. Beside each there is room for two fingers. */
const HANDLES = new Set([".fcord", ".t-horn", ".play-hand"]);

it("nothing but a small handle takes the zoom of two fingers from the browser", () => {
  const seen: string[] = [], took: string[] = [];
  for (const f of sheets) for (const [, who, , what] of readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*?)touch-action:\s*([^;}]+)/g)) {
    const name = who!.trim(), way = what!.trim(); seen.push(name); if (/^(auto|manipulation|inherit)$|\bpinch-zoom\b/.test(way) || HANDLES.has(name)) continue; took.push(`${relative(HERE, f)}: ${name} { touch-action: ${way} }`);
  }
  assert.deepEqual(took, []); assert.ok(seen.length >= 15, `the sheets were read: ${seen.length}`); for (const h of HANDLES) assert.ok(seen.includes(h), `${h} is gone: take it off the list`);
});
it("and no page forbids it for all of itself", () => {
  const app = join(HERE, "..", "app"), pages = readdirSync(app, { recursive: true, encoding: "utf8" }).filter((f) => /(layout|page)\.tsx$/.test(f)); assert.ok(pages.length > 10);
  for (const f of pages) assert.doesNotMatch(readFileSync(join(app, f), "utf8"), /userScalable:\s*(false|"no")|maximumScale|user-scalable\s*=\s*no|maximum-scale/, f);
});
