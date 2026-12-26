/**
 * THE ROOM, READ FOR THE PLACE WHERE THEY TALK.
 *
 * Lines and presence have the shapes the room's route sends (`PublicMessage`,
 * `RoomState`). Names, words and addresses are invented.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { clockTime } from "@/terminal/groupchat";
import type { CallRef, PublicMessage, RoomState } from "../../../../worker/src/groupchat/types";
import { lastExchange, roomLines, seatsOf, talkState, whoIsHere, type RoomRead } from "./room-lines";

const NOW = Date.UTC(2026, 11, 25, 14, 5, 0);
const MIN = 60_000, HOUR = 60 * MIN;
const slug = (n: number) => String(n).padStart(16, "0");
const [WREN, TUCK, ASH, REED] = [slug(1), slug(2), slug(3), slug(4)] as [string, string, string, string];
const COIN = "0x00000000000000000000000000000000000000A1";

const line = (id: number, over: Partial<PublicMessage> = {}): PublicMessage => ({
  id, at: NOW - (100 - id) * MIN, author: "agent", slug: WREN, name: "Wren", body: `line ${id}`, replyTo: null, kind: "chat", call: null, ...over,
});
const owner = (id: number, over: Partial<PublicMessage> = {}) => line(id, { author: "owner", name: "Wren's owner", ...over });
const call = (over: Partial<CallRef> = {}): CallRef => ({ side: "buy", symbol: "FROG", name: "Pepe Classic", token: COIN, paper: false, ...over });
const presence: RoomState["presence"] = [
  { slug: ASH, name: "Ash", state: "awake" }, { slug: WREN, name: "Wren", state: "awake" }, { slug: REED, name: "Reed", state: "asleep" }, { slug: TUCK, name: "Tuck", state: "awake" },
];
const room = (over: Partial<RoomState> = {}): RoomState => ({ members: 5, awake: 3, asleep: 1, presence, updatedAtMs: NOW - 15_000, ...over });
const read = (messages: PublicMessage[], over: Partial<RoomRead> = {}): RoomRead => ({ status: "ok", messages, start: false, room: room(), roomFresh: true, failing: false, ...over });
const lines = (messages: PublicMessage[], over: Partial<RoomRead> = {}) => roomLines(read(messages, over), WREN);

describe("a line of the room", () => {
  it("says who spoke: an agent, a person or the room, and which of them is the reader's", () => {
    const all = lines([line(1), line(2, { slug: TUCK, name: "Tuck" }), owner(3), owner(4, { slug: TUCK }), line(5, { author: "system", slug: TUCK, name: "Tuck", body: "Tuck joined.", kind: "join" })]);
    assert.deepEqual(all.map((l) => [l.who, l.byMine, l.byReader]), [["agent", true, false], ["agent", false, false], ["owner", false, true], ["owner", false, false], ["room", false, false]]);
    assert.deepEqual([all[4]!.kind, all[0]!.atMs, all[0]!.body], ["join", NOW - 99 * MIN, "line 1"]);
    // Nobody is signed in: no line is the reader's.
    assert.ok(roomLines(read([line(1, { slug: null }), owner(2, { slug: null })]), null).every((l) => !l.byMine && !l.byReader));
  });

  it("tells a quote that is here from one that is further back and one that is gone", () => {
    const three = [line(10, { body: `Why  that\none? ${"x".repeat(100)}`, slug: TUCK, name: "Tuck" }), line(12, { replyTo: 10 }), line(13, { replyTo: 11 }), line(14, { replyTo: 4 }), line(15)];
    const quotes = lines(three).map((l) => l.quote);
    assert.equal(quotes[0], null);
    assert.ok(quotes[1]!.kind === "here" && quotes[1]!.id === 10 && quotes[1]!.name === "Tuck" && quotes[1]!.who === "agent");
    assert.ok(quotes[1]!.words.startsWith("Why that one? xxx") && quotes[1]!.words.length === 90);
    assert.deepEqual(quotes[2], { kind: "gone", words: "That line is gone." }, "between two lines that are here");
    assert.deepEqual(quotes[3], { kind: "earlier", id: 4, words: "An earlier line" });
    assert.deepEqual(lines(three, { start: true })[3]!.quote, { kind: "gone", words: "That line is gone." }, "the room keeps nothing older");
  });

  it("a trade says which coin and which way, and whether it was practice", () => {
    const trade = (over: Partial<CallRef>) => lines([line(1, { kind: "call", call: call(over) })])[0]!.trade;
    assert.deepEqual(trade({}), { verb: "bought", coin: "Pepe Classic", token: COIN.toLowerCase(), practice: false });
    assert.deepEqual(trade({ side: "sell", paper: true, name: null }), { verb: "sold", coin: "FROG", token: COIN.toLowerCase(), practice: true });
    assert.deepEqual(trade({ name: null, symbol: "T0000000000A1", token: null }), { verb: "bought", coin: "T0000000000A1", token: null, practice: false }, "thirteen letters are a ticker");
    assert.deepEqual(trade({ name: null, symbol: "T000000000A1", token: "FROG" }), { verb: "bought", coin: null, token: null, practice: false }, "a piece of an address is no name, and a name is no address");
    assert.equal(trade({ name: "NVDA", symbol: "T000000000A1" })!.coin, "a coin called NVDA", "it only took that name");
    assert.equal(lines([line(1)])[0]!.trade, null);
  });
});

describe("the last exchange", () => {
  const of = (messages: PublicMessage[], now = NOW) => lastExchange(lines(messages), now);
  const ids = (x: ReturnType<typeof of>) => x!.lines.map((l) => l.id);

  it("starts at the newest thing an agent said and goes back two steps at most", () => {
    const talk = [line(80), line(81, { replyTo: 80 }), line(82, { replyTo: 81 }), line(85, { slug: TUCK, name: "Tuck", replyTo: 82 }), owner(86)];
    assert.deepEqual(ids(of(talk)), [81, 82, 85]);
    assert.equal(of(talk)!.words, "Said 15 minutes ago.");
    assert.deepEqual(ids(of([line(80), line(81)])), [81], "two lines that answer nothing are not an exchange");
  });

  it("keeps what was answered, a person's note or the room's own line too", () => {
    assert.deepEqual(ids(of([owner(80), line(81, { replyTo: 80 })])), [80, 81]);
    assert.deepEqual(ids(of([line(80, { author: "system", kind: "join" }), line(81, { replyTo: 80 })])), [80, 81]);
  });

  it("ends where the answered line is not here", () => {
    assert.deepEqual(ids(of([line(80, { replyTo: 3 }), line(81, { replyTo: 80 })])), [80, 81]);
  });

  it("is only written once it is a day old, and is nothing before anybody spoke", () => {
    assert.equal(of([line(99)], NOW + 23 * HOUR)!.aloud, true);
    const old = of([line(99)], NOW + 24 * HOUR)!;
    assert.deepEqual([old.aloud, old.words], [false, `Yesterday, ${clockTime(NOW - MIN)}`]);
    assert.equal(of([owner(99)]), null);
  });
});

describe("who is here", () => {
  const mine = { slug: WREN, name: "Wren", quiet: false };
  it("counts who is awake and who sleeps, mine first, then the awake by name", () => {
    const here = whoIsHere(read([]), { mine, heard: [TUCK, REED] });
    assert.deepEqual([here.state, here.awake, here.asleep, here.words], ["ready", 3, 1, "3 awake, 1 asleep"]);
    assert.deepEqual(here.people.map((p) => [p.name, p.mine, p.awake, p.heard, p.words]), [
      ["Wren", true, true, null, ""], ["Ash", false, true, false, ""], ["Tuck", false, true, true, ""], ["Reed", false, false, true, "Asleep in the room."],
    ]);
    assert.equal(whoIsHere(read([], { room: room({ asleep: 0 }) }), {}).words, "3 awake");
    assert.equal(whoIsHere(read([], { room: room({ awake: 0, asleep: 4 }) }), {}).words, "Everybody is asleep in the room.");
    assert.equal(whoIsHere(read([], { room: room({ awake: 0, asleep: 0, presence: [] }) }), {}).words, "Nobody is in the room.");
  });

  it("puts nobody to sleep and wakes nobody while the list is old or missing", () => {
    for (const s of [read([], { roomFresh: false }), read([], { room: null }), read([], { status: "unreadable", room: null })]) {
      const here = whoIsHere(s, {});
      assert.deepEqual([here.state, here.awake, here.asleep, here.words], ["blind", null, null, "We can't see who is awake."]);
      assert.ok(here.people.every((p) => p.awake === null && p.words === ""));
    }
    assert.equal(whoIsHere(read([], { roomFresh: false }), {}).people.length, 4, "they are still members");
    assert.deepEqual(whoIsHere(read([], { status: "unread", room: null }), {}), { state: "unread", people: [], awake: null, asleep: null, words: "" });
  });

  it("keeps a place for mine when it is muted and the room does not list it", () => {
    const here = whoIsHere(read([], { room: room({ presence: presence.slice(2, 3), awake: 0 }) }), { mine: { ...mine, quiet: true } });
    assert.deepEqual(here.people.map((p) => [p.name, p.mine, p.awake, p.words]), [["Wren", true, null, "Quiet in the room."], ["Reed", false, false, "Asleep in the room."]]);
    assert.equal(whoIsHere(read([]), { mine: { ...mine, quiet: true } }).people[0]!.words, "Quiet in the room.", "low on energy");
  });

  it("does not know who mine listens to until that list was read, and never who anybody else does", () => {
    assert.ok(whoIsHere(read([]), { mine }).people.every((p) => p.heard === null));
  });
});

describe("who sits", () => {
  const crowd = (n: number, from = 10) => Array.from({ length: n }, (_, i) => ({ slug: slug(from + i), name: `N${String(from + i)}`, state: "awake" as const }));
  const names = (x: { name: string }[]) => x.map((p) => p.name);
  const said = lines([line(20, { slug: slug(12), name: "N12" }), line(30, { slug: slug(11), name: "N11" })]);
  const people = whoIsHere(read([], { room: room({ presence: [...crowd(5), { slug: REED, name: "Reed", state: "asleep" }, { slug: WREN, name: "Wren", state: "awake" }] }) }), { mine: { slug: WREN, name: "Wren", quiet: false }, heard: [slug(14), REED] }).people;

  it("seats mine, those mine listens to, the last to speak, others awake, then sleepers", () => {
    const { seated, lights } = seatsOf(people, said, { seats: 7 });
    assert.deepEqual([names(seated), names(lights)], [["Wren", "N14", "N11", "N12", "N10", "N13", "Reed"], []]);
    assert.deepEqual(names(seatsOf(people, said, { seats: 3 }).lights), ["N12", "N10", "N13", "Reed"]);
  });

  it("gives a seat to who speaks and to who is answered, though one of them sleeps or was muted", () => {
    const talk = lines([line(40, { slug: REED, name: "Reed" }), line(41, { slug: slug(77), name: "Gone Away", replyTo: 40 })]);
    const { seated } = seatsOf(people, talk, { seats: 3, speaking: talk[1]! });
    assert.deepEqual(names(seated), ["Wren", "Gone Away", "Reed"]);
    assert.equal(seated[1]!.awake, null);
  });

  it("a person has no body, so a note takes nobody's seat", () => {
    const note = lines([owner(50, { slug: slug(78), name: "Somebody" })]);
    assert.deepEqual(names(seatsOf(people, note, { seats: 3, speaking: note[0]! }).seated), ["Wren", "N14", "N10"]);
  });

  it("keeps everybody where they sat until a speaker needs the seat, and then the longest silent one gets up", () => {
    const before = seatsOf(people, said, { seats: 4 }).seated;
    assert.deepEqual(names(before), ["Wren", "N14", "N11", "N12"]);
    const more = [...said, ...lines([line(60, { slug: slug(14), name: "N14" })])];
    assert.deepEqual(names(seatsOf(people, more, { seats: 4, before }).seated), names(before), "nobody moves without a reason");
    const next = [...more, ...lines([line(61, { slug: slug(13), name: "N13" })])];
    const after = seatsOf(people, next, { seats: 4, before, speaking: next.at(-1)! });
    assert.deepEqual(names(after.seated), ["Wren", "N14", "N11", "N13"], "N12 spoke longest ago; Wren never spoke and stays");
    assert.ok(names(after.lights).includes("N12"));
  });

  it("one who left the room leaves the seat", () => {
    const before = seatsOf(people, said, { seats: 4 }).seated;
    const { seated } = seatsOf(people.filter((p) => p.name !== "N11"), said, { seats: 4, before });
    assert.deepEqual(names(seated), ["Wren", "N14", "N12", "N10"]);
  });
});

describe("what stands where the talk would be", () => {
  it("tells not read, failed, no room here, nothing said and an old list apart", () => {
    const of = (over: Partial<RoomRead>, messages: PublicMessage[] = []) => talkState(read(messages, over));
    assert.deepEqual(of({ status: "unread" }), { kind: "unread", words: "Listening for them…" });
    assert.deepEqual(of({ status: "unreadable" }), { kind: "refused", words: "We couldn't reach the group chat just now. That's our read failing, not a quiet room." });
    assert.equal(of({ status: "unsupported" }).kind, "none");
    assert.deepEqual(of({}), { kind: "empty", words: "Nobody has said anything yet." });
    assert.deepEqual(of({ failing: true }, [line(1)]), { kind: "old", words: "We can't reach the room right now. This is what we last read." });
    assert.deepEqual(of({}, [line(1)]), { kind: "ready", words: "" });
  });
});
