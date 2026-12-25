/**
 * WHERE SOMEBODY IS AFTER A PAGE WAS OPENED INSIDE THE APP. The tab kept the title of the page that was loaded first, and
 * the keyboard stood on nothing, because what had been pressed was gone with its page.
 */
import assert from "node:assert/strict";
import { it } from "node:test";
import { act } from "react";
import { open } from "./stand-in";

it("the tab says which place it is, and the keyboard goes on inside the new page", async () => {
  const p = await open("/home"), doc = p.dom.window.document, came = doc.title; try {
    const pause = () => act(async () => { await new Promise((ok) => setTimeout(ok, 460)); });
    await p.settle(); assert.equal(doc.title, came, "the first page keeps the title it came with");
    await p.go("/markets"); await pause(); assert.equal(doc.title, "Market · Merrymen"); assert.ok(doc.activeElement?.classList.contains("fhill-land"), doc.activeElement?.outerHTML.slice(0, 80));
    await p.go("/home"); await pause(); assert.equal(doc.title, "Merrymen");
    // Whoever writes at that moment is not pulled away.
    const line = doc.createElement("input"); doc.body.append(line); line.focus(); await p.go("/money"); await pause(); assert.equal(doc.activeElement, line); assert.equal(doc.title, "Money · Merrymen");
  } finally { await p.done(); }
});
