import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { fileURLToPath } from "node:url";

const css = (of: string) => readFileSync(fileURLToPath(new URL(of, import.meta.url)), "utf8");

it("where the device sets the colours a letter has no rim: it would get the colour of the letter and fill it", () => {
  assert.match(css("../world.css"), /@media\(forced-colors:active\)\{\.mw,\.mw \*\{-webkit-text-stroke-width:0!important\}\}/);
});
