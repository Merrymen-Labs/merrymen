import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { Bar, Seat } from "@/terminal/bars";
import { endsEarlier, flagsOf, landOf, nearest, placeOf, stepped } from "./land";

const bar = (time: number, close: number, open = close): Bar => ({ time, open, high: Math.max(open, close), low: Math.min(open, close), close });
const seat = (o: Partial<Seat>): Seat => ({ slug: "a", name: "A", handle: null, owner: null, strategy: null, position: 5, pnlBps: null, avgEntry: 1, thesis: null, time: 1000, price: 1, paper: false, basisSource: "receipt", ...o }) as unknown as Seat;

describe("prices as land", () => {
  const land = landOf([bar(0, 10, 8), bar(60, 12), bar(120, 9), bar(300, 16)])!;
  it("keeps a hole where nobody traded, and never says a price in it", () => {
    assert.deepEqual(land.line.map((p) => p?.v ?? null), [10, 12, 9, null, null, 16]); assert.equal(land.holes, 1);
    assert.equal(nearest(land, 0.6), 2); assert.equal(nearest(land, 0.75), 5); assert.equal(nearest(land, -3), 0); assert.equal(nearest(land, 9), 5);
  });
  it("walks over a hole and stops at both ends", () => { assert.equal(stepped(land, 2, 1), 5); assert.equal(stepped(land, 5, -1), 2); assert.equal(stepped(land, 5, 4), 5); assert.equal(stepped(land, 1, -10), 0); assert.equal(placeOf(land, 5), 1); });
  it("counts the change from the first open to the last close, and has none for a single bar", () => { assert.equal(land.change, 100); assert.equal(landOf([bar(0, 5)])!.change, null); assert.equal(landOf([bar(0, 5, 0), bar(60, 6)])!.change, null); assert.equal(landOf([]), null); });
  it("knows its highest and its lowest moment", () => { assert.equal(land.hi, 5); assert.equal(land.lo, 2); });
});
describe("land that ends before the foot of the sign", () => {
  const land = landOf([bar(0, 10), bar(60, 12), bar(120, 9), bar(180, 16)])!, less = endsEarlier(land, 0.3);
  it("keeps every price, its first and last, and its highest and lowest", () => { assert.deepEqual(less.line.slice(0, 4), land.line); assert.deepEqual([less.last, less.hi, less.lo, less.change, less.holes], [land.last, land.hi, land.lo, land.change, land.holes]); });
  it("leads nobody onto the empty end: there the last price is the nearest one, and no step goes past it", () => { assert.ok(less.line.length > land.line.length); assert.ok(placeOf(less, less.last) <= 0.75); assert.equal(nearest(less, 1), 3); assert.equal(stepped(less, 3, 5), 3); });
  it("leaves a single price alone", () => { const one = landOf([bar(0, 5)])!; assert.equal(endsEarlier(one, 0.3), one); });
});
describe("who got in", () => {
  const land = landOf([bar(1000, 1), bar(1060, 2), bar(1120, 3)]);
  it("flies real cloth only for a receipt", () => {
    assert.deepEqual(flagsOf(land, [seat({ slug: "r" }), seat({ slug: "p", paper: true }), seat({ slug: "q", basisSource: "quote" }), seat({ slug: "n", basisSource: null })]).map((f) => [f.id, f.practice]), [["who:r", false], ["who:p", true], ["who:q", true], ["who:n", true]]);
  });
  it("leaves out who came before, after, or at no known price", () => { assert.deepEqual(flagsOf(land, [seat({ time: 900 }), seat({ time: 9000 }), seat({ price: 0 }), seat({ time: 0 })]), []); assert.equal(flagsOf(null, [seat({})]).length, 0); assert.equal(flagsOf(land, [seat({ time: 1170 })]).length, 1, "the newest bar is still open"); });
});
