/**
 * WHAT A LIBRARY THROWS, as something a person can read. Under its own sentence the one that talks to the chain writes
 * the address it asked, the request, its details and its version: those are for us. And "HTTP request failed", "Failed
 * to fetch" and "Load failed" are three names of one thing that can be said plainly. Whatever else was said stays as it
 * came: it may be about somebody's money. Pure.
 */
export const UNREACHED = "The network can't be reached just now.";

/** Its version stands last; a text that was cut before it still shows the address and the request. */
const THEIRS = /\nVersion: (?:viem|@wagmi\/\w+)@|\nURL: https?:[\s\S]*\nRequest body: /;
const BELOW = /\n\s*(?:Status: \d|URL: |Request body: |(?:Request|Raw Call|Estimate Gas) Arguments:|Contract Call:|Docs: |Details: |Version: )/;
/** These first lines say nothing by themselves: the reason is in the details. */
const EMPTY = /^(?:RPC Request failed|An unknown RPC error occurred|An internal error was received)\.$/;
const NAMES = "(?:HTTP request failed|The request took too long to respond|Failed to fetch|fetch failed|Load failed|NetworkError when attempting to fetch resource|The network connection was lost|The Internet connection appears to be offline)";
const AT_FIRST = new RegExp(`^(?:TypeError: )?${NAMES}(?:\\.|$)`), LATER = new RegExp(`([.:] )${NAMES}(?=\\. |\\.?$)`);

export function plainly(words: string): string {
  let said = words;
  if (THEIRS.test(words)) {
    said = words.slice(0, words.search(BELOW)).replace(/\s*\n\s*/g, " ").trim();
    const why = EMPTY.test(said) && /\nDetails: (.+)/.exec(words)?.[1]?.trim(); if (why) said = why;
  }
  if (AT_FIRST.test(said.trim())) return UNREACHED;
  const told = said.replace(LATER, (_, before: string) => before + UNREACHED.slice(0, -1)); return told === said || /[.!?]$/.test(told) ? told : `${told}.`;
}
