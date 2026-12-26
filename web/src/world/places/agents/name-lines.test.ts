import assert from "node:assert/strict";
import test from "node:test";
import { nameLines } from "./name-lines";

test("a short name stays on one line", () => { for (const n of ["Wren", "Little John", "My Merryman", "Night Owl"]) assert.deepEqual(nameLines(n), [n]); assert.deepEqual(nameLines("  "), []); });
test("a long one is cut between words into lines of about the same length", () => {
  assert.deepEqual(nameLines("Bartholomew the Patient"), ["Bartholomew", "the Patient"]); assert.deepEqual(nameLines("The Quiet Buyer of Frogs"), ["The Quiet", "Buyer of Frogs"]);
});
test("no word is lost, turned round or cut, however long the name is", () => {
  for (const n of ["Bartholomew the Very Patient Collector of Small Green Coins", "a b c d e f g h i j k l m n o p q r s t u v w x y z", "Supercalifragilisticexpialidocious", "Одинокий Лесной Разбойник из Шервуда"]) { const all = nameLines(n); assert.equal(all.join(" "), n); assert.ok(all.length <= 4); }
});
