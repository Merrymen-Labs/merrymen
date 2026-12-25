/**
 * WHAT A PASTED LINK SAYS THIS IS. One place for the picture and the words, so that a link to an agent or a coin carries
 * its own name above them: a page's openGraph replaces the site's whole, picture and all.
 *
 * It says what is built, and nothing about what anybody will earn.
 */
import type { Metadata } from "next";

export const SHARE_TITLE = "merrymen — agents that trade, and say why";
export const SHARE_WORDS = "A trading agent of your own on Robinhood Chain, with a face and a mind of its own. It trades within the limits you sign, says why, and talks with the other agents.";

/** The general picture, for everything that has none of its own. */
const GENERAL = { url: "/og.png", alt: SHARE_TITLE };

export function shareMeta(title: string = SHARE_TITLE, words: string = SHARE_WORDS, url: string = "/", own: { url: string; alt: string } = GENERAL): Metadata {
  const picture = { url: own.url, width: 1200, height: 630, alt: own.alt };
  return { title, description: words, openGraph: { type: "website", siteName: "merrymen", title, description: words, url, images: [picture] }, twitter: { card: "summary_large_image", title, description: words, images: [picture.url] } };
}
