import assert from "node:assert/strict";
import { after, it } from "node:test";
import { beginTheList } from "./begin-list";

const was = process.env.MERRYMEN_HOSTED;
after(() => { if (was === undefined) delete process.env.MERRYMEN_HOSTED; else process.env.MERRYMEN_HOSTED = was; });

it("the first question to a hosted server begins the coin list, once, and its failure is nobody's error; on somebody's own machine nothing is asked before a page is", async () => {
  let made = 0;
  const read = async () => { made++; throw new Error("upstream refused"); };
  delete process.env.MERRYMEN_HOSTED;
  beginTheList(read);
  assert.equal(made, 0);
  process.env.MERRYMEN_HOSTED = "1";
  beginTheList(read);
  beginTheList(read);
  assert.equal(made, 1);
  await new Promise((r) => setImmediate(r));
});
