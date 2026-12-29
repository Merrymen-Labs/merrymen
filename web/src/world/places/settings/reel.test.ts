/** THE NUMBER EVERYTHING HANGS ON, AND THE PICTURE BEFORE THE FIRST SCRIPT. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Framed, OwnerIs } from "../../frame/frame";
import { Speak } from "../../words";
import { Reel } from "./reel";
import { hung, strung } from "./rope";
import { SkyWords } from "./stage";

/** The kit's drawings are written for the app's compiler, which knows React without being told. */
Object.assign(globalThis, { React }); const h = React.createElement;

const calm = (n: number, at: number) => { const r = new Reel(n, at); r.calm = true; return r; };
it("the things stand in a ring: there is always one on either side, and the shorter way is taken", () => {
  const r = calm(12, 0); assert.equal(r.off(1), 1); assert.equal(r.off(11), -1); assert.equal(r.off(6), 6); assert.equal(r.off(7), -5); const stops: number[] = []; r.onStop = (i) => stops.push(i); r.step(-1); assert.equal(r.to, 11); r.step(1); assert.equal(r.to, 0); r.go(10); assert.equal(r.to, 10); assert.equal(r.x, 10); assert.deepEqual(stops, [11, 0, 10]);
});
it("one pull on the picture passes one thing, however wild it is; the rope may run on", () => {
  const r = calm(12, 3); r.grab(); for (let i = 0; i < 9; i++) r.drag(-i * 0.4, i * 12); r.drop(1); assert.equal(r.to, 4); r.grab(); for (let i = 0; i < 9; i++) r.drag(-i * 0.4, 1000 + i * 12); r.drop(); assert.ok(r.to > 6 || r.to < 4, String(r.to)); r.grab(); r.drag(0.2, 5000); r.drag(0.2, 5400); const was = r.to; r.drop(1); assert.equal(r.to, was, "a small pull that is let go falls back");
});
it("a held rope is not pulled away by an address", () => { const r = calm(12, 0); r.grab(); r.go(5); r.step(1); assert.equal(r.x, 0); assert.equal(r.isHeld, true); });

const sent = (seen: "phone" | "wide") => { const shell = { account: null, mineSlug: null, stoppedAgent: null, chat: {}, agentDown: null } as never; return renderToStaticMarkup(h(Speak, { tongue: null, children: h(Framed, { solana: false, perps: false, seen, children: h(OwnerIs, { shell, children: h(SkyWords, { reel: new Reel(12, 0), names: Array.from({ length: 12 }, (_, i) => `Thing ${i}`) }) }) }) })); };
it("the page a server sends shows one name in the sky, and is the same page every time", () => {
  for (const seen of ["phone", "wide"] as const) { const page = sent(seen); assert.equal(page, sent(seen)); assert.equal(page.match(/class="s-skyw"/g)!.length, 3); assert.equal(page.match(/data-near="true"/g)!.length, 1); }
  assert.match(readFileSync(new URL("./settings.css", import.meta.url), "utf8"), /\.s-skyw:not\(\[data-near\]\)\s*\{[^}]*visibility:\s*hidden/);
});
it("everything on the rope hangs in its own place without a script, measured from the middle, so that no width has to be known", () => {
  const places = [-3, -2, -1, 0, 1, 2, 3].map((d) => hung(d, 195)); assert.equal(new Set(places.map((p) => p.transform)).size, 7); assert.match(places[3]!.transform, /^translate3d\(0\.0px,/); assert.equal(places[3]!["--sz"], "1.000"); assert.equal(places[4]!["--sz"], "0.600");
  const across = (d: number, half: number) => /\((-?[\d.]+)px/.exec(hung(d, half).transform)![1]; for (const d of [-2, -1, 1, 2]) assert.equal(across(d, 160), across(d, 215)); assert.match(strung(195), /^M-219\.?0? /);
});
