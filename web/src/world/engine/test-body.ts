/**
 * FOR TESTS ONLY. The real bodies and movements, read from disk as the page would fetch them, a stand-in for the
 * graphics card that draws nothing, and a pen that writes down every stroke instead of making it.
 */
import { readFileSync } from "node:fs";
import { Color, Texture, type WebGLRenderer } from "three";
import { Actor, type Look } from "./actor";
import { Body, type BodyName } from "./body";
import { Light } from "./ink";
import { Moves } from "./moves";

export const NAMES: readonly BodyName[] = ["robin", "wren", "john"];
export const file = (name: string): ArrayBuffer => { const b = readFileSync(new URL(`../art/${name}`, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; };

let moves: Moves | null = null; const bodies = new Map<BodyName, Body>();
export const realMoves = () => (moves ??= new Moves(file("moves.bin")));
export function realBody(name: BodyName): Body { let b = bodies.get(name); if (!b) bodies.set(name, (b = new Body(name, file(`${name}.bin`), new Texture(), new Texture(), realMoves()))); return b; }

/** What the engine asks of a renderer while a figure is made, and nothing more. */
export const noGl = { autoClear: true, getRenderTarget: () => null, setRenderTarget() {}, render() {}, clear() {}, getClearColor: (c: Color) => c, getClearAlpha: () => 0, setClearColor() {} } as unknown as WebGLRenderer;

/** One stroke of the pen: what it did, and with which numbers. */
export type Stroke = [string, ...unknown[]];
export type Sheet = { width: number; height: number; strokes: Stroke[] };
/** Gives the page canvases whose pens only write down what they are told. Returns every canvas made since. */
export function paper(): Sheet[] {
  const made: Sheet[] = [], fill = { addColorStop() {} };
  const canvas = () => {
    const strokes: Stroke[] = [], set: Record<string, unknown> = {}, c = { width: 0, height: 0, strokes, getContext: () => pen };
    const pen = new Proxy(set, { get: (_t, k: string) => (k === "canvas" ? c : k in set ? set[k] : /Gradient|Pattern/.test(k) ? () => fill : k === "measureText" ? () => ({ width: 10 }) : (...a: unknown[]) => { if (k === "clearRect") strokes.length = 0; strokes.push([k, ...a]); }), set: (_t, k: string, v) => { set[k] = v; strokes.push([`=${k}`, v]); return true; } });
    made.push(c); return c;
  };
  (globalThis as { document?: unknown }).document = { createElement: canvas }; return made;
}

export const FACE: Look["face"] = { iris: "#f0a81e", brow: "#1d2b2a", line: "#1b1013", cut: 0.4, slant: 0.4, size: 1, thick: 1, lashes: 0.2 };
export const DYES: Look["dyes"] = { hair: "#26302f", tips: "#1fb384", skin: "#eab08c", cloth: "#2f8f4e", accent: "#e0544e", legs: "#5a3a5c", light: "#f3e2c0" };
/** Somebody whole, ready to be moved. */
export function somebody(body: BodyName, worn: Look["worn"] = [], o: ConstructorParameters<typeof Actor>[4] = {}): Actor { if (typeof document === "undefined") paper(); return new Actor(noGl, realBody(body), { body, dyes: DYES, face: FACE, worn }, new Light(), { seed: 3, ...o }); }
