/** What a finger may do with him, played through with the real bodies and the real movements: he answers, he always finds back to standing, and anything that really happens goes first. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { Quaternion, Vector3 } from "three";
import type { ToyName, ToyNews } from "./api";
import { ground } from "./scenery/land";
import type { Shot } from "./stage";
import { NAMES, somebody } from "./test-body";
import { bareStage, HOME, inside as within, jointOf, YAW } from "./test-stage";
import { Toys, TOYS } from "./toys";

function land(name: (typeof NAMES)[number], o: { wide?: boolean; calm?: boolean } = {}) {
  const w = o.wide ? 940 : 390, h = o.wide ? 788 : 592, st = bareStage(w, h), shot: Shot = o.wide ? { at: [0, 0.5, 0], tall: h / 420, pitch: 0.075, low: 1 - 262 / h } : { at: [0, 0.5, 0], tall: h / 330, pitch: 0.075, low: 1 - 187 / h }; st.look(shot, true); st.aim(0);
  const me = somebody(name), news: ToyNews[] = [], inside = within(me), is = { t: 0, over: 0 }; me.headSize = 1.34; me.root.position.copy(HOME); me.root.rotation.y = YAW; me.play("idle"); me.still(); st.scene.add(me.root); const sounds: string[] = [];
  const toys = new Toys({ me, stage: st, stand: () => ({ at: HOME.toArray() as [number, number, number], yaw: YAW }), shot: () => shot, wide: () => !!o.wide, calm: () => !!o.calm, oak: () => false, tree: () => (o.wide ? new Vector3(-1.62, 1.35, -2.7) : new Vector3(-1.5, 2.3, -6.6)), sound: (n) => { sounds.push(n); }, news: (n) => { news.push(n); }, over: () => { is.over++; me.play("idle", { soft: 0.22 }); }, now: () => is.t }); toys.may = "all"; const things = st.scene.children.length;
  const step = (dt = 1 / 60) => { is.t += dt; toys.step(dt); me.lookAt(toys.eyes ? toys.sees : st.cam.position); me.step(dt); st.aim(dt); }, run = (secs: number, each?: () => void, dt = 1 / 60) => { for (let t = 0; t < secs - 1e-9; t += dt) { step(dt); each?.(); } };
  /** Where one of his joints is, in the world. */
  const joint = (bone: string) => jointOf(me, bone);
  /** A finger that goes along these points: when, and where on the page. */
  const hand = (pts: [t: number, x: number, y: number][], each?: () => void) => { const t0 = is.t; let on = false; for (let i = 0; i < pts.length; i++) { const [b, bx, by] = pts[i]!, [a, ax, ay] = pts[Math.max(0, i - 1)]!; while (is.t - t0 < b - 1e-9) { step(); each?.(); const k = b > a ? Math.min(1, Math.max(0, (is.t - t0 - a) / (b - a))) : 1; if (on) toys.finger("move", ax + (bx - ax) * k, ay + (by - ay) * k); } if (!on) { on = true; toys.finger("down", bx, by); } } const [, x, y] = pts.at(-1)!; toys.finger("up", x, y); };
  /** Any part of him is in the picture. */
  const seen = (v = me.root.position) => { const q = st.onPage(v), r = 0.24 * st.unit; return q.x > -r && q.x < w + r; };
  const page = (v: Vector3) => ({ ...st.onPage(v) }), whole = (why: string) => {
    assert.equal(st.scene.children.length, things, `${why}: something was left lying about`); assert.equal(toys.own, false, `${why}: he is not his own again`); assert.ok(me.root.position.distanceTo(HOME) < 1e-3, `${why}: he stands ${me.root.position.distanceTo(HOME)} beside his place`); assert.ok(me.root.quaternion.angleTo(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), YAW)) < 0.05, `${why}: he is not upright`); assert.ok(me.root.scale.distanceTo(new Vector3(1, 1, 1)) < 1e-9);
    for (const [bone, b] of inside.bends) for (const k of ["x", "y", "z"] as const) assert.equal(b[k].to, 0, `${why}: ${bone} is still bent`); for (const s of ["L", "R"] as const) { assert.equal(inside.reach[s].w.to, 0, `${why}: a hand is still held out`); assert.equal(inside.hold[s].to, 0, `${why}: a fist`); } assert.equal(me.tug, null); assert.equal(me.face.say.to, 0); assert.equal(me.attend.to, 1);
  };
  return { me, toys, news, sounds, is, st, w, h, step, run, hand, page, seen, joint, whole, dispose: () => toys.dispose() };
}
/** Lets promises answer. */
const breath = () => new Promise<void>((r) => { setImmediate(r); });
const said = (news: ToyNews[], is: ToyNews["is"]) => news.filter((n) => n.is === is).length;

for (const name of NAMES) test(`every toy by its word, with ${name}: an answer at once, never a jump, never through the ground, and back to standing`, () => {
  for (const wide of [false, true]) for (const toy of TOYS) {
    const L = land(name, { wide }), why = `${toy} with ${name}${wide ? ", wide" : ""}`, was = L.me.root.position.clone(), first = L.joint("head"); let most = 0, low = 1, moved = false, out = 0, secs = 0, away = 0, saw = true; assert.equal(L.toys.start(toy), true, why);
    while (L.toys.own || secs < 0.1) {
      L.step(); secs += 1 / 60; assert.ok(secs < 14, `${why}: it never ends`); const p = L.me.root.position; for (const v of [p.x, p.y, p.z]) assert.ok(Number.isFinite(v), why); const sees = L.seen(p); if (sees || saw) most = Math.max(most, p.distanceTo(was)); saw = sees; if (!sees) away += 1 / 60; was.copy(p); if (secs < 0.22 && L.joint("head").distanceTo(first) > 0.004) moved = true;
      for (const f of ["footL", "footR", "head", "handL", "handR"]) { const j = L.joint(f); assert.ok(Number.isFinite(j.x + j.y + j.z), `${why}: ${f} is nowhere`); low = Math.min(low, j.y - ground(j.x, j.z)); } const q = L.page(p); out = Math.max(out, -q.x, q.x - L.w);
    }
    assert.ok(moved, `${why}: no answer in the first moment`); assert.ok(most < 0.13, `${why}: a jump of ${most}`); assert.ok(low > -0.035, `${why}: ${low} under the ground`); if (toy === "race") assert.ok(away > 0.2 && away < 1.3, `${why}: nobody saw him for ${away} s`); else assert.ok(out < 24, `${why}: ${out} pixels out of the picture`); L.whole(why); assert.equal(said(L.news, "on") + said(L.news, "caught"), 1, `${why}: ${JSON.stringify(L.news)}`); assert.equal(said(L.news, "over"), 1, `${why}: ${JSON.stringify(L.news)}`); L.dispose();
  }
});

for (const name of NAMES) test(`something real happens while somebody plays with ${name}: home within a third of a second, whatever it was`, async () => {
  for (const toy of TOYS) for (const at of [0.02, 0.15, 0.4, 0.7, 1.05, 1.5, 2.1, 2.9, 3.8, 5]) {
    const L = land(name), why = `${toy} after ${at} s`; L.toys.start(toy); L.run(at); const own = L.toys.own, words = L.news.length, was = L.me.root.position.clone(); let home = !own, most = 0; void L.toys.leaveAll().then(() => { home = true; }); L.toys.may = null;
    for (let t = 0; t < 0.3; t += 1 / 60) { L.step(); most = Math.max(most, L.me.root.position.distanceTo(was)); was.copy(L.me.root.position); await Promise.resolve(); } await breath(); assert.ok(home, `${why}: nobody was told`); L.whole(why); assert.ok(most < 0.6, `${why}: he was put there (${most})`); assert.equal(L.news.length, words, `${why}: he still talks about it`);
    assert.equal(L.toys.start(toy), false, `${why}: it began again`); L.toys.finger("down", 195, 380); L.run(0.4); L.toys.finger("up", 195, 380); assert.equal(L.toys.own, false, `${why}: a finger still plays`); L.dispose();
  }
});
for (const name of NAMES) test(`asked for one thing after another, wherever ${name} is just then: always in the picture, but for the race`, () => {
  // Every toy again in the first moment in which he can be asked, which is far from his place; and all of them mixed, by a rule, so that a fault can be found again.
  for (const wide of [false, true]) for (const plan of [...TOYS.filter((t) => t !== "race"), "mixed"] as const) {
    const L = land(name, { wide }), all = TOYS.filter((t) => t !== "race"), free = () => !L.toys.own || (L.toys as unknown as { easy: boolean }).easy; let away = 0, most = 0, next = 0, n = 0, seed = 7; const dice = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    L.run(plan === "mixed" ? 60 : 24, () => { if (plan === "mixed" ? L.is.t >= next : free()) { if (L.toys.start(plan === "mixed" ? all[Math.floor(dice() * all.length)]! : plan)) n++; next = L.is.t + 0.3 + dice() * 3.4; } away = L.seen() ? 0 : away + 1 / 60; most = Math.max(most, away); });
    assert.ok(most < 0.1, `${plan}, ${name}${wide ? ", wide" : ", phone"}: nobody saw him for ${most.toFixed(2)} s`); assert.ok(n > 1, `${plan}: only once`); L.run(9); L.whole(`${plan} again and again`); L.dispose();
  }
});
test("who asks twice waits for the same thing, and whoever does not play is home at once", async () => { const L = land("wren"); let n = 0; await L.toys.leaveAll(); L.toys.start("throw"); L.run(1.6); const a = L.toys.leaveAll(), b = L.toys.leaveAll(); assert.equal(a, b); void a.then(() => { n++; }); void b.then(() => { n++; }); L.run(0.3); await breath(); assert.equal(n, 2); L.whole("twice"); });

test("nothing begins until the page says that it may, and at Home only the poke", () => {
  const L = land("wren"); L.toys.may = null; for (const toy of TOYS) assert.equal(L.toys.start(toy), false); L.hand([[0, 195, 380], [0.5, 195, 380], [1, 195, 200]]); assert.equal(L.toys.own, false); assert.equal(L.news.length, 0);
  L.toys.may = "poke"; L.hand([[0.1, 195, 380], [0.6, 195, 380], [1.1, 195, 200], [1.6, 240, 200]]); L.run(2); assert.deepEqual(L.news.filter((n) => n.toy !== "poke"), []); L.whole("only a poke"); L.hand([[0, 195, 380], [0.08, 195, 380]]); assert.equal(L.news.at(-1)?.toy, "poke"); L.run(3); L.whole("poked at Home");
});
test("a finger on him is answered in the very next picture", () => { const L = land("wren"), before = L.joint("head"); L.toys.finger("down", 205, 380); L.step(); L.step(); L.step(); assert.ok(L.toys.own); assert.ok(L.joint("head").distanceTo(before) > 0.0015, "he does not stir"); });
test("three pokes in a row: the third one is caught", () => { const L = land("wren"); for (let i = 0; i < 3; i++) { const p = L.page(L.me.root.position); L.hand([[0.05, p.x + 8, p.y - 10], [0.13, p.x + 8, p.y - 10]]); L.run(0.2); } assert.equal(said(L.news, "caught"), 1, JSON.stringify(L.news)); L.run(4); L.whole("caught"); });
test("a finger that he has caught he holds for as long as it stays; pulled away it takes him along", () => {
  for (const name of NAMES) for (const pull of [false, true]) {
    const L = land(name), poke = (secs: number, up = 0) => { const p = L.page(L.me.root.position); L.hand([[0.05, p.x + 8, p.y - 10], [0.05 + secs, p.x + 8, p.y - 10], ...(up ? [[0.4 + secs, p.x + 8, p.y - 10 - up] as [number, number, number]] : [])]); };
    for (let i = 0; i < 2; i++) { poke(0.08); L.run(0.7); /* he stands again: whoever takes hold of him in the air lifts him */ } poke(2.2, pull ? 170 : 0); assert.equal(said(L.news, "caught"), 1, JSON.stringify(L.news)); assert.equal(L.news.some((n) => n.toy === "lift"), pull, `${name}: ${JSON.stringify(L.news)}`); L.run(7); L.whole("caught and held"); L.dispose();
  }
});
test("held and pulled up he hangs from the finger, and let go he lands, bows and stands", () => {
  const L = land("robin"), mid = L.page(L.me.root.position); L.hand([[0, mid.x, mid.y - 20], [0.4, mid.x, mid.y - 20], [0.9, mid.x + 20, mid.y - 210], [2.6, mid.x + 20, mid.y - 210]]); assert.equal(L.news[0]?.toy, "lift"); const hood = L.page(L.me.head.getWorldPosition(new Vector3())); assert.ok(Math.abs(hood.x - mid.x - 20) < 34, `he hangs ${hood.x - mid.x - 20} pixels beside the finger`); assert.ok(L.me.root.position.y > HOME.y + 0.12, "his feet are off the ground"); L.run(0.3); L.run(5); assert.equal(said(L.news, "over"), 1); L.whole("let go");
});
test("let go in a swing he flies off to that side and comes back by himself", () => { const L = land("wren"), mid = L.page(L.me.root.position); let far = 0; L.hand([[0, mid.x, mid.y - 20], [0.4, mid.x, mid.y - 20], [0.8, mid.x - 60, mid.y - 120], [0.94, mid.x + 40, mid.y - 140]]); L.run(6, () => { far = Math.max(far, L.me.root.position.x); }); assert.ok(L.news.some((n) => n.toy === "throw" && n.is === "over"), JSON.stringify(L.news)); assert.ok(far > 0.35, `he only went ${far}`); L.whole("thrown"); });
test("caught again while he turns over in the air he is not set upright by magic", () => { const L = land("wren"), mid = L.page(L.me.root.position); L.toys.start("throw"); while (!L.news.some((n) => n.is === "on")) L.step(); L.run(0.16); const p = L.page(L.me.root.position), q = L.me.root.quaternion.clone(); let turn = 0; L.hand([[0, p.x, p.y], [0.5, p.x, p.y - 60], [1.5, mid.x, mid.y - 90]], () => { turn = Math.max(turn, L.me.root.quaternion.angleTo(q)); q.copy(L.me.root.quaternion); }); assert.ok(turn < 0.6, `turned ${turn} in one picture`); L.run(6); L.whole("caught in the air"); });

test("the big one is not lifted: he lifts your finger, and says so", () => { const L = land("john"); let up = 0; L.toys.start("lift"); L.run(6, () => { up = Math.max(up, L.me.root.position.y - HOME.y); }); assert.ok(up < 0.06, `he was lifted by ${up}`); assert.deepEqual(L.news, [{ toy: "lift", is: "on", big: true }, { toy: "lift", is: "over", big: true }]); L.toys.start("throw"); L.run(6, () => { up = Math.max(up, L.me.root.position.y - HOME.y); }); assert.ok(up < 0.06); assert.ok(L.news.every((n) => n.toy === "lift")); L.whole("the big one"); });

test("after twenty seconds of one toy he has had enough of it for a minute, and only of that one", () => {
  const L = land("wren"), full = () => L.news.some((n) => n.is === "tired"); for (let t = 0; t < 70 && !full(); t += 0.5) { if (!L.toys.own) L.toys.start("tickle"); L.run(0.5); } assert.ok(full(), "he never has enough"); L.run(5); L.whole("tired"); L.news.length = 0; assert.equal(L.toys.start("tickle"), false); assert.deepEqual(L.news, [{ toy: "tickle", is: "no" }]); L.run(4); L.whole("asked again"); assert.equal(L.toys.start("stroke"), true); L.run(60); L.whole("a minute later"); assert.equal(L.toys.start("tickle"), true);
});

test("who asked for less movement gets a face and the words, and he stays where he is", () => { for (const toy of TOYS) { const L = land("wren", { calm: true }); assert.equal(L.toys.start(toy), true); assert.notEqual((L.me.face as unknown as { mood: string }).mood, "calm"); L.run(3, () => { assert.ok(L.me.root.position.distanceTo(HOME) < 1e-9); }); assert.deepEqual(L.news.map((n) => [n.is, n.still]), [["on", true], ["over", true]], toy); L.whole(toy); } });
test("and the small pose is gone at once when something real happens", async () => { for (const toy of TOYS) { const L = land("robin", { calm: true }); L.toys.start(toy); L.run(0.8); assert.ok(L.toys.busy); let home = false; void L.toys.leaveAll().then(() => { home = true; }); await breath(); assert.ok(home); assert.equal(L.toys.busy, false); assert.equal(L.me.above, null); L.whole(toy); assert.equal(said(L.news, "over"), 0); } });

test("however he is poked, lifted and thrown about, he ends on his feet", () => {
  // Made by a rule, so that a fault can be found again.
  let seed = 7; const dice = () => ((seed = (seed * 48271) % 2147483647) / 2147483647); for (let round = 0; round < 14; round++) {
    const L = land(NAMES[round % 3]!, { wide: round % 4 === 3 }), was = L.me.root.position.clone(); let most = 0, saw = true; const each = () => { const p = L.me.root.position, sees = L.seen(p); if (sees || saw) most = Math.max(most, p.distanceTo(was)); saw = sees; was.copy(p); }; for (let i = 0; i < 9; i++) { const p = L.page(L.me.root.position), pts: [number, number, number][] = [[0.02, p.x + (dice() - 0.5) * 90, p.y + (dice() - 0.7) * 200]]; const n = 1 + Math.floor(dice() * 7); for (let k = 0; k < n; k++) { const [t, ax, ay] = pts.at(-1)!, bx = L.w * dice(), by = L.h * dice() * 0.8; pts.push([t + 0.03 + dice() * 0.35 + Math.hypot(bx - ax, by - ay) / 2400, bx, by]); } if (dice() < 0.3) L.toys.start(TOYS[Math.floor(dice() * TOYS.length)] as ToyName); L.hand(pts, each); L.run(dice() * 1.4, each); }
    L.run(16, each); L.whole(`round ${round}`); assert.ok(most < 0.2, `round ${round}: a jump of ${most}`); L.dispose();
  }
});

test("the acorn: caught, thrown up once and caught again, thrown at the glass; and it is gone from the glass when all is over", () => {
  for (const wide of [false, true]) { const L = land("wren", { wide }), n = L.st.scene.children.length; L.toys.start("acorn"); L.run(0.9); assert.equal(L.st.scene.children.length, n + 2, "the nut, and what one sees when it hits"); while (L.toys.own) L.step(); assert.deepEqual(L.sounds.filter((x) => ["leaf", "snap", "whoosh", "knock"].includes(x)), ["leaf", "snap", "snap", "whoosh", "knock"]); L.whole("the acorn"); L.dispose(); }
});
test("where the acorn hits is glass that one can see: between the top of the page and the words, beside his face", () => {
  for (const wide of [false, true]) { const L = land("robin", { wide }), was = new Set(L.st.scene.children); L.toys.start("acorn"); L.step(); const nut = L.st.scene.children.find((o) => !was.has(o))!; while (!L.sounds.includes("knock")) L.step(); L.step(); const q = L.page(nut.position), head = L.page(L.joint("head")); assert.ok(q.x > 20 && q.x < L.w - 20 && q.y > 60 && q.y < L.h * 0.6, `at ${q.x} ${q.y}`); assert.ok(Math.hypot(q.x - head.x, q.y - head.y) > 0.24 * L.st.unit, "it would cover his face"); L.dispose(); }
});
test("a tap far off: he goes there, and never out of the picture; two taps, and he is off round the hill", () => {
  const L = land("robin"), y = L.page(HOME).y + 150; L.hand([[0.02, 372, y], [0.08, 372, y]]); assert.equal(L.news[0]?.toy, "walk"); let far = 0; L.run(1.2, () => { far = Math.max(far, L.me.root.position.x); }); assert.ok(far > 0.3, `he only went ${far}`); assert.ok(L.page(new Vector3(far, 0.5, 0)).x < L.w - 20); L.run(6); L.whole("over there");
  L.hand([[0.02, 20, y], [0.08, 20, y]]); L.run(0.1); L.hand([[0.02, 22, y], [0.08, 22, y]]); assert.equal(L.news.at(-1)?.toy, "race"); let gone = false, left = 0; L.run(1.6, () => { gone ||= !L.seen(); left = Math.min(left, L.me.root.position.x); }); assert.ok(gone); assert.ok(left < -0.6, "he ran to the side that was tapped"); L.run(8); L.whole("round the hill");
});
test("what is asked for while he is out of the picture he does when he is back", () => { const L = land("wren"); L.toys.start("race"); while (L.seen()) L.step(); assert.equal(L.toys.start("tickle"), true); assert.ok(!L.news.some((n) => n.toy === "tickle"), "nobody could see it"); L.run(2.4); assert.ok(L.news.some((n) => n.toy === "tickle" && n.is === "on"), JSON.stringify(L.news)); assert.ok(L.seen()); L.run(9); L.whole("after both"); });
test("two rounds about his head make him dizzy, and he ends on his feet", () => { const L = land("john"), c = L.page(L.joint("head")), pts: [number, number, number][] = []; for (let i = 0; i <= 40; i++) pts.push([i * 0.05, c.x + 92 * Math.cos(i * 0.42), c.y + 92 * Math.sin(i * 0.42)]); L.hand(pts); assert.equal(L.news[0]?.toy, "circle", JSON.stringify(L.news)); let low = 9; L.run(9, () => { low = Math.min(low, L.joint("head").y); }); assert.ok(low < HOME.y - 0.2, "he never sat down"); L.whole("dizzy"); });
