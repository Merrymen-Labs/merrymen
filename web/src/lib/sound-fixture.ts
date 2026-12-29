/**
 * RECORDINGS FOR THE TESTS: a few real ones, and a way to make longer ones.
 *
 * The four real ones were made on 25 December 2026 by the browsers' own
 * MediaRecorder from a computed tone or from silence (nobody's voice is in
 * them): Chromium, and the WebKit that Safari and every iPhone use. They are
 * here because a container is written differently by everybody who writes one,
 * and a reader checked only against files we wrote ourselves checks nothing.
 */
import { gunzipSync } from "node:zlib";

const unpack = (packed: string): Uint8Array<ArrayBuffer> => new Uint8Array(gunzipSync(Buffer.from(packed, "base64")));

/** Chromium, WebM with Opus: 13 packets of 60 ms, sizes left "unknown" as a live recording leaves them. */
export const CHROME_WEBM = unpack(
  "H4sIAAAAAAAC/5Nyvb94vlNbI6PTdyD+1Mji9LmRw6mppTw1KdepHchtbWSSCG5IZ2QAAeYMQd/ZJTt9d3cHr24R9VyZFrymMQ/CEwtZlw3kTYbw5J23lQJ513139wB5MsG7gXJNzGFv1jGQBEBWLN" +
  "C6vrGZ38nBpbPFxYSBwbehzTmjKD83NdwRygDZvH/d3uuNjMVH261to/wL5CObG5na2hzj/QNCg5MXTfYvKC32SE1MYWRiYGjYDTb5Ye/WFnfrBob5jUxJKY0KIPdCvMhU/LyRYfGGRqBKiQf/HLaw" +
  "26dtD9144XZoxi8lrRmXXt0+PX3ZwzV8a80WO7Fs8ZkXaVLl697WHLV4XSODTYPES5cauZaSb1s9ta4GzxF4tG+9evE3ldPegvG2FtbbH0rprvuducDBJkgkY/H6RoZSuPr1W19HOl7c3PpgA982CW" +
  "2tZQn9XqWz9KTEzsfO/90to7drYcR9kIaNDRIvPqWANezd0KRnFap37Y7PC3HetvdTmdfsbTgfud/vgLjYpyfdVxleVy3e1MjwAajh/RfL168uL/nG8nHNi2vq83nOHJMri1bYE8F94LOs6Vtb3rev" +
  "bY9EVSRPU/l8sgFoCaMOxJLmOQ6LwydcvTRDbMMZg9Qv7JvqzyklMF8ud7Jc/NtF6OzT8LfFCnfBGlLhrpLftfHy7J2P59g+9YuM/1V22v9ptpyizbUZpmcmrd4zlTlvifEFkIaFMFed1T4Uzhz/6m" +
  "r50W0nyw99+Gf7N/Rs8Pquz1+9miS85n1md1vz6TRIwwNQQFXv3/7secwh+dYpHxcz3hZ5f6/rfPyzOr+rntJPTfrV7yyJui01qdp974HFWxuZZIAa3AV1RXq/vGRg/bDv1r/3J86+2HR0xYNrzQ8X" +
  "WP0JKhH5fvqQeb/ds96zS1QLH3Bc9nRZvLKRKRSorf4l05r3s5UeMJ37JHuT76daZrFWotWazkt9bc+WCcwMOX6Q+QNI6cQGiZMQG1782unXfXepwp+nfFmv5OTW16ZOmWQTKt5TwVS6fsLipY1MFx" +
  "okOp14LN/X7K5dYzKnIeMBa0H13f53sdNU3Urbv1370eUtAMogvbu7NzcybG8D5sOPjdcBJp7KhpgDAAA=",
);
/** Chromium, WebM with Opus, let go of at once: a header, then only noughts. */
export const CHROME_WEBM_EMPTY = unpack(
  "H4sIAAAAAAAC/5Nyvb94vlNbI6PTdyD+1Mji9LmRw6mppTw1KdepHchtbWRioBoAAJkBQj1uAAAA",
);
/** Chromium, MP4 with Opus. */
export const CHROME_MP4 = unpack(
  "H4sIAAAAAAAC/2NgYFBJK6ksyCzOz2VgYGIA0UBsBsRGZQUGlrkFJoZA8djc/PwyBgaGityyjBRGBgh4Hlz8D0Ezv4CIMl9hACqAqQEDFA4m34EBL2ACathaUpSYDWRnlGSD7WfGtB/ZVKAb8FhPGD" +
  "C65qZkJgIZOrkpuPy7uwFmV+gRMEM3IyWnCGZCcX5pHrKJwUB+ikdiXkpOKljNk9zMvDQgLVCcm5GCpE41BSIum1KUmobkft7SohwFmF+WF5ck5YA1lxQnI2kG8kuKkfgiQPkqNK8B1STnI/GjgWpS" +
  "kCzy9i8oLcYIOCYGARAF9bNIUklRCZq5win+BcUMTPwIVQwauWWpFUBaoaQITMOMRI+PJ8DEBQ6L3LQMZKecAUY6SFykBCTOxAD2PxPUayVpKSVoBs0pKSrNY2RgBgkLAvEbBgZuUNoCuolrH5Dmg/" +
  "JB9EFUPtdhKN+aRHkXqPxOVD73DgjN/AFCM3zPTUkskWD62Xfi4fkp+6bL/WrK2yDBpK1zuOcG93XWbXsFLg0/HgAWC12yXAQAAA==",
);
/** WebKit (Safari, iPhone), MP4 with AAC, written piece by piece. */
export const SAFARI_MP4 = unpack(
  "H4sIAAAAAAAC/+1SPU7DMBR+SQtCiKFIGTp0CIiBCQkBexALCxNCdOgSYptEtevKfq0AMeQIvQsjKwfgFmxwBZ7dRk1TCQmJESvO977P9vuzASAW+DgurD4DgIBQOTuXVmRKZAChVFpPaU2qac4I4e" +
  "Ma3Qxore84BP5bjhWyzhP4cYR04B1NOiR7gEMfM1jGXPO+DPG7uAecoSXscWlx9cRWsnB4qViRkhEr1qz9tXT85s0fOM6ZNJVjqyejeqALbXh8xclTfD5hhXbalypGgrBj1dxxlRSb6z1muKgltTMx" +
  "Ml7YLxbvJOG9Rctqe27V+DRdKz2EjoN5unDCLXNFQ6ssy33CNmGURNBd7P6EDVLC3dkmQRD6FNH3qRrEbVbjEfGnRudpT6Zr/FBN+YPrIxqPVYrNG0N6a74tSuT10gb0HpzeRaeHPlvS22590+WAgm" +
  "GwetURGn8PTj6i+dzQtglmNPuKpbgHrSTv/f//6v8NeDFk91gEAAA=",
);

const bytes = (...parts: (number[] | Uint8Array)[]): Uint8Array<ArrayBuffer> => {
  const whole = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    whole.set(p, at);
    at += p.length;
  }
  return whole;
};
const ascii = (s: string): number[] => [...s].map((c) => c.charCodeAt(0));
const u32 = (n: number): number[] => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const u32le = (n: number): number[] => u32(n).reverse();

/** An EBML element with a two-byte size, or with its size left unknown. */
const el = (id: number[], body: number[] | Uint8Array): Uint8Array => bytes(id, [0x40 | (body.length >> 8), body.length & 255], body);
const open = (id: number[], body: Uint8Array): Uint8Array => bytes(id, [0x01, 255, 255, 255, 255, 255, 255, 255], body);

/**
 * WebM as a browser streams it. `packets` packets, each starting with `toc`
 * (0x78: one frame of 20 ms) and padded to `size` bytes.
 */
export function webm(packets: number, { toc = [0x78], codec = "A_OPUS", tracks = 1, size = 8, lacing = 0 } = {}): Uint8Array<ArrayBuffer> {
  const track = el([0xae], bytes(el([0xd7], [1]), el([0x86], ascii(codec))));
  const block = el([0xa3], [0x81, 0, 0, 0x80 | lacing, ...toc, ...Array<number>(Math.max(0, size - toc.length)).fill(0)]);
  return bytes(
    el([0x1a, 0x45, 0xdf, 0xa3], el([0x42, 0x82], ascii("webm"))),
    open(
      [0x18, 0x53, 0x80, 0x67],
      bytes(
        el([0x16, 0x54, 0xae, 0x6b], bytes(...Array<Uint8Array>(tracks).fill(track))),
        open([0x1f, 0x43, 0xb6, 0x75], bytes(el([0xe7], [0]), ...Array<Uint8Array>(packets).fill(block))),
      ),
    ),
  );
}

const box = (name: string, ...parts: (number[] | Uint8Array)[]): Uint8Array => {
  const body = bytes(...parts);
  return bytes(u32(body.length + 8), ascii(name), body);
};

/** MP4 with its length written once at the front, as a finished file has it. */
export function mp4({ samples = 47, each = 1024, scale = 48_000, codec = "mp4a", tracks = 1 } = {}): Uint8Array<ArrayBuffer> {
  const trak = box("trak", box("mdia",
    box("mdhd", u32(0), u32(0), u32(0), u32(scale), u32(samples * each), u32(0)),
    box("minf", box("stbl", box("stsd", u32(0), u32(1), u32(16), ascii(codec), u32(0), u32(0)), box("stts", u32(0), u32(1), u32(samples), u32(each)))),
  ));
  return bytes(box("ftyp", ascii("isom"), u32(0)), box("moov", ...Array<Uint8Array>(tracks).fill(trak)), box("mdat", [1, 2, 3]));
}

/** Plain WAV of `seconds`, one channel, sixteen bits. */
export function wav(seconds: number, { rate = 16_000, format = 1, declared }: { rate?: number; format?: number; declared?: number } = {}): Uint8Array<ArrayBuffer> {
  const data = new Uint8Array(Math.round(seconds * rate) * 2);
  return bytes(
    ascii("RIFF"), u32le(36 + data.length), ascii("WAVE"),
    ascii("fmt "), u32le(16), [format, 0, 1, 0], u32le(rate), u32le(rate * 2), [2, 0, 16, 0],
    ascii("data"), u32le(declared ?? data.length), data,
  );
}
