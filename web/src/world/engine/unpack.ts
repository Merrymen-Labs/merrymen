/**
 * UNPACKING THE CHARACTERS.
 *
 * Two small formats, both made by our own tools:
 *   BOD1  one body: its points, its triangles at two levels of detail, its bones.
 *   MOV1  every movement, once, for all bodies: 60 clips on 52 bones.
 *
 * Points and triangles are packed with meshoptimizer's vertex and index codecs. The usual decoder is
 * WebAssembly, which this app's content policy refuses in production, so the two decoders below are a
 * plain-TypeScript port of the reference decoder (codec version 0 only, which is what the packer writes):
 *
 *   meshoptimizer, Copyright (c) 2016-2026 Arseny Kapoulkine, MIT License.
 *   Reference decoder by Jasper St. Pierre. https://github.com/zeux/meshoptimizer
 *
 *   Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 *   associated documentation files (the "Software"), to deal in the Software without restriction,
 *   including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense,
 *   and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so,
 *   subject to the following conditions: the above copyright notice and this permission notice shall be
 *   included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS",
 *   WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
 *   MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
 *   COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF
 *   CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR
 *   OTHER DEALINGS IN THE SOFTWARE.
 */

const unzig = (v: number) => ((v & 1) !== 0 ? ~(v >>> 1) : v >>> 1);
const BITS = [0, 2, 4, 8];

export function unpackPoints(src: Uint8Array, count: number, stride: number): Uint8Array {
  if (src[0] !== 0xa0) throw new Error("points: not a packing this can read");
  const out = new Uint8Array(count * stride);
  const most = Math.min((0x2000 / stride) & ~0x000f, 0x100);
  const d = new Uint8Array(most * stride);
  const last = src.slice(src.length - stride);
  let at = 1;
  for (let base = 0; base < count; base += most) {
    const n = Math.min(count - base, most);
    const groups = ((n + 0x0f) & ~0x0f) >>> 4;
    const head = ((groups + 0x03) & ~0x03) >>> 2;
    d.fill(0);
    for (let b = 0; b < stride; b++) {
      const h = at;
      at += head;
      for (let g = 0; g < groups; g++) {
        const bits = BITS[(src[h + (g >>> 2)]! >>> ((g & 3) << 1)) & 3]!;
        const to = b * n + (g << 4);
        if (bits === 0) continue;
        if (bits === 8) {
          d.set(src.subarray(at, at + 16), to);
          at += 16;
          continue;
        }
        const from = at;
        const two = bits === 2;
        at += two ? 4 : 8;
        for (let m = 0; m < 16; m++) {
          let v = two ? (src[from + (m >>> 2)]! >>> (6 - ((m & 3) << 1))) & 3 : (src[from + (m >>> 1)]! >>> (4 - ((m & 1) << 2))) & 15;
          if (v === (two ? 3 : 15)) v = src[at++]!;
          d[to + m] = v;
        }
      }
    }
    for (let e = 0; e < n; e++) {
      const to = (base + e) * stride;
      for (let b = 0; b < stride; b++) out[to + b] = last[b] = (last[b]! + unzig(d[b * n + e]!)) & 0xff;
    }
  }
  return out;
}

function push(f: Uint32Array, v: number) {
  f.copyWithin(1, 0, f.length - 1);
  f[0] = v;
}

export function unpackTriangles(src: Uint8Array, count: number): Uint32Array {
  if (src[0] !== 0xe1) throw new Error("triangles: not a packing this can read");
  const out = new Uint32Array(count);
  const tris = count / 3;
  let code = 1;
  let data = 1 + tris;
  const aux = src.length - 16;
  let next = 0;
  let last = 0;
  const edges = new Uint32Array(32);
  const points = new Uint32Array(16);
  const leb = () => {
    let n = 0;
    for (let i = 0; ; i += 7) {
      const b = src[data++]!;
      n |= (b & 0x7f) << i;
      if (b < 0x80) return n;
    }
  };
  const far = () => (last += unzig(leb()));
  let o = 0;
  for (let i = 0; i < tris; i++) {
    const c0 = src[code++]!;
    const hi = c0 >>> 4;
    const lo = c0 & 15;
    if (hi < 15) {
      const a = edges[hi << 1]!;
      const b = edges[(hi << 1) + 1]!;
      let c: number;
      if (lo === 0) push(points, (c = next++));
      else if (lo < 13) c = points[lo]!;
      else if (lo === 13) push(points, (c = --last));
      else if (lo === 14) push(points, (c = ++last));
      else push(points, (c = far()));
      push(edges, b);
      push(edges, c);
      push(edges, c);
      push(edges, a);
      out[o++] = a;
      out[o++] = b;
      out[o++] = c;
      continue;
    }
    let a: number;
    let z: number;
    let w: number;
    const near = lo < 14;
    const e = near ? src[aux + lo]! : src[data++]!;
    if (!near && e === 0) next = 0;
    z = e >>> 4;
    w = e & 15;
    if (near || lo === 14) a = next++;
    else a = far();
    const pick = (k: number) => (k === 0 ? next++ : !near && k === 15 ? far() : points[k - 1]!);
    const b = pick(z);
    const c = pick(w);
    push(points, a);
    if (z === 0 || (!near && z === 15)) push(points, b);
    if (w === 0 || (!near && w === 15)) push(points, c);
    push(edges, a);
    push(edges, b);
    push(edges, b);
    push(edges, c);
    push(edges, c);
    push(edges, a);
    out[o++] = a;
    out[o++] = b;
    out[o++] = c;
  }
  return out;
}

/** The first four letters, the length of the notes, the notes, then the bytes. */
export function open<T>(file: ArrayBuffer, letters: string): { notes: T; from: number; bytes: Uint8Array } {
  const bytes = new Uint8Array(file);
  const is = String.fromCharCode(...bytes.subarray(0, 4));
  if (is !== letters) throw new Error(`expected ${letters}, found ${is}`);
  const n = new DataView(file).getUint32(4, true);
  return { notes: JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + n))) as T, from: 8 + n, bytes };
}
