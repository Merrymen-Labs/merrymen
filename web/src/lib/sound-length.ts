/**
 * HOW LONG A RECORDING IS, READ FROM ITS OWN BYTES.
 *
 * A browser's recording says nothing about its length that we could lean on:
 * Chrome and Firefox write WebM as the sound arrives, with no duration in the
 * header, and what the page says about it is only what the page says. A speech
 * service bills by the second, so the thirty second limit is measured here, by
 * adding up the sound that is really in the file.
 *
 * Three containers, the three a browser can make: WebM with Opus (Chrome,
 * Firefox, Android), MP4 with AAC or Opus (Safari, iPhone), and plain WAV.
 * Anything else, a file with pictures in it, or one whose length cannot be
 * added up answers null. Null is "we could not measure it", never zero
 * seconds: a readable file with no sound in it is the one that says 0.
 *
 * Pure: bytes in, a length out. Nothing here keeps, copies or logs the sound.
 */

export type SoundKind = "webm" | "mp4" | "wav";

export interface MeasuredSound {
  kind: SoundKind;
  seconds: number;
}

export function measureSound(bytes: Uint8Array): MeasuredSound | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  try {
    const kind = kindOf(view);
    if (!kind) return null;
    const seconds = kind === "webm" ? webmSeconds(view) : kind === "mp4" ? mp4Seconds(view) : wavSeconds(view);
    return seconds !== null && Number.isFinite(seconds) && seconds >= 0 ? { kind, seconds } : null;
  } catch (e) {
    // A read past the end of the file is a DataView RangeError: the file
    // promises more than it holds. Anything else is our own mistake.
    if (e instanceof RangeError) return null;
    throw e;
  }
}

function kindOf(view: DataView): SoundKind | null {
  if (view.byteLength < 12) return null;
  if (view.getUint32(0) === 0x1a45dfa3) return "webm";
  if (word(view, 4) === "ftyp") return "mp4";
  if (word(view, 0) === "RIFF" && word(view, 8) === "WAVE") return "wav";
  return null;
}

const word = (view: DataView, at: number): string =>
  String.fromCharCode(view.getUint8(at), view.getUint8(at + 1), view.getUint8(at + 2), view.getUint8(at + 3));

// ── WebM ─────────────────────────────────────────────────────────────────────

/** Elements we step into. Their own size does not matter, so a live recording's "size unknown" is fine. */
const WEBM_INSIDE = new Set([0x18538067 /* Segment */, 0x1654ae6b /* Tracks */, 0xae /* TrackEntry */, 0x1f43b675 /* Cluster */, 0xa0 /* BlockGroup */]);
const WEBM_CODEC = 0x86;
const WEBM_BLOCKS = new Set([0xa3 /* SimpleBlock */, 0xa1 /* Block */]);

function webmSeconds(view: DataView): number | null {
  let at = 0;
  let ms = 0;
  let tracks = 0;
  while (at < view.byteLength) {
    // Let go of at once, Chrome writes a header and then only noughts: a
    // recording that can be read, and has no sound in it.
    if (tracks === 0 && onlyNoughts(view, at)) return 0;
    const id = vint(view, at, true);
    const size = vint(view, at + id.length, false);
    const body = at + id.length + size.length;
    if (WEBM_INSIDE.has(id.value)) {
      at = body;
      continue;
    }
    if (size.value === null) return null;
    const end = body + size.value;
    if (id.value === WEBM_CODEC) {
      // One track, and it is sound. A camera's recording has another.
      if (text(view, body, end) !== "A_OPUS" || ++tracks > 1) return null;
    } else if (WEBM_BLOCKS.has(id.value)) {
      // The recorder was stopped in the middle of its last block.
      if (end > view.byteLength) break;
      const track = vint(view, body, false);
      const flags = view.getUint8(body + track.length + 2);
      // Several packets tied into one block ("lacing"): no browser records so.
      if (flags & 0x06) return null;
      ms += opusMs(view, body + track.length + 3, end);
    }
    at = end;
  }
  return tracks === 1 ? ms / 1000 : null;
}

function onlyNoughts(view: DataView, from: number): boolean {
  for (let i = from; i < view.byteLength; i++) if (view.getUint8(i) !== 0) return false;
  return true;
}

/** EBML's variable-length number. A size with every bit set means "unknown", answered as null. */
function vint(view: DataView, at: number, keepMarker: true): { value: number; length: number };
function vint(view: DataView, at: number, keepMarker: false): { value: number | null; length: number };
function vint(view: DataView, at: number, keepMarker: boolean): { value: number | null; length: number } {
  const first = view.getUint8(at);
  const length = Math.clz32(first) - 23;
  if (length > (keepMarker ? 4 : 8)) throw new RangeError("not an EBML number");
  let value = keepMarker ? first : first & (0xff >> length);
  let allSet = !keepMarker && value === 0xff >> length;
  for (let i = 1; i < length; i++) {
    const b = view.getUint8(at + i);
    if (b !== 0xff) allSet = false;
    value = value * 256 + b;
  }
  return { value: allSet ? null : value, length };
}

const text = (view: DataView, from: number, to: number): string => {
  let out = "";
  for (let i = from; i < Math.min(to, from + 32); i++) out += String.fromCharCode(view.getUint8(i));
  return out.replace(/\0+$/, "");
};

/**
 * How much sound one Opus packet holds, from its first byte (RFC 6716, 3.1).
 * Counted from the packets and not from the times written beside them, so the
 * answer is the sound a listener would get.
 */
function opusMs(view: DataView, at: number, end: number): number {
  if (at >= end) return 0;
  const toc = view.getUint8(at);
  const mode = toc >> 3;
  const frame = mode < 12 ? [10, 20, 40, 60][mode & 3]! : mode < 16 ? [10, 20][mode & 1]! : [2.5, 5, 10, 20][mode & 3]!;
  const code = toc & 3;
  const frames = code === 0 ? 1 : code < 3 ? 2 : at + 1 < end ? view.getUint8(at + 1) & 0x3f : 0;
  return frame * frames;
}

// ── MP4 ──────────────────────────────────────────────────────────────────────

const MP4_INSIDE = new Set(["moov", "trak", "mdia", "minf", "stbl", "mvex", "moof", "traf"]);

/** No recorder's sample is shorter than this. Keeps a file from calling an hour of sound a second. */
const SHORTEST_SAMPLE_SEC = 0.01;

function mp4Seconds(view: DataView): number | null {
  // Safari writes the length either once, at the front (stts), or piece by
  // piece as it records (trun, with defaults in trex and tfhd). Both are
  // counts of samples and how long each lasts, in units of `scale`.
  const seen = { scale: 0, tracks: 0, units: 0, samples: 0, usual: 0, here: 0 };
  let sound = true;

  const box: Record<string, (at: number) => void> = {
    mdhd: (at) => {
      seen.scale = view.getUint32(at + (view.getUint8(at) === 1 ? 20 : 12));
    },
    stsd: (at) => {
      seen.tracks++;
      const codec = word(view, at + 12);
      if (codec !== "mp4a" && codec !== "Opus") sound = false;
    },
    stts: (at) => {
      for (let i = 0, n = view.getUint32(at + 4); i < n; i++) {
        const samples = view.getUint32(at + 8 + i * 8);
        seen.samples += samples;
        seen.units += samples * view.getUint32(at + 12 + i * 8);
      }
    },
    trex: (at) => {
      seen.usual = view.getUint32(at + 12);
    },
    tfhd: (at) => {
      const flags = view.getUint32(at) & 0xffffff;
      const skip = (flags & 0x1 ? 8 : 0) + (flags & 0x2 ? 4 : 0);
      seen.here = flags & 0x8 ? view.getUint32(at + 8 + skip) : seen.usual;
    },
    trun: (at) => {
      const flags = view.getUint32(at) & 0xffffff;
      const samples = view.getUint32(at + 4);
      seen.samples += samples;
      if (!(flags & 0x100)) {
        seen.units += samples * seen.here;
        return;
      }
      const step = 4 * [0x100, 0x200, 0x400, 0x800].filter((f) => flags & f).length;
      const first = at + 8 + (flags & 0x1 ? 4 : 0) + (flags & 0x4 ? 4 : 0);
      for (let i = 0; i < samples; i++) seen.units += view.getUint32(first + i * step);
    },
  };

  let at = 0;
  while (at + 8 <= view.byteLength) {
    const name = word(view, at + 4);
    let size = view.getUint32(at);
    let head = 8;
    if (size === 1) {
      size = Number(view.getBigUint64(at + 8));
      head = 16;
    }
    if (size === 0) size = view.byteLength - at;
    if (size < head) return null;
    if (MP4_INSIDE.has(name)) {
      at += head;
      continue;
    }
    box[name]?.(at + head);
    at += size;
  }
  if (!sound || seen.tracks !== 1 || seen.scale === 0) return null;
  return Math.max(seen.units / seen.scale, seen.samples * SHORTEST_SAMPLE_SEC);
}

// ── WAV ──────────────────────────────────────────────────────────────────────

function wavSeconds(view: DataView): number | null {
  let perSecond = 0;
  let at = 12;
  while (at + 8 <= view.byteLength) {
    const name = word(view, at);
    const size = view.getUint32(at + 4, true);
    const body = at + 8;
    if (name === "fmt ") {
      const format = view.getUint16(body, true);
      // Plain samples only: 1 whole numbers, 3 fractions, 0xfffe "see below".
      const plain = format === 0xfffe ? view.getUint16(body + 24, true) : format;
      if (plain !== 1 && plain !== 3) return null;
      // Worked out, not read from the file's own bytes-per-second field.
      perSecond = view.getUint32(body + 4, true) * view.getUint16(body + 2, true) * Math.ceil(view.getUint16(body + 14, true) / 8);
    } else if (name === "data") {
      if (perSecond === 0) return null;
      // A recorder that stops early leaves the size at nought or at its most.
      const there = view.byteLength - body;
      return (size === 0 ? there : Math.min(size, there)) / perSecond;
    }
    at = body + size + (size & 1);
  }
  return null;
}
