/**
 * AN OLDER PHONE SEES THE SAME PAGE, MOVED MORE PLAINLY. A curve drawn point by point, `linear(…)`, came with iOS 17.2.
 * Before that `animate` refuses the whole movement and throws, and a stylesheet leaves out every line that names one.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, test } from "node:test";
import { curve } from "./calm";

const world = path.join(import.meta.dirname, ".."), read = (f: string) => readFileSync(path.join(world, f), "utf8"), all = globalThis as { CSS?: unknown }, own = all.CSS;
const files = (kind: RegExp) => readdirSync(world, { recursive: true, encoding: "utf8" }).filter((f) => kind.test(f) && !/\.test\./.test(f));
afterEach(() => { all.CSS = own; });

test("the drawn way where it is known, and the plain one everywhere else", () => {
  const go = () => curve("linear(0,1)", "ease-out"); all.CSS = { supports: (k: string, v: string) => k === "transition-timing-function" && v === "linear(0,1)" }; assert.equal(go(), "linear(0,1)");
  for (const old of [{ supports: () => false }, {}, undefined, { supports: () => { throw new Error("no"); } }]) { all.CSS = old; assert.equal(go(), "ease-out"); }
});
test("no script moves a thing by a drawn curve without asking first", () => {
  let asked = 0; for (const f of files(/\.tsx?$/)) for (const m of read(f).matchAll(/.{0,12}linear\(\s*[\d.]/g)) { assert.match(m[0], /curve\("linear\(/, `${f}: ${m[0]}`); asked++; } assert.ok(asked > 0, "the hill still settles");
});
test("the stylesheets name a drawn curve once, and say beside it what to do without", () => {
  const named = files(/\.css$/).flatMap((f) => [...read(f).matchAll(/linear\(\s*[\d.]+\s*,/g)].map(() => f)); assert.deepEqual([...new Set(named)], ["world.css"]);
  const css = read("world.css"), at = css.indexOf("--spring:linear("), plain = css.search(/@supports not \(transition-timing-function:linear\(0,1\)\)\{\.mw\{--spring:cubic-bezier\(/); assert.ok(at > 0 && plain > at, "the plain spring comes after the drawn one, or it would not count");
});
