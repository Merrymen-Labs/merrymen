/**
 * The picture that comes with the page lies where the drawn world will be, by sums written in CSS: it has to stand there
 * before any script runs, so it cannot read `shots.ts`. Here the style sheets are worked out by hand, in many windows, and
 * held against the cameras. Whoever changes one of the two is told that the other still says something else.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Low, PlaceId } from "./api";
import type { Shot } from "./stage";
import { seenOf } from "./still-view";

const css = ["../frame/frame.css", "../places/settings/settings.css"].map((f) => readFileSync(new URL(f, import.meta.url), "utf8")).join("\n").replace(/\/\*[\s\S]*?\*\//g, "");
type Rule = { media: string; selector: string; says: string };
/** Rules as they stand, with the question about the window that holds for each. */
const rules: Rule[] = []; { let at = 0; const take = (media: string, end: number) => { while (at < end) { const open = css.indexOf("{", at); if (open < 0 || open >= end) return; const head = css.slice(at, open).trim(); let depth = 1, i = open + 1; for (; depth; i++) { if (css[i] === "{") depth++; else if (css[i] === "}") depth--; } if (head.startsWith("@media")) { at = open + 1; take(head.slice(6), i - 1); at = i; } else { if (!head.startsWith("@")) rules.push({ media, selector: head, says: css.slice(open + 1, i - 1) }); at = i; } } }; take("", css.length); }
const holds = (media: string, w: number, h: number) => [...media.matchAll(/\((min|max)-(width|height): ([\d.]+)px\)/g)].every(([, m, of, v]) => (m === "min" ? (of === "width" ? w : h) >= Number(v) : (of === "width" ? w : h) <= Number(v))) && !/aspect|prefers|hover/.test(media);

type Window = { w: number; h: number; /** The piece of it that is the picture's: how wide, how high. */ wide: number; room: number };
/** What the style sheets make of `--u`, `--x` and `--b` for one view in one window, in pixels. */
function laid(view: string, { w, h, wide, room }: Window, page = ""): { u: number; x: number; b: number } {
  const set = new Map<string, { v: string; much: number }>(); for (const r of rules) if (holds(r.media, w, h)) for (const s of r.selector.split(",").map((q) => q.trim())) {
    if (!/\.fbefore(\[data-view="[a-z]+"\])? img$/.test(s) || (/data-view/.test(s) && !s.includes(`data-view="${view}"`)) || (/data-page/.test(s) && !s.includes(`data-page="${page}"`)) || (s.includes("[data-wide]") && w < 900)) continue;
    const much = (s.match(/\.[a-z]|\[/g) ?? []).length; for (const line of r.says.split(";")) { const c = line.indexOf(":"), k = line.slice(0, c).trim(); if (k.startsWith("--") && (set.get(k)?.much ?? -1) <= much) set.set(k, { v: line.slice(c + 1).trim(), much }); }
  }
  const PIC: Record<string, number> = { "--lw": 2.797 }, work = (k: string): number => { const v = set.get(k)?.v; if (v === undefined) { assert.ok(k in PIC, `${view}: ${k} is not said anywhere`); return PIC[k]!; } return sum(v); };
  const sum = (v: string): number => { const js = v.replace(/var\((--[a-z]+)(?:, ([^()]+))?\)/g, (_m, k: string, or: string | undefined) => `(${set.has(k) || or === undefined ? work(k) : sum(or)})`).replace(/([\d.]+)(px|cqw|cqh|svh)/g, (_m, n: string, unit: string) => `(${Number(n) * { px: 1, cqw: wide / 100, cqh: room / 100, svh: h / 100 }[unit as "px"]})`).replace(/clamp\(/g, "C(").replace(/\b(min|max)\(/g, "M.$1(").replace(/calc\(/g, "("); assert.match(js, /^[\d\s.,()+*/e-]*(?:(?:C|M\.min|M\.max)[\d\s.,()+*/e-]*)*$/, `${view}: ${js}`); return new Function("M", "C", `return ${js}`)(Math, (a: number, b: number, c: number) => Math.max(a, Math.min(b, c))) as number; };
  return { u: work("--u"), x: work("--x"), b: work("--b") };
}

/** Phones and tablets with a picture of their own before the drawing, and how high it is over the hill; a phone on its side has none (max-height 480px). */
const HAND: readonly (readonly [number, number, number])[] = [[360, 640, 300], [375, 667, 330], [390, 664, 340], [390, 844, 470], [412, 915, 512], [430, 740, 402], [320, 568, 262], [768, 1024, 600]];
/** On a wide window the words stand under the picture at home, and beside it everywhere else (`frame.tsx`). */
const DESK: readonly (readonly [number, number])[] = [[1024, 768], [1180, 820], [1280, 720], [1440, 900], [1680, 1050], [1920, 950], [1920, 1080], [2560, 1300]];
const ground = (h: number) => Math.round(Math.min(312, Math.max(256, h * 0.316))), wall = (w: number) => Math.round(Math.min(520, Math.max(400, w * 0.37))), ROW = 112;
const windows = (view: string): Window[] => [...HAND.map(([w, h, room]) => ({ w, h, wide: w, room })), ...DESK.map(([w, h]) => (view === "home" ? { w, h, wide: w, room: h - ground(h) } : { w, h, wide: w - wall(w), room: h - ROW }))];
const VIEWS: Record<string, readonly [PlaceId, string]> = { home: ["home", ""], money: ["money", ""], agents: ["agents", ""], path: ["agents", "path"], alone: ["agents", "page"], field: ["agents", "field"], settings: ["settings", "mirror"], market: ["market", ""], coin: ["market", "coin"] };
/** A picture has to reach from one side of its piece to the other. In these windows it is too narrow for that and stands larger until the drawing comes, by no more than this. */
const MORE: Record<string, number> = { "coin 768x1024": 1.11, "coin 1920x950": 1.06, "coin 2560x1300": 1.46, "path 1024x768": 1.13, "path 1180x820": 1.03, "alone 768x1024": 1.04, "alone 1024x768": 1.08, "field 1024x768": 1.045, "money 2560x1300": 1.02 };
/** Which point the sheet speaks of, seen from the one looked at: at the market it is where they stand, on a coin's page its floor. */
const POINT: Record<string, (s: Shot, w: Window, u: number) => { x: number; b: number }> = { market: (s, p, u) => ({ x: p.wide / 2 - s.at[0] * u, b: p.room * (1 - s.low!) }), coin: (_s, p) => ({ x: p.wide / 2, b: p.room * 0.6 }) };

test("the picture that is there before anything is drawn lies where the camera then looks, as large and as low", () => {
  const frame = readFileSync(new URL("../frame/frame.tsx", import.meta.url), "utf8"); for (const said of ["Math.min(312, Math.max(256, h * 0.316))", "Math.min(520, Math.max(400, w * 0.37))", 'lay === "wall" ? 112']) assert.ok(frame.includes(said), `frame.tsx leaves the picture another piece of a wide window now: say it here too (${said})`);
  let held = 0; for (const [view, [place, spot]] of Object.entries(VIEWS)) for (const win of windows(view)) {
    const { w, h, room } = win, wide = w >= 900, low: Low = wide ? 0 : h <= 600 ? 2 : h <= 800 ? 1 : 0, [, s] = seenOf({ place, spot, room: { x: 0, y: 0, w: win.wide, h: room }, wide, low, words: h * 0.25 }), u = room / s.tall, there = POINT[view]?.(s, win, u) ?? { x: win.wide * (s.side ?? 0.5), b: room * (1 - (s.low ?? 0.5)) }, mine = laid(view, win), why = `${view} in ${w}x${h}`;
    const more = Math.max(1, u * 0.012); assert.ok(mine.u >= u - more && mine.u <= Math.max(u + more, u * (MORE[`${view} ${w}x${h}`] ?? 1)), `${why}: one body is ${mine.u.toFixed(1)} px in the style sheet and ${u.toFixed(1)} px before the camera`);
    assert.ok(Math.abs(mine.x - there.x) <= 1.5, `${why}: ${mine.x.toFixed(1)} and ${there.x.toFixed(1)} px from the left`); assert.ok(Math.abs(mine.b - there.b) <= 1.5 + Math.abs(mine.u - u) * 0.55, `${why}: ${mine.b.toFixed(1)} and ${there.b.toFixed(1)} px from below`); held++;
  }
  assert.equal(held, (HAND.length + DESK.length) * 9);
});
