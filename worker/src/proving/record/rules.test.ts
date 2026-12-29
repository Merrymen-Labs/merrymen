/** No rule is changed under a number that has begun. When this fails, count the record's NUMBER up in rules.ts and write its new fingerprint here: the old record ends as it stands and stays to be read. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fingerprint, KEYS, NUMBER, RULES, sha } from "./rules";

test("the rules are the ones each number began with", () => {
  assert.deepEqual(KEYS.map((k) => [k, NUMBER[k], fingerprint(k)]), [
    ["patient", 1, "ef335238654d64987ab4178ffb2ba9bff721a99e0ec25aa12ca91725805fffc2"],
    ["results", 1, "b4c0cc53709d37c89894d3f1ed74373b51f0a825430ca97c430236146451756c"],
    ["day", 1, "590344688bd4a01fb32f245c0e5d0305055ffef6e4cee0493e31d15407f00084"],
  ]);
});
test("what the 600 remember in the beginning is the file the rules name", () => {
  assert.equal(sha(readFileSync(new URL("./seed.json.br", import.meta.url))), RULES.patient.seed);
});
