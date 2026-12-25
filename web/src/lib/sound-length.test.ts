import assert from "node:assert/strict";
import test from "node:test";
import { measureSound } from "./sound-length";
import { CHROME_MP4, CHROME_WEBM, CHROME_WEBM_EMPTY, SAFARI_MP4, mp4, wav, webm } from "./sound-fixture";

const about = (bytes: Uint8Array, kind: string, seconds: number, within = 0.02) => {
  const got = measureSound(bytes);
  assert.equal(got?.kind, kind);
  assert.ok(Math.abs(got!.seconds - seconds) <= within, `${got!.seconds} s, not ${seconds} s`);
};

test("real recordings from Chrome and from Safari's engine are measured as long as they are", () => {
  about(CHROME_WEBM, "webm", 0.78);
  about(CHROME_MP4, "mp4", 0.98);
  about(SAFARI_MP4, "mp4", 1.19);
});

test("a recording let go of at once is a recording with no sound in it, not an unreadable one", () => {
  assert.deepEqual(measureSound(CHROME_WEBM_EMPTY), { kind: "webm", seconds: 0 });
  assert.deepEqual(measureSound(webm(0)), { kind: "webm", seconds: 0 });
});

test("WebM is as long as the sound in its packets, whatever is written beside them", () => {
  about(webm(50), "webm", 1);
  about(webm(1_500), "webm", 30);
  about(webm(1_600), "webm", 32);
  // Two frames, three frames, and the short and the long frame a browser may choose.
  about(webm(50, { toc: [0x79] }), "webm", 2);
  about(webm(50, { toc: [0x7b, 3] }), "webm", 3);
  about(webm(400, { toc: [0xe0] }), "webm", 1);
  about(webm(10, { toc: [0x18] }), "webm", 0.6);
});

test("WebM cut off in the middle of its last packet still counts the ones before it", () => {
  const whole = webm(50);
  about(whole.slice(0, whole.length - 3), "webm", 0.98);
});

test("MP4 is as long as its samples say, and never shorter than its samples can be", () => {
  about(mp4({ samples: 47 }), "mp4", 1);
  about(mp4({ samples: 1_500 }), "mp4", 32);
  // A file that calls each of its ten thousand samples a millionth of a second long.
  about(mp4({ samples: 10_000, each: 1, scale: 1_000_000 }), "mp4", 100);
});

test("WAV is as long as the samples that are really there", () => {
  about(wav(2.5), "wav", 2.5);
  about(wav(3, { rate: 48_000 }), "wav", 3);
  // A recorder that never went back to fill in the size.
  about(wav(2, { declared: 0 }), "wav", 2);
  about(wav(2, { declared: 0xffffffff }), "wav", 2);
});

test("what cannot be measured is null, and never zero seconds", () => {
  const say = (s: string) => new TextEncoder().encode(s);
  for (const [what, bytes] of [
    ["nothing", new Uint8Array(0)],
    ["a page", say("<!doctype html><title>hello there</title>")],
    ["an mp3", say("ID3\u0004\u0000\u0000\u0000\u0000\u0000\u0000Lavf61.7.100")],
    ["an ogg", say("OggS\u0000\u0002\u0000\u0000\u0000\u0000\u0000\u0000\u0000\u0000OpusHead")],
    ["a header and then rubbish", new Uint8Array([...CHROME_WEBM.slice(0, 36), ...say("not a segment at all")])],
    ["WebM with another codec", webm(50, { codec: "A_VORBIS" })],
    ["WebM with pictures", webm(50, { codec: "V_VP8" })],
    ["WebM with two tracks", webm(50, { tracks: 2 })],
    ["WebM with tied packets", webm(50, { lacing: 0x06 })],
    ["MP4 with pictures", mp4({ codec: "avc1" })],
    ["MP4 with two tracks", mp4({ tracks: 2 })],
    ["MP4 with no clock", mp4({ scale: 0 })],
    ["MP4 that stops before its samples", SAFARI_MP4.slice(0, 300)],
    ["WAV with packed samples", wav(1, { format: 6 })],
    ["WAV that ends before its sound", wav(1).slice(0, 36)],
  ] as const) {
    assert.equal(measureSound(bytes), null, what);
  }
});
