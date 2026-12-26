/** Somebody painted by the processor alone: they are whole, they have their own colours, and the page is never held up. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { PerspectiveCamera, Vector3 } from "three";
import type { Actor } from "./actor";
import { easel, inTurns, unitAt, type Order, type Painting, type Reader } from "./easel";
import { DYES, NAMES, somebody } from "./test-body";

const W = 200, H = 300, flat = (side: number, [r, g, b, a]: readonly [number, number, number, number]) => { const d = new Uint8ClampedArray(side * side * 4); for (let i = 0; i < d.length; i += 4) { d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = a; } return { w: side, h: side, d }; };
/** The whole of them is cloth, painted in the middle tone; the face is an empty sheet. */
const CLOTH = 4, bits = [CLOTH & 1 ? 255 : 0, CLOTH & 2 ? 255 : 0, CLOTH & 4 ? 255 : 0, 255] as const;
const reader = (a: Actor): Reader => { const sheet = a.face.texture.image, t = a.body.ref[CLOTH]!; return (p, side) => (p === sheet ? flat(side, [0, 0, 0, 0]) : side === 512 ? flat(side, bits) : flat(side, [t[1], t[2], t[3], 255])); };
const order = (a: Actor, o: Partial<Order> = {}): Order => { const cam = new PerspectiveCamera(24, W / H, 0.05, 40); cam.position.set(0, 0.2, 3.1); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true); return { who: a, dyes: DYES, cam, light: a.light, page: { w: W, h: H, ratio: 1 }, paint: 256, read: reader(a), ...o }; };
const all = (o: Order) => { const g = easel(o); let turns = 0; for (;;) { const r = g.next(); turns++; if (r.done) return { p: r.value, turns }; } };
const stands = (name: (typeof NAMES)[number], worn: Parameters<typeof somebody>[1] = []) => { const a = somebody(name, worn, { lite: true, face: 64, dye: 8 }); void a.play("idle", { from: 0.8, again: true }); a.settle(); return a; };
const at = (p: Painting, x: number, y: number) => { const i = ((Math.round(y) - p.y) * p.w + Math.round(x) - p.x) * 4; return [p.d[i]!, p.d[i + 1]!, p.d[i + 2]!, p.d[i + 3]!] as const; };
/** The middle colour of everything that is not see-through. */
const mean = (p: Painting) => { const s = [0, 0, 0]; let n = 0; for (let i = 0; i < p.d.length; i += 4) if (p.d[i + 3]! > 250) { n++; for (let k = 0; k < 3; k++) s[k]! += p.d[i + k]!; } return { rgb: s.map((v) => v / n), n }; };

test("everybody is there from head to foot, in one piece, in the colours of their look", () => {
  for (const n of NAMES) {
    const a = stands(n), o = order(a), { p } = all(o); assert.ok(p, n); const unit = unitAt(o, new Vector3()); assert.ok(Math.abs(p.h - unit * 1.15) < unit * 0.14, `${n} is ${p.h} points high where one height is ${unit.toFixed(0)}`); assert.equal(p.d.length, p.w * p.h * 4);
    // Down the middle of the chest nobody can be looked through.
    for (let y = -0.02; y < 0.2; y += 0.01) { const q = at(p, W / 2, H / 2 - (y - 0.0) * unit); assert.equal(q[3], 255, `${n}: a hole at ${y.toFixed(2)}`); }
    const { rgb: [r, g, b], n: many } = mean(p); assert.ok(many > p.w * p.h * 0.2); assert.ok(g! > r! && g! > b!, `${n} wears green: ${rgb(r!, g!, b!)}`);
    const red = mean(all(order(a, { dyes: { ...DYES, cloth: "#c23a3a" } })).p!).rgb; assert.ok(red[0]! > red[1]! * 1.3, `${n} in red: ${rgb(red[0]!, red[1]!, red[2]!)}`); a.dispose();
  }
});
const rgb = (...v: number[]) => v.map((x) => x.toFixed(0)).join();

test("what they wear is painted with them", () => { const bare = stands("robin"), hat = stands("robin", ["wizard"]), a = all(order(bare)).p!, b = all(order(hat)).p!; assert.ok(b.y < a.y - 6, `a tall hat reaches higher: ${b.y} and ${a.y}`); bare.dispose(); hat.dispose(); });

test("only what is asked for is painted, in as many points as are asked for, and nothing where nobody is", () => {
  const a = stands("wren"), whole = all(order(a)).p!, part = { x: 90, y: 60, w: 40, h: 50 }, cut = all(order(a, { within: part })).p!; assert.ok(cut.x >= 90 && cut.y >= 60 && cut.x + cut.w <= 130 && cut.y + cut.h <= 110);
  for (const [x, y] of [[100, 80], [112, 95], [95, 104]] as const) assert.deepEqual(at(cut, x, y), at(whole, x, y), "the same picture, cut out"); const fine = all(order(a, { page: { w: W, h: H, ratio: 2 } })).p!; assert.ok(Math.abs(fine.h - whole.h * 2) < 5);
  const away = new PerspectiveCamera(24, W / H, 0.05, 40); away.position.set(0, 0, 3); away.lookAt(0, 0, 9); away.updateMatrixWorld(true); assert.equal(all(order(a, { cam: away })).p, null); a.dispose();
});

test("their shade falls on the ground they stand on", () => { const a = stands("john"), p = all(order(a, { floor: -0.5 })).p!; assert.ok(p.under, "a shade"); const u = p.under; assert.ok(u.d.some((v, i) => i % 4 === 3 && v > 200)); assert.ok(u.y * u.k + u.h * u.k > p.y + p.h * 0.9, "at their feet"); a.dispose(); });

test("the work is cut into many short turns, and stops when nobody waits for it", async () => {
  const a = stands("robin"); assert.ok(all(order(a)).turns > 12); let asked = 0; const p = await inTurns(easel(order(a)), () => { asked++; return true; }, 0); assert.ok(p && p.h > 100); assert.ok(asked > 8);
  assert.equal(await inTurns(easel(order(a)), () => false, 0), null); a.dispose();
});
