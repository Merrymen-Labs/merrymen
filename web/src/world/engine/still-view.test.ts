/** Whoever sees the painted world sees the same people as large and in the same place as in the drawn one: its pictures are held against the real corners and their real camera. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3 } from "three";
import type { Low, PlaceId } from "./api";
import type { Corner, Tools } from "./corner";
import { atOnce } from "./chores";
import { within } from "./reach";
import { make as fire } from "./scenery/fire";
import { Home } from "./scenery/home";
import { Land } from "./scenery/land";
import { make as market } from "./scenery/market";
import { make as soil } from "./scenery/soil";
import { make as tent, ROW } from "./scenery/tent";
import { seenOf, spotOn, viewOf, type Ask } from "./still-view";
import { STILLS } from "./stills";
import { paper } from "./test-body";
import { bareStage } from "./test-stage";

/** Window, and how high the piece over the hill is. */
const WINDOWS = [[390, 844, 470], [390, 664, 330], [430, 740, 402], [360, 560, 250], [768, 1024, 620], [844, 390, 380], [932, 430, 430], [960, 400, 400], [1280, 720, 720], [1440, 900, 900], [1920, 1080, 1080], [2560, 1300, 1300]] as const;
const SPOTS: Record<PlaceId, readonly string[]> = { home: ["", "glass", "talk", "play"], market: ["", "list", "coin"], agents: ["", "path", "page", "field"], money: ["", "in", "out", "sign", "wall", "belt", "keys", "hut"], settings: ["", "face", "dress", ...ROW] };
const lowIn = (w: number, h: number): Low => (w >= 900 ? 0 : h <= 600 ? 2 : h <= 800 ? 1 : 0);

type Real = { stage: ReturnType<typeof bareStage>; corners: Record<PlaceId, Corner>; now: { wide: boolean; low: Low } };
const made = new Map<boolean, Real>();
/** The real corners, once as they are built for a phone and once for a wide window. */
function real(wide: boolean): Real {
  const had = made.get(wide); if (had) return had; const stage = bareStage(390, 470), now = { wide, low: 0 as Low }, t = { stage, land: new Land(stage.light, stage.air), wide: () => now.wide, low: () => now.low, calm: () => true } as unknown as Tools;
  const r: Real = { stage, now, corners: { home: new Home(t), market: atOnce(market(t)), agents: atOnce(fire(t)), money: atOnce(soil(t)), settings: atOnce(tent(t)) } }; made.set(wide, r); return r;
}
function each(see: (o: { why: string; ask: Ask; corner: Corner; stage: Real["stage"] }) => void) {
  paper(); for (const [w, h, room] of WINDOWS) {
    // Some corners ask the window itself how wide it is.
    Object.defineProperty(globalThis, "window", { value: { innerWidth: w, innerHeight: h, devicePixelRatio: 2 }, configurable: true });
    const wide = w >= 900, low = lowIn(w, h), { stage, corners, now } = real(wide); now.low = low; stage.words = wide ? 0 : 120; stage.free({ x: 0, y: 0, w, h: room }, true);
    for (const place of Object.keys(SPOTS) as PlaceId[]) for (const spot of SPOTS[place]) see({ why: `${place}/${spot || "front"} in ${w}x${h}`, corner: corners[place], stage, ask: { place, spot, room: { x: 0, y: 0, w, h: room }, wide, low, words: stage.words } });
  }
}

test("the sums of the cameras in shots.ts are those of the real corners, in every window", () => each(({ why, ask, corner }) => {
  corner.stand(ask.spot); const real = corner.shot(ask.spot), [name, mine] = seenOf(ask), one = ask.room.h / real.tall, near = (a: number, b: number, most: number, what: string) => assert.ok(Math.abs(a - b) <= most, `${why}: ${what} is ${b.toFixed(3)} in the drawn world and ${a.toFixed(3)} in shots.ts`);
  near(ask.room.h / mine.tall, one, 0.5, "how large he is"); near(mine.side ?? 0.5, real.side ?? 0.5, 0.002, "how far to the side");
  // The land of a coin is laid by its floor and not by the middle of the picture.
  if (name === "coin") return near(mine.low! * ask.room.h, (real.low! * real.tall + real.at[1] - 8) * one, 0.5, "where the floor is");
  mine.at.forEach((v, i) => near(v, real.at[i]!, 0.004, `the point looked at (${"xyz"[i]})`)); near(mine.low ?? 0.5, real.low ?? 0.5, 0.002, "how far down"); near(mine.pitch ?? 0, real.pitch ?? 0, 0.002, "from how high"); near(mine.yaw ?? 0, real.yaw ?? 0, 0.02, "from which side");
}));

test("a picture reaches from one side of the room to the other, with its mirror image where a window lies on its side; it stands on the same ground, and nobody's head is cut off", () => each(({ why, ask, corner, stage }) => {
  const v = viewOf(ask), { still } = v; const long = still.w * v.k, lies = ask.room.w > ask.room.h * 1.9; assert.ok(v.x <= (lies ? long : 0) + 0.5 && v.x + long * (lies ? 2 : 1) >= ask.room.w - 0.5, `${why}: bare at the side`); assert.ok(v.y < ask.room.h * 0.5, `${why}: it only begins at ${v.y.toFixed(0)}`);
  assert.ok(v.y + still.h * v.k > ask.room.h - 0.12 * ask.room.w - 6, `${why}: it ends ${(ask.room.h - v.y - still.h * v.k).toFixed(0)} above the hill`);
  if (ask.place !== "agents" && v.name !== "coin") { const [, q, ground] = seenOf(ask), one = ask.room.h / q.tall, top = (o: number) => ask.room.h * (q.low ?? 0.5) + (q.at[1] - ground - 1.12) * o; assert.ok(spotOn(v, q.at[0], ground + 1.12, q.at[2]).y > Math.min(0, top(one)) - 0.06 * one, `${why}: the head is cut off`); }
  // The same point of the ground, through the real camera and in the picture.
  corner.stand(ask.spot); const q = corner.shot(ask.spot); if (v.name === "coin" || ask.spot === "face") return; stage.look(q, true); stage.aim(0); const [, , ground] = seenOf(ask), foot = new Vector3(q.at[0], ground, q.at[2]).project(stage.cam), x = ((foot.x + 1) / 2) * ask.room.w, y = ((1 - foot.y) / 2) * ask.room.h, mine = spotOn(v, q.at[0], ground, q.at[2]), one = ask.room.h / q.tall;
  assert.ok(Math.abs(mine.x - x) < 0.04 * one, `${why}: ${(mine.x - x).toFixed(1)} px beside it`); assert.ok(Math.abs(mine.y - y) < 0.05 * one, `${why}: ${(mine.y - y).toFixed(1)} px over or under it`);
}));

test("every picture knows where it was looked at from, and points and people lie in it", () => {
  for (const [name, s] of Object.entries(STILLS)) { assert.match(s.src, /still-[a-z-]+\.avif$/, name); assert.ok(s.w > 300 && s.h > 300, name); for (const v of [...s.cam.at, ...s.cam.turn, ...s.eye, ...s.at]) assert.ok(Number.isFinite(v), name); }
});

/** What stands over the hill is a strip there: 150 of 390 points while a stranger reads, twice that when he is alone. */
const ROOMS: readonly (readonly [number, number, readonly number[]])[] = [[390, 664, [250, 330, 664]], [844, 390, [150, 235, 380]], [932, 430, [170, 260, 430]], [1440, 900, [560, 900]], [2560, 1080, [700, 1080]], [3440, 1440, [900, 1440]]];
test("however wide and low the window is, no other place grows into the picture while somebody stands at Home", () => {
  paper(); for (const [w, h, rooms] of ROOMS) for (const room of rooms) {
    Object.defineProperty(globalThis, "window", { value: { innerWidth: w, innerHeight: h, devicePixelRatio: 2 }, configurable: true }); const wide = w >= 900, { stage, corners, now } = real(wide); now.low = lowIn(w, h); stage.words = wide ? 0 : 120; stage.free({ x: 0, y: 0, w, h: room }, true);
    for (const spot of SPOTS.home) {
      corners.home.stand(spot); stage.look(corners.home.shot(spot), true); stage.aim(0);
      // The chamber lies in the earth and the market high over it: a window as tall as a wall orders them too, and sees neither.
      for (const id of (h > 1000 ? ["agents", "settings"] : ["market", "agents", "money", "settings"]) as PlaceId[]) assert.ok(!within(corners[id].box, stage.cam.position.x, stage.spotY, stage.half(4) + 0.6, stage.tall), `${id} is drawn at home/${spot || "front"} in ${w}x${h} with ${room} over the hill`);
    }
  }
});
