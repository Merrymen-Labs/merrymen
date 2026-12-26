/**
 * A MERRYMAN IS DATA BEFORE HE IS PIXELS.
 *
 * What an owner once chose is kept in their browser as an Outfit, and every
 * reader of it trusts that it only ever names parts that exist. These pin
 * that, plus the determinism the lists depend on: the same agent wears the
 * same look on every visit.
 *
 * That no movement ever puts a number that is none into a joint (it would not
 * throw: it would fold the whole character to a point, silently, on somebody's
 * Home) is held for the figure of today in world/engine/moves.test.ts and
 * actor.test.ts, and what somebody sees who asked for less movement in
 * world/engine/less.test.ts.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  COLOR_SLOTS,
  DEFAULT_OUTFIT,
  SLOTS,
  hexOf,
  outfitKey,
  parseOutfit,
  randomOutfit,
  rngOf,
  seededOutfit,
} from "./outfit";

describe("outfits", () => {
  it("anything at all parses to a complete outfit made only of catalogued parts", () => {
    for (const raw of [null, undefined, 42, "hat", [], { hat: "jetpack", cloth: "#ff0000", skin: 7 }, { __proto__: { hat: "crown" } }]) {
      const o = parseOutfit(raw);
      for (const [slot, list] of Object.entries(SLOTS)) assert.ok(list.some((c) => c.id === o[slot as keyof typeof o]), `${slot} is catalogued`);
      for (const [slot, list] of Object.entries(COLOR_SLOTS)) assert.ok(list.some((c) => c.id === o[slot as keyof typeof o]), `${slot} is catalogued`);
    }
  });

  it("one bad slot costs only that slot", () => {
    const o = parseOutfit({ ...DEFAULT_OUTFIT, hat: "crown", cloth: "plum", pet: "dragon" });
    assert.equal(o.hat, "crown");
    assert.equal(o.cloth, "plum");
    assert.equal(o.pet, DEFAULT_OUTFIT.pet);
  });

  it("the same agent wears the same look on every visit, and agents differ", () => {
    assert.deepEqual(seededOutfit("k7q2m9x4p1a8c3d5"), seededOutfit("k7q2m9x4p1a8c3d5"));
    const keys = new Set(["a", "b", "c", "d", "e", "f", "g", "h"].map((s) => outfitKey(seededOutfit(`agent-${s}`))));
    assert.ok(keys.size >= 7, "eight agents, (almost) eight looks");
  });

  it("a seeded look is always a valid one", () => {
    for (let i = 0; i < 200; i++) assert.deepEqual(parseOutfit(seededOutfit(`s${i}`)), seededOutfit(`s${i}`));
  });

  it("the dice only roll catalogued parts", () => {
    const r = rngOf("dice");
    for (let i = 0; i < 100; i++) {
      const o = randomOutfit(r);
      assert.deepEqual(parseOutfit(o), o);
    }
  });

  it("a colour id always resolves to a hex, even a bad one", () => {
    assert.match(hexOf("cloth", "forest"), /^#[0-9a-f]{6}$/);
    assert.match(hexOf("skin", "nope"), /^#[0-9a-f]{6}$/);
  });

  it("the PRNG is deterministic and in [0, 1)", () => {
    const a = rngOf("x");
    const b = rngOf("x");
    for (let i = 0; i < 50; i++) {
      const v = a();
      assert.equal(v, b());
      assert.ok(v >= 0 && v < 1);
    }
  });
});
