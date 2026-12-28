import assert from "node:assert/strict";
import { test } from "node:test";
import { onlyHere, SOURCE } from "../rehearse/only-here";

test("a rehearsal of buys starts only when every address but the source of the copy is on this computer", () => {
  onlyHere({ copy: "http://127.0.0.1:8545", bundler: "http://127.0.0.1:4337/api/bundler/v2/4663/rpc" });
  for (const url of [SOURCE, "https://api.pimlico.io/v2/4663/rpc", "http://127.0.0.1.example.com", "http://10.0.0.2:8545", "http://127.0.0.1@example.com", "http://example.com/?127.0.0.1", "not an address", ""]) {
    assert.throws(() => onlyHere({ copy: "http://127.0.0.1:8545", bundler: url }), /^Error: Refused: /, url);
  }
  assert.throws(() => onlyHere({}, "https://rpc.example.com"), /^Error: Refused: /);
});
