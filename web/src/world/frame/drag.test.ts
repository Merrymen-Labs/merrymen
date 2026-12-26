import "../kit/test-window";
import assert from "node:assert/strict";
import { test } from "node:test";
import { rolls } from "./drag";

test("a hill that was let go rolls on and comes to rest, the same way however often it is drawn", () => {
  const go = (step: number) => { let v = 1.5, at = 0, ms = 0; while (v && ms < 9000) { const r = rolls(v, step); at += r.by; v = r.v; ms += step; } return { at, ms }; };
  const often = go(8), seldom = go(33); assert.ok(Math.abs(often.at - seldom.at) < 8, `${often.at} ${seldom.at}`); assert.ok(often.at > 500 && often.at < 800, String(often.at)); assert.ok(often.ms < 2500, String(often.ms));
  assert.deepEqual(rolls(0.02, 16).v, 0); assert.ok(rolls(-1, 16).by < 0);
});
