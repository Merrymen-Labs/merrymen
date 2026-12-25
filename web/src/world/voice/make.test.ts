/** RECORDING AGAIN, against a stand-in on this computer: what is asked for, what is kept, and what never leaves. */
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, beforeEach, test } from "node:test";

type Kept = { at: string; sounds: Record<string, { id: string; n: number }[]>; lines: Record<string, [string, number]>; letters: number };
type Maker = { address(at?: string): string; wordsOf(a: unknown): { text: string; start: number; end: number }[]; lying(dir: string): Kept; record(figure: string, voice: string, o: object): Promise<Kept> };
const load = async (file: string) => (await import(new URL(`./make/${file}`, import.meta.url).href)) as never;
const KEY = "a-key-that-opens-nothing", keep = mkdtempSync(join(tmpdir(), "voices-kept-")), asked: { url: string; key: string; body: { text: string; model_id: string; voice_settings: object } }[] = []; let refuse = 0, maker: Maker, said: string[] = [], two: string[] = [], list: { LINES: Record<string, { say: string; robin?: string; only?: string[] }>; spoken(t: string): string };
const service = createServer((req, res) => {
  let b = ""; req.on("data", (d) => (b += d)); req.on("end", () => {
    asked.push({ url: req.url!, key: String(req.headers["xi-api-key"]), body: JSON.parse(b) }); res.setHeader("content-type", "application/json");
    if (refuse && asked.length === refuse) { res.statusCode = 402; res.end(JSON.stringify({ detail: { code: "insufficient_credits", message: `the account of ${KEY} is empty` } })); return; }
    const c = [...asked.at(-1)!.body.text]; res.setHeader("request-id", `r${asked.length}`); res.end(JSON.stringify({ audio_base64: Buffer.from("not really a sound").toString("base64"), alignment: { characters: c, character_start_times_seconds: c.map((_, i) => i / 10), character_end_times_seconds: c.map((_, i) => (i + 1) / 10) } }));
  });
});
before(async () => { maker = await load("record.mjs"); list = await load("lines.mjs"); two = Object.keys(list.LINES).filter((t) => !list.LINES[t]!.only).slice(0, 2); await new Promise<void>((ok) => service.listen(0, "127.0.0.1", ok)); process.env.ELEVENLABS_AT = `http://127.0.0.1:${(service.address() as AddressInfo).port}`; });
beforeEach(() => { asked.length = 0; refuse = 0; said = []; process.env.ELEVENLABS_API_KEY = KEY; });
after(() => { service.close(); rmSync(keep, { recursive: true, force: true }); delete process.env.ELEVENLABS_AT; delete process.env.ELEVENLABS_API_KEY; });
const go = (voice: string, o: object = {}) => maker.record("robin", voice, { keep, sounds: ["giggle", "hm"], texts: two, say: (s: string) => said.push(s), ...o });

test("a key goes to the company, or to this computer to try things out, and nowhere else", () => {
  for (const at of [undefined, "", "https://example.com", "http://127.0.0.1.example.com:80", "http://127.0.0.1:80/x", "http://localhost:80"]) assert.equal(maker.address(at), "https://api.elevenlabs.io", String(at)); assert.equal(maker.address("http://127.0.0.1:4399"), "http://127.0.0.1:4399");
});

test("without a key nothing is asked for; with --price neither, and the letters are counted", async () => {
  delete process.env.ELEVENLABS_API_KEY; await assert.rejects(go("v0"), /no key/i); const p = await go("v0", { price: true }); assert.ok(p.letters > 100); assert.equal(asked.length, 0); assert.deepEqual(readdirSync(keep), []);
});

test("every sound comes as often as it is needed, every sentence once, and what is there already is not paid for twice", async () => {
  const got = await go("v1"); assert.equal(got.sounds.giggle?.length, 3); assert.equal(got.sounds.hm?.length, 2); assert.equal(Object.keys(got.lines).length, 2); assert.ok(asked.length >= 4);
  for (const a of asked) { assert.equal(a.key, KEY); assert.match(a.url, /^\/v1\/text-to-speech\/v1\/with-timestamps\?output_format=mp3_44100_128$/); assert.equal(a.body.model_id, "eleven_v4"); assert.deepEqual(a.body.voice_settings, { stability: 0.5, similarity_boost: 0.85 }); }
  assert.ok(asked.some((a) => a.body.text === two.map((t) => `${list.LINES[t]!.robin ?? list.LINES[t]!.say} ${list.spoken(t)}`).join("\n\n[long pause]\n\n")), "each with how it is meant, and a pause between them"); assert.equal(list.spoken("ETH or SOL, then"), "/iːθ/ or /sɑːl/, then", "said as people say them");
  const n = asked.length, again = await go("v1"); assert.equal(asked.length, n); assert.deepEqual(again.lines, got.lines); assert.deepEqual(again.sounds, got.sounds); assert.ok(!said.join().includes(KEY));
});

test("when the credits run out in the middle it says so in its own words, and goes on from there the next time", async () => {
  refuse = 3; await assert.rejects(go("v2"), (e: Error) => /402 \(insufficient_credits\)/.test(e.message) && !e.message.includes(KEY) && !e.message.includes("the account")); const kept = readdirSync(join(keep, "robin-v2")).length; assert.equal(kept, 2);
  asked.length = 0; refuse = 0; const got = await go("v2"); assert.equal(got.sounds.giggle?.length, 3); assert.equal(Object.keys(got.lines).length, 2); assert.equal(readdirSync(join(keep, "robin-v2")).length, kept + asked.length);
});

test("letters become words again, and a direction in brackets is not one of them for whoever cuts", async () => {
  const text = "[long pause] Hi  there.", c = [...text], w = maker.wordsOf({ characters: c, character_start_times_seconds: c.map((_, i) => i), character_end_times_seconds: c.map((_, i) => i + 1) }); assert.deepEqual(w.map((x) => x.text), ["[long", "pause]", "Hi", "there."]); assert.deepEqual([w[2]!.start, w[2]!.end, w[3]!.start], [13, 15, 17]);
  const { pieces } = (await load("cut.mjs")) as { pieces(w: unknown, n: number): { tags: string[]; text: string }[] }; assert.deepEqual(pieces([{ text: "[glad]", start: 0, end: 0 }, ...w.slice(2), ...w.slice(0, 2), ...w.slice(2)], 30).map((p) => [p.tags.join(), p.text]), [["[glad]", "Hi there."], ["", "Hi there."]]);
});
