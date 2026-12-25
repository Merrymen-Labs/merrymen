/** Fingers and keys for the tests of the kit. Not used by the app. */
import { act } from "react";
import type { JSDOM } from "jsdom";

export const wait = (ms: number) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
type Win = JSDOM["window"] & { PointerEvent?: typeof MouseEvent };
export async function pointer(dom: JSDOM, el: Element, type: string, at: { x?: number; y?: number; kind?: string } = {}) {
  const w = dom.window as unknown as Win, Make = (w.PointerEvent ?? w.MouseEvent) as typeof MouseEvent, e = new Make(type, { bubbles: true, cancelable: true, clientX: at.x ?? 4, clientY: at.y ?? 4, button: 0, detail: type === "click" ? 1 : 0 });
  for (const [k, v] of [["pointerType", at.kind ?? "mouse"], ["pointerId", 1]] as const) Object.defineProperty(e, k, { value: v });
  await act(async () => { el.dispatchEvent(e); });
}
/** One finger as the older events tell of it. Answers whether the page kept the move for itself. */
export async function touch(dom: JSDOM, el: Element, type: "touchstart" | "touchmove", x: number, y: number): Promise<boolean> {
  const e = new dom.window.Event(type, { bubbles: true, cancelable: true }); Object.defineProperty(e, "touches", { value: [{ clientX: x, clientY: y }] }); await act(async () => { el.dispatchEvent(e); }); return e.defaultPrevented;
}
/** Down, up and the click a browser sends after them. */
export async function tap(dom: JSDOM, el: Element, kind = "mouse") { await pointer(dom, el, "pointerdown", { kind }); await pointer(dom, el, "pointerup", { kind }); await pointer(dom, el, "click", { kind }); }
export async function key(dom: JSDOM, el: Element, type: "keydown" | "keyup", k: string, repeat = false) {
  const e = new dom.window.KeyboardEvent(type, { bubbles: true, cancelable: true, key: k, repeat }); await act(async () => { el.dispatchEvent(e); }); return e;
}
export async function typed(dom: JSDOM, el: HTMLInputElement | HTMLTextAreaElement, text: string) {
  // React watches the value through the element's own setter, so a test has to go through the original one.
  const proto = el.tagName === "TEXTAREA" ? dom.window.HTMLTextAreaElement.prototype : dom.window.HTMLInputElement.prototype;
  await act(async () => { Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, text); el.dispatchEvent(new dom.window.Event("input", { bubbles: true })); });
}
/** What a screen reader calls it: its own label, or else its words. */
export function nameOf(el: Element): string { const by = el.getAttribute("aria-labelledby"); if (by) return by.split(" ").map((i) => el.ownerDocument.getElementById(i)?.textContent ?? "").join(" ").trim(); return (el.getAttribute("aria-label") ?? el.textContent ?? "").replace(/\s+/g, " ").trim(); }
export function toldBy(el: Element): string { return (el.getAttribute("aria-describedby") ?? "").split(" ").filter(Boolean).map((i) => el.ownerDocument.getElementById(i)?.textContent ?? "").join(" "); }
/** Asks the page to keep still, as a phone with less motion does. */
export function still(dom: JSDOM, on = true) { Object.defineProperty(dom.window, "matchMedia", { configurable: true, value: (q: string) => ({ matches: on && /reduce/.test(q), addEventListener() {}, removeEventListener() {} }) }); }
