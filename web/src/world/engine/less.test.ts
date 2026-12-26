/**
 * WHOEVER ASKED FOR LESS MOVEMENT SEES NOBODY LEAP, SPIN OR RUN. The figure before this one had a list of its small
 * movements for them, and a small stand-in for every big one. This one starts none at all: an act is one pose and its words,
 * nobody works away by themselves, and whoever goes somewhere stands there at once. The world itself wants a graphics card,
 * so this reads how it decides; that a toy keeps to it is played in toys.test.ts, and in the painted world in painted.test.ts.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const WORLD = readFileSync(new URL("./world.ts", import.meta.url), "utf8"), line = (starts: RegExp) => { const all = WORLD.split("\n").filter((l) => starts.test(l)); assert.equal(all.length, 1, `one line ${starts}: ${all.length}`); return all[0]!; };
const MOVES = /\.play\(|\.also\(|\.tween\(|\.shake\(|walk|jog|script\(/;

test("an act is one pose and the words, and never the script with the movements", () => {
  const quiet = line(/^\s*const quiet = function\*/), lines = line(/^\s*const lines = /); assert.match(quiet, /s\.talk\(a\.line\)/); assert.match(quiet, /me\.feel\(/); assert.doesNotMatch(quiet, MOVES);
  assert.match(lines, /^\s*const lines = calm \? quiet\(\) : /); assert.match(line(/^\s*let film: Film \| null = null; const calm = /), /const calm = this\.calm;/); assert.equal(WORLD.match(/\bscript\(a, s\)/g)?.length, 1, "nothing else runs a script");
});
test("nobody comes over from the fire, nobody busies themselves, and whoever goes somewhere is there at once", () => {
  assert.match(line(/^\s*const play = \(\) => new Promise/), /if \(!a\.from \|\| this\.calm\) return go\(\);/); assert.match(line(/^\s*private get free\(\)/), /&& !this\.calm;/);
  const goes = line(/^\s*if \(this\.calm\) \{ root\.position\.copy\(to\)/); assert.match(goes, /me\.still\(\); return; \}$/); assert.doesNotMatch(goes, MOVES);
});
test("it is the switch of this app and of the phone that decides, asked each time and not once", () => {
  assert.match(line(/^\s*get calm\(\)/), /return this\.o\.calm\?\.\(\) \?\? false;/);
});
