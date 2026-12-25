/**
 * WHO STANDS IN THE PAINTED WORLD, WHERE, AND DOING WHAT. The same corners and the same seats as in the drawn one, as one
 * moment of each. Nobody is put into a picture who is not there: a coin's page has its empty land, and a fire that belongs
 * to others has only them round it.
 */
import type { Look } from "../look";
import type { Facts, How, PlaceId, Pose, Seat } from "./api";
import type { Mood } from "./face";
import type { Move } from "./moves";
import { STILLS, type Still } from "./stills";
import { BEFORE, FIELD_X, FIRE, PAGE_X, PATH_X, TENT_X } from "./shots";
import { spotIn, type View } from "./still-view";

type P3 = readonly [number, number, number];
/** One moment of a movement: which, how far into it, and with what face. */
export type Moment = { does: Move; t: number; mood: Mood; /** What they look at; left out, whoever looks at them. */ sees?: P3; /** Both hands open and empty. */ open?: boolean };
export type Folk = Moment & {
  /** "me", or an id at the fire; yours has both there. */ id: string; seat?: string; look: Look | null; at: P3; yaw: number;
  /** The fire is that way (x, z) and so near (0 to 1): it lights them instead of the evening. */ fire?: P3;
  /** Between the fire and whoever looks. */ front?: boolean; /** Small in the picture and one of many: heavier lines, a coarser sheet for the face. */ small?: boolean;
};

const m = (does: Move, mood: Mood, t = 0.8, sees?: P3): Moment => (sees ? { does, mood, t, sees } : { does, mood, t });
/** One moment for everything he can be like at Home (see `POSES` in `scenery/home.ts`). */
export const MOMENTS: Record<Pose, Moment> = {
  you: m("idle", "calm"), up: m("idle", "glad"), wait: m("idle", "wonder"), think: m("think", "think", 1.2), talk: m("talk", "bright", 1.1), listen: m("listen", "wonder"), fold: m("fold", "firm"), gate: m("fold", "calm"), wall: m("lean", "calm"),
  belt: m("idle", "worry"),
  bow: m("fold", "firm"), lantern: m("lantern", "worry"), dark: m("lantern", "sad"), bag: { ...m("palms", "worry"), open: true }, count: m("sit", "think", 0.8, [0.05, 0, 0.7]), sit: m("sit", "calm"), asleep: m("sit", "sleep", 0.8, [0, -0.2, 0.7]),
  shade: m("peer", "wonder", 0.9), shrug: { ...m("palms", "worry"), open: true }, empty: { ...m("palms", "sad"), open: true }, sky: m("idle", "wonder", 0.8, [1.6, 3.4, 1.4]), stone: m("idle", "wonder"),
};
/** What he does in the other corners. Where the drawn world puts a thing into his hands that is not in the picture, he only looks at it. */
const CORNERS: Record<string, Moment> = {
  market: m("lean", "bright", 0.8, [1.4, 9.6, 0.9]), money: m("sit", "glad"), "money-in": m("idle", "wonder", 0.8, [0.8, -5.72, 0.75]), "money-out": m("crouch", "calm", 0.8, [0.95, -6.35, 0.5]), "money-sign": m("idle", "calm"), "money-wall": m("lean", "calm"), "money-belt": m("idle", "firm"), "money-keys": m("idle", "wonder", 0.8, [1.5, -5.84, 0.75]), "money-hut": m("peer", "wonder", 0.9, [2.2, -6.39, -0.6]),
  tent: m("proud", "bright"), "tent-mirror": m("think", "calm", 1.2, [8.58, 0.86, 0]), "tent-gate": m("think", "calm", 1.2, [10.6, 0.72, -0.58]), "tent-stall": m("think", "wonder", 1.2, [12.4, 0.84, 0.3]), "tent-bow": m("fold", "firm", 0.8, [15.595, 0.7, -0.07]), "tent-bird": m("idle", "bright", 0.8, [17.72, 1.2, -0.5]), "tent-keys": m("idle", "bright", 0.8, [19, 0.6, 0.3]), "tent-letter": m("think", "think", 1.2, [21.223, 0.73, -0.29]), "tent-net": m("idle", "wonder", 0.8, [23.9, 0.95, -0.1]), "tent-lamp": m("idle", "wonder", 0.8, [25.4, 0.62, 0.3]), "tent-bell": m("idle", "bright", 0.8, [28.42, 0.95, -0.3]), "tent-box": m("ponder", "firm", 1, [30.46, 0.72, 0.33]),
};

type Place = readonly [number, number, number];
/** Seats round the fire, from its middle: x, z, how far they turn. The first is yours. */
const NARROW: readonly Place[] = [[-1.05, 0.36, 46], [-0.8, -0.46, 40], [-0.34, -0.92, 18], [0.34, -0.92, -18], [0.8, -0.46, -40], [1.05, 0.36, -46]], BROAD: readonly Place[] = [[-1.74, 0.46, 46], [-1.52, -0.24, 48], [-1.14, -0.76, 36], [-0.72, -1.06, 24], [-0.29, -1.18, 9], [0.33, -1.18, -10], [0.78, -1.03, -25], [1.22, -0.68, -38], [1.66, 0.1, -50]];
const FILL_NARROW = [3, 2, 4, 5, 1], FILL_BROAD = [5, 4, 3, 6, 2, 7, 8, 1], UP = 0.5 + FIRE.ground;
/** Yours first, then whoever is awake, then the sleepers; nearest to the fire first. */
function seated(seats: readonly Seat[], wide: boolean): { seat: Seat | null; place: Place }[] {
  const P = wide ? BROAD : NARROW, fill = wide ? FILL_BROAD : FILL_NARROW, mine = seats.find((s) => s.mine), others = seats.filter((s) => !s.mine).slice(0, P.length - 1).sort((a, b) => Number(a.doing === "asleep") - Number(b.doing === "asleep"));
  return [...(mine || !seats.length ? [{ seat: mine ?? null, place: P[0]! }] : []), ...others.flatMap((seat, i) => (fill[i] === undefined ? [] : [{ seat, place: P[fill[i]!]! }]))];
}
/** How far the picture has to reach to both sides of the fire, so that nobody is cut in two. */
export function ringOf(seats: readonly Seat[], wide: boolean): readonly [number, number] | undefined {
  if (!seats.length) return undefined; const P = wide ? BROAD : NARROW, all = seated(seats, wide), of = (l: typeof all) => { let a = Math.min(P[0]![0], -0.4), b = 0.4; for (const { place } of l) { a = Math.min(a, place[0]); b = Math.max(b, place[0]); } return [a, b] as const; }, [a0, a1] = of(all.filter((q) => q.seat?.doing !== "asleep")), [x0, x1] = of(all); return [a0 + (x0 - a0) * 0.85, a1 + (x1 - a1) * 0.85];
}

export type Asked = { place: PlaceId; spot: string; look: Look | null; how: How; seats: readonly Seat[]; wide: boolean; tent?: Facts["tent"] | undefined; /** Whose mouth is open, and over what. */ says?: { id: string; words: string } | null; /** How wide the window is. */ w: number };
const rad = (d: number) => (d * Math.PI) / 180;
export function folkOf(a: Asked, v: View): Folk[] {
  const { place, spot, look, seats, wide } = a, s: Still = v.still, talks = (id: string) => (a.says?.id === id ? a.says.words : null), said = (q: Folk, id: string): Folk => { const w = talks(id); if (w === null) return q; const sat = q.does === "sit"; return { ...q, does: sat ? "sitTalk" : q.does === "idle" ? "talk" : q.does, t: 1.1, mood: q.id === "me" && place === "home" ? q.mood : /!/.test(w) ? "bright" : q.mood }; };
  if (place === "home") return [said({ id: "me", look, at: s.at, yaw: 0.3, ...MOMENTS[a.how.pose] }, "me")];
  if (place === "market") { if (v.name === "coin") return []; const list = spot === "list"; return [said({ id: "me", look, at: list ? [0.08, 8.5, 0] : s.at, yaw: list ? 0.57 : 0.92, ...CORNERS.market!, ...(list ? { mood: "calm" as const } : {}) }, "me")]; }
  if (place !== "agents") {
    const of = CORNERS[v.name] ?? MOMENTS.you, glass = v.name === "tent-mirror" ? (BEFORE[spot] ?? BEFORE.mirror!) : null, turn = a.tent?.turn ?? 0; if (!glass) return [said({ id: "me", look, at: s.at, yaw: s.yaw, ...of }, "me")];
    // Before the mirror a finger turns him; on the page of his face he looks out of the picture.
    const at: P3 = [TENT_X + glass[0], 0.5, glass[1]]; return [said(spot === "face" ? { id: "me", look, at, yaw: s.turned + 0.02 + turn, does: "idle", t: 0.8, mood: "bright" } : { id: "me", look, at, yaw: 0.66 + turn, does: of.does, t: of.t, mood: of.mood, ...(turn ? {} : { sees: of.sees! }) }, "me")];
  }
  const own = seats.some((q) => q.mine);
  if (spot === "path" || spot === "page") {
    const first = seats[0], who = first && !first.mine ? first : null, rests = first?.doing === "asleep", path = spot === "path", at: P3 = path ? [PATH_X + 0.24, UP, 0.16] : [PAGE_X, 1.1485, rests ? -0.52 : -0.12], sleeps = rests && !path;
    return [said({ id: who?.id ?? "me", look: who?.look ?? look, at, yaw: path ? -0.1 : 0.06, does: sleeps ? "sit" : "idle", t: 0.8, mood: rests ? "sleep" : path ? "bright" : "calm", ...(sleeps ? { sees: [PAGE_X, 0.6, 0.3] as P3 } : {}), fire: path ? [-0.75, 0.25, 0.92] : [0.62, 0.5, 0.92] }, who?.id ?? "me")];
  }
  if (spot === "field") {
    if (!own) return []; // He stands at the left edge of the page, whatever its width.
    const mid = spotIn(v.name, FIELD_X, UP, 0.3), x = FIELD_X - ((v.x + mid.x * v.k) / (mid.unit * v.k)) + 0.25; return [{ id: "me", look, at: [x, UP, 0.3], yaw: 0.85, does: "idle", t: 0.8, mood: "calm", sees: [FIELD_X, 0.7, -1.4], fire: [0.7, 0.4, 0.8] }];
  }
  return seated(seats, wide).map(({ seat, place: [x, z, deg] }) => {
    const at: P3 = [FIRE.x + x, UP, FIRE.z + z], far = Math.hypot(x, z), id = !seat || seat.mine ? "me" : seat.id, asleep = seat?.doing === "asleep", yaw = rad(deg);
    return said({ id, look: !seat || seat.mine ? look : seat.look, at, yaw, does: "sit", t: 0.8 + ((Math.abs(x) * 7.3) % 1.4), mood: asleep ? "sleep" : "calm", sees: asleep ? [at[0] + Math.sin(yaw) * 0.4, at[1] - 0.55, at[2] + 0.45] : [FIRE.x, 0.7, FIRE.z], fire: [-x, -z, Math.max(0.25, 1 - Math.max(0, far - 1.1) / 2.6)], front: z > 0, small: true, ...(seat ? { seat: seat.id } : {}) }, seat && talks("me") === null ? seat.id : id);
  });
}
