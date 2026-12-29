/**
 * WHAT A COIN'S MAKER WROTE ABOUT IT WHEN THEY LAUNCHED IT. Pure.
 *
 * Anybody can launch a coin and write anything into it, so all of this is
 * somebody's claim and the page shows it as theirs. "Wrote nothing" is a claim
 * too, and only the server can make it (`bare` in lib/read-discoveries.ts):
 * when the chain did not answer there are no words, and nobody kept silent.
 *
 * A LINK IS NAMED BY WHERE IT LEADS. The field that should hold an X account
 * holds whatever was typed into it, so what a link is comes from its address,
 * and the address is written out. Only https, only a real host, and no name or
 * password in front of it: those are there to make one place look like another.
 */
import { plainName } from "./shared-name";

export interface OwnLink {
  kind: "x" | "telegram" | "site";
  /** What to write: the whole host as the browser reads it, and on X and Telegram the account too. */
  shown: string;
  href: string;
}

export interface OwnWords {
  says: string | null;
  links: OwnLink[];
  /** The chain answered, and nothing was written: no text, no link. */
  silent: boolean;
}

const KIND: Record<string, OwnLink["kind"]> = { "x.com": "x", "twitter.com": "x", "t.me": "telegram", "telegram.me": "telegram" };

export function linkOf(raw: unknown): OwnLink | null {
  const text = typeof raw === "string" ? raw.trim() : "";
  if (!/^https:\/\//i.test(text)) return null;
  let at: URL;
  try { at = new URL(text); } catch { return null; }
  if (at.protocol !== "https:" || at.username || at.password || !/\.[a-z][a-z0-9-]*$/.test(at.hostname)) return null;
  const kind = KIND[at.hostname.replace(/^(?:www|mobile)\./, "")] ?? "site", account = kind === "site" ? "" : at.pathname.split("/")[1] ?? "";
  // An account is a few plain letters. Whatever else stands there is left to the browser to show.
  return { kind, shown: /^[\w+-]{1,40}$/.test(account) ? `${at.host}/${account}` : at.host, href: at.href };
}

/** One launch as the server hands it out. Null: what its maker wrote was not read. */
export function ownWords(row: { [field: string]: unknown }): OwnWords | null {
  const says = plainName(row.description), typed = [row.website, row.twitter, row.telegram], silent = row.bare === true;
  // A picture comes with the same answer as the words, so where there is one the words were read as well.
  if (!silent && ![says, row.logo, ...typed].some((x) => typeof x === "string" && x)) return null;
  const links = typed.flatMap((x) => linkOf(x) ?? []);
  return { says, links: links.filter((l, i) => links.findIndex((k) => k.href === l.href) === i), silent };
}
