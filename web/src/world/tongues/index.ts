/**
 * THE BOOK OF THE ONE LANGUAGE THAT IS READ. The server opens it and hands it to the page, so nobody waits for the other
 * nine and the first words a reader sees are already their own. A language without a book is read in English, whole.
 *
 * Only for the server: a page that imported this would carry every book.
 */
import type { LocaleTag } from "@/lib/locale";
import type { Tongue } from "../words";

type Book = () => Promise<{ default: Record<string, string> }>;
const BOOKS: Partial<Record<LocaleTag, Book>> = {
  es: () => import("./es.json"), id: () => import("./id.json"), ja: () => import("./ja.json"), ko: () => import("./ko.json"), "pt-BR": () => import("./pt-BR.json"),
  ru: () => import("./ru.json"), th: () => import("./th.json"), tr: () => import("./tr.json"), vi: () => import("./vi.json"), "zh-CN": () => import("./zh-CN.json"),
};
export async function tongueOf(tag: LocaleTag): Promise<Tongue> { const open = BOOKS[tag]; return open ? (await open()).default : null; }
