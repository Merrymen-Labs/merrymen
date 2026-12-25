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
  es: () => import("./es.json"),
};
export async function tongueOf(tag: LocaleTag): Promise<Tongue> { const open = BOOKS[tag]; return open ? (await open()).default : null; }
