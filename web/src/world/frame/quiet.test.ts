/**
 * A PICTURE IN WHICH NOTHING HAS CHANGED COSTS THE PAGE NOTHING. The page's own thread draws the country, and it is the
 * same one that answers a finger. What the sky, the lantern and the rope did for every picture took more of it than the
 * whole country did: eighty-four stars that each moved by themselves, a question for the window's height that made the
 * phone lay the page out again, lines written into drawings in which they stood already.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { SkyNow } from "../engine/world";
import { moveSky, sheetOf } from "./Sky";
import { Cord, Lamp } from "./tools";

const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
/** A drawing that counts what is written into it. */
class Ink { n = 0; readonly at = new Map<string, string>(); setAttribute(k: string, v: string) { this.n++; this.at.set(k, v); } }
const drawing = (paths: number) => { const g = new Ink(), p = Array.from({ length: paths }, () => new Ink()); return { g, p, all: () => g.n + p.reduce((n, q) => n + q.n, 0), svg: { querySelector: () => g, querySelectorAll: () => p } as unknown as SVGSVGElement }; };

test("three sheets breathe and not eighty-four stars, and every star still has a breath of its own", () => {
  const css = read("./frame.css"), sky = read("./Sky.tsx"); assert.doesNotMatch(css, /\.fsky-stars i\b/); assert.match(css, /\.fsky-stars:is\(\.s1, \.s2, \.s3\) \{ animation:/); assert.equal((sky.match(/className=\{`fsky-stars/g) ?? []).length, 1);
  const stars = new Map<string, [number, number, number, number]>(); for (const k of [0, 1, 2, 3] as const) for (const line of sheetOf(k)) for (const at of line.d.split("M").slice(1)) { const s = stars.get(at) ?? [0, 0, 0, 0]; s[k] = Number(line.light); stars.set(at, s); }
  assert.equal(stars.size, 84);
  // Each sheet goes from all its light to none and back in one breath, a third of it after the one before.
  const when: number[] = []; for (const s of stars.values()) {
    let most = 0, least = 1, at = 0; for (let i = 0; i < 60; i++) { const see = 1 - [1, 2, 3].reduce((left, k) => left * (1 - s[k]! * (0.5 + 0.5 * Math.cos(Math.PI * 2 * (i / 60 + (k - 1) / 3)))), 1 - s[0]); if (see > most) { most = see; at = i / 60; } least = Math.min(least, see); }
    assert.ok(most > 0.7 && most <= 1, `the brightest it gets: ${most}`); assert.ok(least > 0.08 && least < 0.5, `the darkest: ${least}`); when.push(at);
  }
  for (let i = 0; i < 6; i++) assert.ok(when.filter((w) => Math.floor(w * 6) === i).length >= 5, `some are brightest in the ${i + 1}. sixth of a breath`);
  // The pages outside the app hang the same sky up.
  assert.match(read("../places/outside/outside.css"), /\.o \.fsky-stars:is\(\.s1,\.s2,\.s3\)\{animation:/);
});

test("the sky is only touched when it has moved, and nobody asks the page for a measure to move it", () => {
  let n = 0; const style = () => ({ set transform(_: string) { n++; } }), disc = { style: style() }; let asked = 0; const el = { style: style(), querySelector: () => { asked++; return disc; } } as unknown as HTMLElement, at: SkyNow = { sunX: 200, sunY: 240, up: 0, down: 0, side: 0 };
  moveSky(el, at, 664); assert.equal(n, 2); for (let i = 0; i < 50; i++) moveSky(el, { ...at, sunX: 200 + i * 0.0005 }, 664); assert.equal(n, 2, "nothing moved"); assert.equal(asked, 1, "it knows its sun");
  moveSky(el, { ...at, sunX: 214 }, 664); assert.equal(n, 3, "the sun alone"); moveSky(el, { ...at, sunX: 214, up: 0.5 }, 664); assert.equal(n, 5, "both");
  const line = read("./stage.tsx").split("\n").find((l) => l.includes("const onSky = "))!; assert.match(line, /tall\.current/); assert.doesNotMatch(line, /inner(Height|Width)|getBounding|offset|client(Height|Width)/);
});

test("the lantern burns at thirty pictures a second, and one that hangs still writes nothing", () => {
  const d = drawing(12), l = new Lamp(d.svg); const first = d.all(); for (let i = 0; i < 120; i++) l.tick(1 / 60, false); const flames = d.p[6]!.n; assert.ok(flames > 40 && flames <= 62, `${flames} flames in two seconds`); assert.ok(d.all() > first);
  l.tick(1 / 60, true); const still = d.all(); for (let i = 0; i < 60; i++) l.tick(1 / 60, true); assert.equal(d.all(), still);
  l.out = true; l.tick(1 / 60, true); assert.equal(d.p[6]!.at.get("d"), "", "a permission that is over has no flame");
  const again = new Lamp(d.svg); again.out = true; again.tick(1 / 60, true); assert.equal(d.p[6]!.at.get("d"), "", "also when somebody else takes the lantern over");
});

test("a rope nobody touches comes to rest, and one that was rung swings", () => {
  const d = drawing(3), c = new Cord(d.svg); for (let i = 0; i < 600; i++) c.tick(1 / 60, false); const hung = d.all(); for (let i = 0; i < 120; i++) c.tick(1 / 60, false); assert.ok(d.all() - hung <= 8, `${d.all() - hung} lines in two seconds, before it was 480`);
  c.ring(); for (let i = 0; i < 30; i++) c.tick(1 / 60, false); assert.ok(d.all() > hung + 40, "it answers");
});
