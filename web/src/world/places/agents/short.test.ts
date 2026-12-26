import assert from "node:assert/strict";
import { test } from "node:test";
import { cutAt, ended } from "./short";

test("no word is cut in half, and nothing hangs before the dots", () => {
  const all = "Two flat days, then a crowd. I took a small piece and I am watching the exits.";
  assert.equal(cutAt(all, all.indexOf("the exits"), false), "Two flat days, then a crowd. I took a small piece and I am watching…");
  assert.equal(cutAt(all, all.indexOf("the exits"), true), "Two flat days, then a crowd. I took a small piece and I am…");
  assert.equal(cutAt(all, all.indexOf("tching"), false), "Two flat days, then a crowd. I took a small piece and I am…");
  assert.equal(cutAt(all, all.indexOf(" I took"), false), "Two flat days, then a crowd…"); assert.equal(ended("he said, “"), "he said…");
});
test("a language without spaces and a word without an end lose a letter or two and no more", () => {
  assert.equal(cutAt("我只是为了汤来的今天没有买家", 8, true), "我只是为了汤…"); assert.equal(cutAt(`0x${"ab".repeat(40)}`, 30, true), `0x${"ab".repeat(13)}…`);
});
