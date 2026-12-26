/** What can be put on him, and what the die may do. The server refuses a look it does not know, so nothing on offer may be one of those. */
import assert from "node:assert/strict";
import { it } from "node:test";
import { apart, BODIES, checkLook, lookFrom, STOP_RED, type Look } from "../../../look";
import { allPinned, BACK, BROW_WORDS, CLOTHS, GARMENTS, HAIRS, hairsOffered, IRISES, keepPinned, MARKS, offered, PLACES, remember, same, SHAPE_WORDS, shuffled, SKINS, SLIPS, TIPS, withBody, withBrows, withDye, withHair, withIris, withMark, withShape, withWorn, WORN, wornAt, type Slip } from "./parts";

const him = lookFrom(7), ok = (l: Look, what: string) => { const r = checkLook(JSON.parse(JSON.stringify(l))); assert.ok(r.ok, `${what}: ${r.ok ? "" : r.field}`); };
/** Dice that can be thrown again: the same numbers every time. */
const dice = (seed: number) => () => { seed = (Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0; return seed; };

it("whatever is on offer is a look the server takes, on every body", () => {
  for (const b of BODIES) {
    const l = withBody(him, b); ok(l, b);
    for (const h of HAIRS) ok(withHair(l, h), `hair ${h.hair}`); for (const t of TIPS) ok(withDye(l, "tips", t), `tips ${t}`); for (const s of SKINS) ok(withDye(l, "skin", s), `skin ${s}`); for (const i of IRISES) ok(withIris(l, i), `iris ${i}`);
    for (const g of GARMENTS) for (const c of CLOTHS) ok(withDye(l, g, c), `${g} ${c}`); for (const s of SHAPE_WORDS) ok(withShape(l, s), s); for (const w of BROW_WORDS) ok(withBrows(l, w), w); for (const m of MARKS) ok(withMark(l, m), m);
    for (const p of PLACES) for (const w of WORN[p]) ok(withWorn(l, p, w), w);
  }
});
it("nothing on offer is the red that means Stop", () => { for (const c of [...CLOTHS, ...TIPS, ...IRISES, ...HAIRS.flatMap((h) => [h.hair, h.tips])]) assert.ok(apart(c, STOP_RED) >= 30, c); });
it("he wears one thing in each place, and can take it off", () => {
  let l = { ...him, worn: [] as Look["worn"] }; for (const p of PLACES) for (const w of WORN[p]) l = withWorn(l, p, w); assert.equal(l.worn.length, PLACES.length); assert.equal(wornAt(l, "head"), WORN.head.at(-1)); assert.equal(wornAt(withWorn(l, "head", null), "head"), null); assert.equal(withWorn(l, "head", null).worn.length, PLACES.length - 1);
});
it("a changed part changes nothing else", () => { const l = withDye(him, "accent", CLOTHS[5]); assert.deepEqual({ ...l, dyes: { ...l.dyes, accent: him.dyes.accent } }, him); });

it("the die never leaves the same body standing there, nor the same person", () => {
  const roll = dice(11); let now = him; for (let i = 0; i < 400; i++) { const next = shuffled(now, new Set(), roll); assert.notEqual(next.body, now.body); assert.ok(!same(next, now)); ok(next, "thrown"); now = next; }
});
it("a peg holds its part through every throw, whatever the others do", () => {
  const roll = dice(5), of: Record<Slip, (l: Look) => unknown> = { body: (l) => l.body, hair: (l) => [l.dyes.hair, l.dyes.tips, l.dyes.skin, l.face.brow, l.face.line], eyes: (l) => [l.face.iris, l.face.shape, l.face.brows], marks: (l) => l.face.mark, clothes: (l) => GARMENTS.map((g) => l.dyes[g]), worn: (l) => l.worn };
  for (const held of SLIPS) { let now = lookFrom(roll()); const was = JSON.stringify(of[held](now)); let others = 0; for (let i = 0; i < 60; i++) { const next = shuffled(now, new Set([held]), roll); assert.equal(JSON.stringify(of[held](next)), was, held); ok(next, held); if (!same(next, now)) others++; now = next; } assert.ok(others >= 59, held); }
});
it("with the body held the coat changes, so one always sees that the die was thrown", () => { const roll = dice(3); let now = him; for (let i = 0; i < 200; i++) { const next = shuffled(now, new Set<Slip>(["body"]), roll); assert.equal(next.body, now.body); assert.notEqual(next.dyes.cloth, now.dyes.cloth); now = next; } });
it("with every part held there is nothing to throw for", () => { assert.ok(allPinned(new Set(SLIPS))); assert.ok(!allPinned(new Set(SLIPS.slice(1)))); assert.ok(same(keepPinned(lookFrom(99), him, new Set(SLIPS)), him)); });

it("twenty looks can be gone back to, the newest last", () => { let past: Look[] = []; for (let i = 0; i < 30; i++) past = remember(past, lookFrom(i)); assert.equal(past.length, BACK); assert.ok(same(past.at(-1)!, lookFrom(29))); });
it("a colour he has and nobody else is offered stays in the row, first", () => {
  assert.deepEqual(offered(SKINS, SKINS[2]), [...SKINS]); assert.equal(offered(SKINS, "#123456")[0], "#123456"); const odd = withDye(him, "hair", "#123456"); assert.equal(hairsOffered(odd)[0]!.hair, "#123456"); assert.equal(hairsOffered(withHair(him, HAIRS[4]!)).length, HAIRS.length);
});
