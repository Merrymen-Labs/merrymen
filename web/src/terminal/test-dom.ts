import { JSDOM } from "jsdom";
import React, { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";

/** Fresh DOM per test, with no network or browser profile. */
/**
 * How many sums the browser's own crypto is still working on. Addresses and signatures are worked out beside the loop, and
 * a slow machine takes longer over them than any number of turns: a page has settled only once this is 0.
 */
let sums = 0;
export const sumsAtWork = () => sums;
for (const name of ["digest", "importKey", "sign", "verify"] as const) {
  const real = crypto.subtle[name].bind(crypto.subtle) as (...args: unknown[]) => Promise<unknown>;
  Object.defineProperty(crypto.subtle, name, { configurable: true, writable: true, value: (...args: unknown[]) => { sums++; return real(...args).finally(() => { sums--; }); } });
}

export function testDom() {
  const dom = new JSDOM('<div id="root"></div>', { url: "https://app.example.test", pretendToBeVisual: true });
  const originals = new Map<string, PropertyDescriptor | undefined>();
  const values: Record<string, unknown> = { React, IS_REACT_ACT_ENVIRONMENT: true };
  for (const name of ["window", "document", "navigator", "HTMLElement", "Element", "Node", "Event", "MouseEvent", "localStorage", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame"]) {
    values[name] = (dom.window as unknown as Record<string, unknown>)[name];
  }
  for (const [name, value] of Object.entries(values)) {
    originals.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
  }
  const container = dom.window.document.getElementById("root")!;
  let root: Root = createRoot(container);
  printShort(container);
  return {
    dom, container,
    render: async (node: ReactNode) => { await act(async () => { root.render(node); }); },
    click: async (text: string) => {
      const button = Array.from(container.querySelectorAll("button")).find(b => b.textContent?.trim() === text);
      if (!button) throw new Error(`Missing button: ${text}`);
      await act(async () => { button.click(); });
    },
    remount: async (node: ReactNode) => {
      await act(async () => root.unmount());
      root = createRoot(container);
      await act(async () => root.render(node));
    },
    close: async () => {
      await act(async () => root.unmount());
      dom.window.close();
      for (const [name, descriptor] of originals) {
        if (descriptor) Object.defineProperty(globalThis, name, descriptor);
        else Reflect.deleteProperty(globalThis, name);
      }
    },
  };
}

let drawn = 0;
/**
 * AN ELEMENT IN A FAILED CHECK PRINTS AS ITS TAG AND CLASS. React keeps two keys
 * of its own on everything it draws, and the whole page hangs on them: a failing
 * `assert.equal(element, null)` printed all of it. Both keys stay where they are
 * and work as before, only out of the printer's sight. The number is for
 * `deepEqual`: two elements alike are still two.
 */
function printShort(container: HTMLElement) {
  const { Node } = container.ownerDocument.defaultView!;
  const id = Object.keys(container).find((key) => key.startsWith("__reactContainer$"))?.split("$")[1];
  for (const key of Object.keys(container)) Object.defineProperty(container, key, { enumerable: false });
  for (const key of [`__reactFiber$${id}`, `__reactProps$${id}`]) {
    Object.defineProperty(Node.prototype, key, {
      configurable: true,
      get: () => undefined,
      set(this: Node, value: unknown) {
        Object.defineProperty(this, key, { value, writable: true, configurable: true, enumerable: false });
        if (Object.hasOwn(this, Symbol.toStringTag)) return;
        const n = ++drawn;
        Object.defineProperty(this, Symbol.toStringTag, { configurable: true, get: () => `${tagOf(this)} #${n}` });
      },
    });
  }
}
function tagOf(node: Node): string {
  if (node.nodeType !== 1) return node.nodeName;
  const element = node as Element, classes = element.getAttribute("class");
  return classes ? `<${element.localName} class="${classes}">` : `<${element.localName}>`;
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

export function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(r => { resolve = r; });
  return { promise, resolve };
}
