import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import type { Look as Drawn } from "./engine/actor";
import { apart, BODIES, checkLook, COLOURS, drawn, keptLook, lightness, lookFrom, lookOf, MARKS, placeOf, reads, SHAPES, STOP_RED, WORN, type ColourSet, type Look } from "./look";

const LETTERS = "0123456789abcdefghjkmnpqrstvwxyz";
/** Addresses that differ in their last letters only: the hardest kind to tell apart. */
const slug = (i: number) => "7k2m9x4qwz" + Array.from({ length: 6 }, (_, k) => LETTERS[Math.floor(i / 32 ** (5 - k)) % 32]).join("");
const colours = (l: Look): ColourSet => [l.dyes.hair, l.dyes.tips, l.face.brow, l.face.line, l.face.iris, l.dyes.skin, l.dyes.cloth, l.dyes.accent, l.dyes.legs, l.dyes.light];
const field = (raw: unknown) => { const r = checkLook(raw); return r.ok ? null : r.field; };

/**
 * An agent nobody dressed is known by the face that grows from its address. If this number changes, every such agent
 * wears another face tomorrow. Before the new look is live that is a choice; afterwards it is a mistake.
 */
test("the same address gives the same face to everybody, for good", () => {
  const all = Array.from({ length: 500 }, (_, i) => lookOf(slug(i * 7919)));
  assert.equal(createHash("sha256").update(JSON.stringify(all)).digest("hex").slice(0, 16), "13e45e6c8d13202b");
});

test("the three bodies are equally likely, and two neighbours share one no more often than chance", () => {
  const n = 30_000, seen = new Map<string, number>();
  let same = 0, before = "";
  for (let i = 0; i < n; i++) {
    const { body } = lookOf(slug(i));
    seen.set(body, (seen.get(body) ?? 0) + 1);
    if (body === before) same++;
    before = body;
  }
  for (const body of BODIES) assert.ok(Math.abs(seen.get(body)! / n - 1 / 3) < 0.012, `${body}: ${seen.get(body)}`);
  assert.ok(same / n < 1 / 3 + 0.012, `${same} neighbours of ${n}`);
});

test("a crowd of agents can be told apart", () => {
  const n = 2_000, faces = new Set(Array.from({ length: n }, (_, i) => JSON.stringify({ ...lookOf(slug(i)), seed: 0 })));
  assert.ok(faces.size > n * 0.97, `${faces.size} different faces for ${n} agents`);
});

test("whoever comes next never has the body of the one before", () => {
  let last = lookFrom(1);
  const seen = new Set<string>();
  for (let i = 2; i < 3_000; i++) {
    const next = lookFrom(i, last);
    assert.notEqual(next.body, last.body);
    seen.add(`${last.body} ${next.body}`);
    last = next;
  }
  assert.equal(seen.size, 6);
});

test("the 24 sets are different, readable, wide in skin and never the red that stops an agent", () => {
  assert.equal(COLOURS.length, 24);
  assert.equal(new Set(COLOURS.map(String)).size, 24);
  for (const [i, set] of COLOURS.entries()) {
    assert.ok(reads(set), `set ${i + 1} is hard to read`);
    for (const c of set) assert.match(c, /^#[0-9a-f]{6}$/);
    assert.ok(Math.min(...set.map((c) => apart(c, STOP_RED))) > 90, `set ${i + 1} comes near the stop red`);
  }
  const skins = [...new Set(COLOURS.map((s) => s[5]))].map(lightness).sort((a, b) => a - b);
  assert.ok(skins.length >= 10 && skins[0]! < 0.3 && skins.at(-1)! > 0.88);
  // No step so big that somebody finds nothing near their own.
  for (let i = 1; i < skins.length; i++) assert.ok(skins[i]! - skins[i - 1]! < 0.14);
});

test("everybody is born with one thing borrowed, still readable, and with a look that can be kept", () => {
  let asMade = 0;
  for (let i = 0; i < 12_000; i++) {
    const born = lookFrom(i * 104_729), checked = checkLook(JSON.parse(JSON.stringify(born)));
    assert.deepEqual(checked, { ok: true, look: born });
    assert.ok(reads(colours(born)));
    if (COLOURS.some((s) => String(s) === String(colours(born)))) asMade++;
    assert.ok(!born.worn.some((w) => placeOf(w) === "hand"));
    assert.ok(born.body !== "wren" || !born.worn.some((w) => placeOf(w) === "head" && w !== "feather"), "a hat on a hood");
  }
  assert.ok(asMade < 12, `${asMade} wear a set exactly as it was made`);
});

test("the drawing gets numbers where the look has words", () => {
  const look = lookOf(slug(5));
  // The left side is the drawing's own type: a field it renames is caught when this file is compiled.
  const of = (over: Partial<Look["face"]>): Drawn => drawn({ ...look, face: { ...look.face, ...over } });
  assert.deepEqual({ ...of({ shape: "sharp", brows: "heavy" }).face, mark: 0, beard: 0 }, { iris: look.face.iris, brow: look.face.brow, line: look.face.line, ...SHAPES.sharp, thick: 1.5, paint: look.dyes.accent, mark: 0, beard: 0 });
  assert.equal(of({ mark: "none" }).face.mark, "");
  assert.equal(of({ mark: "scar" }).face.mark, "scar");
  assert.deepEqual([of({ mark: "beard" }).face.mark, of({ mark: "beard" }).face.beard], ["", look.face.brow]);
  for (const mark of MARKS) if (mark !== "beard") assert.equal(of({ mark }).face.beard, undefined);
});

test("a look that is not right is refused, by the name of the part", () => {
  const good = lookOf(slug(1)), face = good.face, dyes = good.dyes;
  const wrong: [unknown, string][] = [
    [null, "v"], ["robin", "v"], [[good], "v"], [{ ...good, v: 2 }, "v"], [{ ...good, v: "1" }, "v"],
    [{ ...good, body: "dragon" }, "body"], [{ ...good, body: ["robin"] }, "body"], [{ ...good, body: undefined }, "body"],
    [{ ...good, seed: -1 }, "seed"], [{ ...good, seed: 1.5 }, "seed"], [{ ...good, seed: 2 ** 32 }, "seed"], [{ ...good, seed: "7" }, "seed"], [{ ...good, seed: null }, "seed"],
    [{ ...good, dyes: null }, "dyes.hair"], [{ ...good, dyes: { ...dyes, legs: undefined } }, "dyes.legs"],
    [{ ...good, dyes: { ...dyes, skin: "#fff" } }, "dyes.skin"], [{ ...good, dyes: { ...dyes, skin: "tan" } }, "dyes.skin"], [{ ...good, dyes: { ...dyes, light: "#12345g" } }, "dyes.light"],
    [{ ...good, dyes: { ...dyes, light: "#123456;background:url(//x)" } }, "dyes.light"], [{ ...good, dyes: { ...dyes, light: "#123456\n" } }, "dyes.light"],
    [{ ...good, dyes: { ...dyes, accent: "#E8394A" } }, "dyes.accent"], [{ ...good, dyes: { ...dyes, cloth: "#e63b4c" } }, "dyes.cloth"], [{ ...good, face: { ...face, iris: STOP_RED } }, "face.iris"],
    [{ ...good, face: [] }, "face.iris"], [{ ...good, face: { ...face, shape: "toString" } }, "face.shape"], [{ ...good, face: { ...face, brows: 1 } }, "face.brows"], [{ ...good, face: { ...face, mark: "" } }, "face.mark"],
    [{ ...good, worn: "fox" }, "worn"], [{ ...good, worn: undefined }, "worn"], [{ ...good, worn: ["crown"] }, "worn"], [{ ...good, worn: [["fox"]] }, "worn"],
    [{ ...good, worn: ["fox", "owl"] }, "worn"], [{ ...good, worn: ["fox", "fox"] }, "worn"], [{ ...good, worn: Array(7).fill("fox") }, "worn"],
  ];
  assert.equal(field(good), null);
  for (const [raw, name] of wrong) assert.equal(field(raw), name, JSON.stringify(raw)?.slice(0, 200));
});

test("what nobody knows is dropped, and the same look is always written the same way", () => {
  const look = lookOf(slug(2)), all = Object.values(WORN).map((w) => w[0]!);
  const said = { ...look, note: "x".repeat(50), dyes: { ...look.dyes, hair: "#AABBCC", glow: "#ffffff" }, face: { ...look.face, tattoo: "yes" }, worn: [...all].reverse() };
  const kept = checkLook(JSON.parse(JSON.stringify(said)));
  assert.deepEqual(kept, { ok: true, look: { ...look, dyes: { ...look.dyes, hair: "#aabbcc" }, worn: all } });
  assert.ok(JSON.stringify(kept).length < 600);
});

test("a word that is gone costs its owner one part and never the whole face", () => {
  const at = slug(3), born = lookOf(at), mine = lookFrom(99, born);
  const old = { ...mine, dyes: { ...mine.dyes, accent: STOP_RED }, face: { ...mine.face, mark: "tattoo" }, worn: ["crown", "fox", "owl"] };
  assert.deepEqual(keptLook(old, at), { ...mine, dyes: { ...mine.dyes, accent: born.dyes.accent }, face: { ...mine.face, mark: born.face.mark }, worn: ["fox"] });
  assert.deepEqual(keptLook(null, at), { ...born, worn: [] });
  assert.deepEqual(keptLook({ ...mine, v: 2 }, at), mine);
});

test("each thing is worn in one place, and none looks like a rank or like winnings", () => {
  const words = Object.values(WORN).flat();
  assert.equal(new Set(words).size, words.length);
  for (const w of words) assert.doesNotMatch(w, /crown|halo|coin|cash|medal|gem|star/);
});
