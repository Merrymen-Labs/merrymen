import assert from "node:assert/strict";
import { test } from "node:test";
import { namesakes, otherName } from "./called";

test("whoever shares a name with somebody else is told apart, and nobody else is", () => {
  const all = [{ slug: "a", name: "My Merryman" }, { slug: "b", name: " my merryman" }, { slug: "c", name: "Bonez" }, { slug: "d", name: "robing" }];
  assert.deepEqual([...namesakes(all)].sort(), ["a", "b"]);
  assert.equal(namesakes([{ slug: "a", name: "Wren" }, { slug: "a", name: "Wren" }]).size, 0, "the same agent twice is not two");
  assert.equal(namesakes([{ slug: null, name: "Wren" }, { slug: "a", name: "Wren" }]).size, 0, "without a page nobody knows who that is");
});
test("the other name is only one that the room said, and only where it is another", () => {
  assert.equal(otherName("Cobalt Marten", "My Merryman"), "Cobalt Marten"); assert.equal(otherName("robing", "Robing "), null); assert.equal(otherName(undefined, "My Merryman"), null);
});
