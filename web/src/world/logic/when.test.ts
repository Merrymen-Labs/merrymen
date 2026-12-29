import assert from "node:assert/strict";
import test, { afterEach } from "node:test";
import { ageWords, agoInFull, agoWords, lasted } from "./when";

const NOW = Date.UTC(2026, 11, 25, 12), MIN = 60_000, H = 60 * MIN, DAY = 24 * H;
const reads = (lang: string) => Object.assign(globalThis, { document: { documentElement: { lang } } });
/** Intl puts spaces of its own between a figure and its unit. */
const plain = (s: string | null) => (s ?? "").replace(/[\u00a0\u202f]/g, " ");
afterEach(() => { delete (globalThis as { document?: unknown }).document; });

test("in English as it always stood", () => {
  for (const lang of ["", "en", "en-GB"]) {
    reads(lang);
    assert.equal(lasted(119 * MIN), "1 h", "whole units, never rounded up"); assert.equal(lasted(28 * DAY), "28 days"); assert.equal(lasted(61 * DAY), "2 months"); assert.equal(lasted(800 * DAY), "2 years");
    assert.equal(agoWords(NOW - 20_000, NOW), "just now"); assert.equal(agoWords(NOW - 4 * MIN, NOW), "4 min ago"); assert.equal(agoWords(NOW + 5 * MIN, NOW), "just now", "a slow clock makes nothing that is still to come");
    assert.equal(agoInFull(NOW - MIN, NOW), "1 minute ago"); assert.equal(agoInFull(NOW - 3 * H, NOW), "3 hours ago"); assert.equal(agoInFull(NOW - 3 * DAY, NOW), "3 days ago");
    assert.equal(ageWords(NOW - 20_000, NOW), "under a minute old"); assert.equal(ageWords(NOW - 28 * DAY, NOW), "28 days old"); assert.equal(ageWords(null, NOW), null);
  }
});
test("in another language as that language says it, with the same whole units", () => {
  reads("es");
  assert.equal(plain(lasted(119 * MIN)), "1 h"); assert.equal(plain(lasted(28 * DAY)), "28 días"); assert.equal(plain(agoInFull(NOW - 4 * MIN, NOW)), "hace 4 minutos"); assert.equal(plain(agoInFull(NOW - DAY * 3, NOW)), "hace 3 días");
  assert.equal(plain(agoWords(NOW - 20_000, NOW)), "ahora"); assert.equal(plain(agoWords(NOW + 5 * MIN, NOW)), "ahora"); assert.match(plain(agoWords(NOW - 119 * MIN, NOW)), /^hace 1 h$/);
  assert.equal(plain(ageWords(NOW - 28 * DAY, NOW)), "28 días"); assert.match(plain(ageWords(NOW - 5_000, NOW)), /^< 1 min$/); assert.equal(ageWords(null, NOW), null);
});
test("nobody reads an English time in a page of theirs, in any language we speak", () => {
  for (const lang of ["es", "id", "ja", "ko", "pt-BR", "ru", "th", "tr", "vi", "zh-CN"]) {
    reads(lang);
    const said = [30_000, 4 * MIN, 5 * H, 3 * DAY, 70 * DAY, 900 * DAY].flatMap((ms) => [agoWords(NOW - ms, NOW), agoInFull(NOW - ms, NOW), ageWords(NOW - ms, NOW) ?? "", lasted(ms)]).join(" | ");
    assert.doesNotMatch(said, /\b(ago|old|days|hours|minutes|months|years|just now)\b/, `${lang}: ${said}`);
    assert.doesNotMatch(said, /[๐-๙٠-٩]/, "figures stay the ones the rest of the page writes");
  }
});
