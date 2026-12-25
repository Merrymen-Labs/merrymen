import assert from "node:assert/strict";
import test from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { sayOf } from "../../words";
import { glue, listed } from "./glue";

(globalThis as { React?: typeof React }).React = React; // Without the page's own tools the pieces are made by this name.
const html = (nodes: React.ReactNode) => renderToStaticMarkup(React.createElement(React.Fragment, null, nodes)), G = (w: string) => React.createElement("a", { href: "/x" }, w);
const say = sayOf({ did: "{who} {verb} {what}", owner: "Its owner is {owner} on X.", names: "It names {names}.", only: "Nothing here." });
test("the stop after a gold word hangs on it, wherever the sentence comes from", () => {
  assert.equal(html(glue([...say.with("did", { who: G("Wren"), verb: "bought", what: G("TSLA") }), "."])), '<a href="/x">Wren</a> bought <span class="ag-glue"><a href="/x">TSLA</a>.</span>');
  assert.equal(html(glue(say.with("owner", { owner: G("@milla") }))), 'Its owner is <a href="/x">@milla</a> on X.'); assert.equal(html(glue([...say.with("only", {}), "."])), "Nothing here..");
  assert.equal(html(glue([G("MOSS"), ": past the cap", "."])), '<span class="ag-glue"><a href="/x">MOSS</a>:</span> past the cap.');
});
test("no word is lost and none is added", () => {
  const bare = (s: string) => s.replace(/<[^>]+>/g, ""); assert.equal(bare(html(glue(say.with("names", { names: listed([G("Wren"), G("Ash"), G("Tuck")], "and") })))), "It names Wren, Ash and Tuck.");
  assert.equal(bare(html(listed([G("Wren")], "and"))), "Wren"); assert.equal(bare(html(listed([G("Wren"), G("Ash")], "and"))), "Wren and Ash"); assert.equal(bare(html(listed([G("Wren"), G("Ash")], "and", true))), "Wren, Ash"); assert.equal(bare(html(listed(["a", "b", "c", "d"], "und"))), "a, b, c und d");
  assert.equal(html(listed([G("Wren"), G("Ash"), G("Tuck")], "and")), '<span><span class="ag-glue"><a href="/x">Wren</a>,</span></span><span> <a href="/x">Ash</a></span><span> and <a href="/x">Tuck</a></span>');
});
