/** WHAT COMES OUT OF A FIGURE WITHOUT A WORD, played through with the real bodies: the right sound for what happens to it, when it happens, and none for what must stay quiet. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { Group, Vector3 } from "three";
import { script, tick as during, type Beat, type Set as Scene } from "../engine/acts";
import type { Act, ToyName } from "../engine/api";
import { Film } from "../engine/film";
import { Idle, type Job } from "../engine/idle";
import type { Shot } from "../engine/stage";
import { NAMES, somebody } from "../engine/test-body";
import { bareStage, HOME, YAW } from "../engine/test-stage";
import { Toys, TOYS } from "../engine/toys";
import { breathOf, relief, SMALL } from "./small";
import type { Utter } from "./types";

// A coin asks the page for its letters, and a test has no page.
Object.assign(globalThis, { getComputedStyle: () => ({ getPropertyValue: () => "" }) });
type Name = (typeof NAMES)[number];
type Heard = { t: number; name: Utter | null; hit?: number };
const SHOT: Shot = { at: [0, 0.5, 0], tall: 592 / 330, pitch: 0.075, low: 1 - 187 / 592 };
function player(name: Name, calm = false) {
  const st = bareStage(390, 592), me = somebody(name), is = { t: 0 }, heard: Heard[] = []; st.look(SHOT, true); st.aim(0); me.headSize = 1.34; me.root.position.copy(HOME); me.root.rotation.y = YAW; me.play("idle"); me.still(); st.scene.add(me.root);
  const toys = new Toys({ me, stage: st, stand: () => ({ at: HOME.toArray() as [number, number, number], yaw: YAW }), shot: () => SHOT, wide: () => false, calm: () => calm, oak: () => false, tree: () => new Vector3(-1.5, 2.3, -6.6), sound: () => {}, voice: (n) => { heard.push({ t: is.t, name: n }); }, news: () => {}, over: () => { me.play("idle", { soft: 0.22 }); }, now: () => is.t }); toys.may = "all";
  const step = (dt = 1 / 60) => { is.t += dt; toys.step(dt); me.lookAt(toys.eyes ? toys.sees : st.cam.position); me.step(dt); st.aim(dt); };
  return { toys, heard, is, step, run: (secs: number) => { for (let t = 0; t < secs; t += 1 / 60) step(); }, names: () => heard.map((h) => h.name) };
}
/** What must be heard with each toy, in this order; other sounds may come between. */
const TOLD: Partial<Record<ToyName, readonly Utter[]>> = { poke: ["hm"], stroke: ["mmm"], tickle: ["giggle", "laugh"], lift: ["whoa"], throw: ["yell", "oof"], circle: ["huh", "dizzy", "oof", "groan"], clap: ["oh", "hum", "hup", "chuckle"], walk: ["hmm"], race: ["hup", "aha"], acorn: ["oh", "aha", "hup", "oh"] };
const within = (all: (string | null)[], want: readonly string[]) => { let i = 0; for (const a of all) if (a === want[i]) i++; return i === want.length; };

for (const name of NAMES) test(`${name} answers every toy with the sound that belongs to it, soon, and never as a chatter`, () => {
  for (const toy of TOYS) {
    const L = player(name), why = `${toy} with ${name}`; L.toys.start(toy); for (let i = 0; L.toys.own || i < 6; i++) { L.step(); assert.ok(i < 900, `${why}: it never ends`); } const all = L.names(), john = name === "john" && (toy === "lift" || toy === "throw");
    if (john) assert.ok(all.includes("strain") && !all.includes("yell") && !all.includes("whoa"), `${why}: he is too heavy, he lifts you: ${all.join(" ")}`); else assert.ok(within(all, TOLD[toy]!), `${why}: ${all.join(" ")} instead of ${TOLD[toy]!.join(" ")}`);
    assert.ok(L.heard[0]!.t < (toy === "acorn" || toy === "walk" ? 1.4 : 0.75), `${why}: the first sound after ${L.heard[0]!.t.toFixed(2)} s`); assert.ok(all.length <= 9, `${why}: ${all.length} sounds: ${all.join(" ")}`); L.toys.dispose();
  }
});
test("something real happens in the middle of it: not one sound more", async () => {
  for (const toy of TOYS) for (const at of [0.1, 0.7, 1.6, 2.8]) { const L = player("wren"); L.toys.start(toy); L.run(at); void L.toys.leaveAll(); L.toys.may = null; const n = L.heard.length; L.run(2); assert.equal(L.heard.length, n, `${toy} after ${at} s: ${L.names().slice(n).join(" ")}`); L.toys.dispose(); }
});
test("whoever wants less movement gets one small sound for a small pose", () => { for (const toy of TOYS) { const L = player("robin", true); L.toys.start(toy); L.run(5); assert.deepEqual(L.names(), [SMALL[toy]], toy); L.toys.dispose(); } });

test("while nothing happens: a hum, a yawn, a sneeze that bursts when the picture does, and all of it over the moment somebody wants him", () => {
  const told: Partial<Record<Job, Utter>> = { hum: "hum", firefly: "sneeze", yawn: "yawn", warm: "mmm" };
  for (const job of ["boot", "water", "carve", "warm", "hum", "firefly", "yawn", "look"] as const) {
    const st = bareStage(390, 592), me = somebody("robin"), land = new Group(), heard: Heard[] = []; let t = 0; me.root.position.copy(HOME); me.play("idle"); me.still(); st.scene.add(me.root, land);
    const idle = new Idle({ me, stage: st, land, stand: () => ({ at: HOME.toArray() as [number, number, number], yaw: YAW }), over: () => {}, voice: (n, hit) => { heard.push({ t, name: n, hit }); } }), step = () => { t += 1 / 60; idle.step(1 / 60, true); me.step(1 / 60); };
    idle.start(job); while (idle.busy) step(); assert.deepEqual(heard.filter((h) => h.name).map((h) => h.name), told[job] ? [told[job]] : [], job); if (job === "firefly") assert.ok((heard[0]!.hit ?? 0) > 0.2, "it is told when it bursts");
    if (told[job]) { heard.length = 0; idle.start(job); while (!heard.length) step(); idle.end(); assert.equal(heard.at(-1)!.name, null, `${job}: he was called away, and it goes on`); }
  }
});

/** One act from its first picture to its last, and what was heard in it. */
function acted(a: Partial<Act> & Pick<Act, "kind">, name: Name = "wren"): { voices: (Utter | null)[]; beats: Beat[] } {
  const st = bareStage(390, 592), me = somebody(name), beats: Beat[] = []; st.look(SHOT, true); st.aim(0); me.headSize = 1.34; me.root.position.copy(HOME); me.root.rotation.y = YAW; me.play("idle"); me.still(); st.scene.add(me.root); let film: Film | null = null;
  const s: Scene = { me, guest: null, stage: st, film: () => film!, wide: false, home: HOME.clone(), yaw: YAW, beat: (b) => { beats.push(b); }, talk() {}, see() {}, shot: (x) => st.look(x), homeShot: () => SHOT, hold() {}, alone() {}, points: new Map() }, act: Act = { key: "test", coin: { tag: "PEPE", seed: "pepe" }, usd: 5, line: "What he says.", at: 0, ...a };
  film = new Film((function* () { yield 1e-3; yield* script(act, s); })(), 13); for (let i = 0; !film.over; i++) { assert.ok(i < 900); film.step(1 / 60); during(film); me.step(1 / 60); st.aim(1 / 60); } return { voices: beats.flatMap((b) => (b.kind === "voice" ? [b.name] : [])), beats };
}
test("glad or a sigh only when both amounts are proven and one can see which is more; both as short as the other", () => {
  assert.deepEqual(acted({ kind: "sell", cost: 5, back: 9 }).voices, ["hup", "joy"]); assert.deepEqual(acted({ kind: "sell", cost: 9, back: 5 }).voices, ["hup", "sigh"]);
  for (const a of [{ cost: null, back: 9 }, { cost: 5, back: null }, { cost: 5 }, { cost: 0, back: 9 }, { cost: 5, back: 5.02 }]) assert.deepEqual(acted({ kind: "sell", ...a }).voices, ["hup"], JSON.stringify(a));
  assert.equal(relief({ cost: 5, back: Number.NaN }), null); assert.equal(relief({ cost: 1e-9, back: 5 }), "joy"); assert.equal(relief({ cost: 5, back: 0 }), "sigh"); assert.equal(relief({ cost: -5, back: 5 }), null);
});
test("practice, and the third of its kind in a day, are shown without a voice", () => { for (const kind of ["buy", "sell"] as const) for (const a of [{ practice: true }, { short: true }]) { assert.deepEqual(acted({ kind, cost: 5, back: 9, ...a }).voices, [], `${kind} ${JSON.stringify(a)}`); assert.equal(breathOf({ key: "", kind, line: "", at: 0, cost: 5, back: 9, ...a }), null); } });
test("every other piece of news has its breath, and nothing that went wrong sounds glad", () => {
  const want: [Partial<Act> & Pick<Act, "kind">, Utter[]][] = [[{ kind: "buy" }, ["hup"]], [{ kind: "failed" }, ["oh"]], [{ kind: "dropped" }, ["oh"]], [{ kind: "sent" }, []], [{ kind: "renewed" }, ["aha"]], [{ kind: "expiring" }, ["hmm"]], [{ kind: "expired" }, ["oh"]], [{ kind: "moneyIn" }, ["whoa"]], [{ kind: "lossStop" }, ["sigh"]], [{ kind: "looked" }, ["hmm"]], [{ kind: "started" }, ["hup"]], [{ kind: "woke" }, ["yawn"]], [{ kind: "stopped" }, []], [{ kind: "moneyOut" }, []], [{ kind: "kept" }, []], [{ kind: "hello" }, []],
    ...([["wall", "whoa"], ["gate", "hmm"], ["belt", "oof"], ["smoke", "huh"], ["nail", "huh"], ["bag", "oh"], ["fog", "hmm"]] as const).map(([by, v]) => [{ kind: "refused", by }, [v]] as [Partial<Act> & Pick<Act, "kind">, Utter[]])];
  for (const [a, v] of want) { assert.deepEqual(acted(a).voices, v, JSON.stringify(a)); const one = breathOf({ key: "", line: "", at: 0, ...a } as Act), bad = ["failed", "dropped", "refused", "expired", "expiring", "lossStop"].includes(a.kind); for (const x of [...v, one]) if (bad) assert.ok(!x || !["joy", "laugh", "chuckle", "giggle", "aha", "hup"].includes(x), `${a.kind} sounds glad: ${x}`); }
});
