/** Who is in the painted pictures: whoever is there in the drawn world, in the same places, and nobody else. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { lookFrom } from "../look";
import type { Pose, Seat } from "./api";
import { folkOf, MOMENTS, ringOf, type Asked } from "./still-folk";
import { viewOf } from "./still-view";
import { STILLS, type StillName } from "./stills";
import { realMoves } from "./test-body";

const me = lookFrom(7), room = { x: 0, y: 0, w: 390, h: 560 };
const seats = (others: number, sleepers = 0, mine = true): Seat[] => [...(mine ? [{ id: "own", look: me, doing: "awake", mine: true } as Seat] : []), ...Array.from({ length: others }, (_, i): Seat => ({ id: `s${i}`, look: lookFrom(100 + i), doing: i >= others - sleepers ? "asleep" : "awake" }))];
function asked(o: Partial<Asked>) { const a: Asked = { place: "home", spot: "", look: me, how: { pose: "you" }, seats: [], wide: false, w: room.w, ...o }, ring = a.place === "agents" && !a.spot ? ringOf(a.seats, a.wide) : undefined, v = viewOf({ place: a.place, spot: a.spot, room, wide: a.wide, low: 0, words: 0, ...(ring ? { ring } : {}) }); return { v, folk: folkOf(a, v) }; }

test("there is one moment for everything somebody can be like, and each is out of a movement there is", () => { const all = Object.entries(MOMENTS); assert.equal(all.length, 22); for (const [pose, m] of all) { assert.ok(realMoves().has(m.does), `${pose}: ${m.does}`); assert.ok(m.t >= 0 && (realMoves().neutral(m.does).loop || m.t <= realMoves().secs(m.does)), pose); } });

test("at Home stands whoever lives there, dressed as they are, in every pose", () => { for (const pose of Object.keys(MOMENTS) as Pose[]) { const { folk } = asked({ how: { pose } }); assert.equal(folk.length, 1); assert.equal(folk[0]!.id, "me"); assert.equal(folk[0]!.look, me); assert.equal(folk[0]!.does, MOMENTS[pose].does); } });

test("nobody is put into a picture who is not there", () => {
  assert.deepEqual(asked({ place: "market", spot: "coin" }).folk, [], "a coin's page has its empty land"); assert.deepEqual(asked({ place: "agents", spot: "field" }).folk, [], "and so has the field of somebody without an agent");
  const others = asked({ place: "agents", seats: seats(3, 0, false) }).folk; assert.deepEqual(others.map((f) => f.id).sort(), ["s0", "s1", "s2"], "at a fire of others sit only they"); assert.ok(!others.some((f) => f.look === me));
  const page = asked({ place: "agents", spot: "page", seats: [{ id: "x9", look: lookFrom(5), doing: "asleep" }] }).folk; assert.equal(page.length, 1); assert.equal(page[0]!.id, "x9"); assert.equal(page[0]!.mood, "sleep"); assert.equal(page[0]!.does, "sit");
});

test("round the fire everybody has a seat of their own, whoever sleeps is seated last, and yours is always the first", () => {
  for (const wide of [false, true]) for (let n = 0; n <= 12; n++) for (const sleepers of [0, Math.min(2, n)]) {
    const { folk } = asked({ place: "agents", seats: seats(n, sleepers), wide }), at = folk.map((f) => f.at.join()); assert.equal(new Set(at).size, at.length, `${n} at a fire, wide ${wide}`); assert.equal(folk.length, Math.min(n + 1, wide ? 9 : 6)); assert.equal(folk[0]!.id, "me"); assert.equal(folk[0]!.seat, "own");
    for (const f of folk) { assert.equal(f.does, "sit"); assert.equal(f.mood === "sleep", seats(n, sleepers).find((q) => q.id === f.seat)!.doing === "asleep"); assert.ok(f.small); }
    const rests = folk.map((f) => Number(f.mood === "sleep")); assert.deepEqual(rests, [...rests].sort());
    // Taking somebody in moves nobody of those who sit nearer than they.
    if (n && n < (wide ? 8 : 5) && !sleepers) { const less = asked({ place: "agents", seats: seats(n - 1), wide }).folk; for (const f of less) assert.deepEqual(folk.find((q) => q.id === f.id)!.at, f.at); }
  }
  assert.equal(ringOf([], false), undefined); const [a, b] = ringOf(seats(1), false)!, [c, d] = ringOf(seats(5), false)!; assert.ok(c <= a && d >= b, "more people take more room");
});

test("whoever speaks is seen speaking, sitting or standing, and nobody else is", () => {
  const { folk } = asked({ place: "agents", seats: seats(3), says: { id: "s1", words: "Sold it!" } }); for (const f of folk) assert.equal(f.does, f.id === "s1" ? "sitTalk" : "sit"); assert.equal(folk.find((f) => f.id === "s1")!.mood, "bright");
  assert.equal(asked({ says: { id: "me", words: "I looked, and did not buy." } }).folk[0]!.does, "talk"); assert.equal(asked({ how: { pose: "fold" }, says: { id: "me", words: "No." } }).folk[0]!.does, "fold", "arms stay as they are"); assert.equal(asked({ says: { id: "somebody", words: "Hello" } }).folk[0]!.does, "idle");
});

test("before the mirror a finger turns them, and in every corner of the tent and under the ground somebody stands", () => {
  const spots = (Object.keys(STILLS) as StillName[]).filter((n) => /^(tent|money)/.test(n)).map((n) => n.replace(/^(tent|money)-?/, "").replace(/^/, n.startsWith("tent") ? "settings:" : "money:")); assert.equal(spots.length, 20);
  for (const s of spots) { const [place, spot] = s.split(":") as ["settings" | "money", string], { folk, v } = asked({ place, spot }); assert.equal(folk.length, 1, s); assert.ok(v.name.startsWith(place === "settings" ? "tent" : "money"), s); assert.ok(realMoves().has(folk[0]!.does)); }
  const before = (turn: number) => asked({ place: "settings", spot: "mirror", tent: { turn } as Asked["tent"] }).folk[0]!.yaw; assert.ok(Math.abs(before(1.2) - before(0) - 1.2) < 1e-9);
});
