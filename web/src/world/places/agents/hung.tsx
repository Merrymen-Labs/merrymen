"use client";
/**
 * WHAT THE OWNER HUNG UP on their agent's page: a banner across it, and the picture that stands for its face in every list.
 * The figure on the hill stays the figure. Neither holds a place open while it is fetched, and neither takes the first words
 * away from whoever is reading them: they hang below those.
 */
import { useEffect } from "react";
import { Face, Photo } from "../../kit";
import { lostPicture, useHung } from "../../logic/pictures";
import type { Look } from "../../look";

export function Hung({ slug, look }: { slug: string; look: Look }) {
  const { src: face, ask: askFace } = useHung(slug), { src: banner, ask: askBanner } = useHung(slug, "banner"); useEffect(askFace, [askFace]); useEffect(askBanner, [askBanner]);
  if (!face && !banner) return null;
  return <div className="ag-hung" data-banner={banner ? "" : undefined} aria-hidden="true">{banner && <Photo kind="banner" slug={slug} src={banner} onGone={() => lostPicture(banner)} />}{face && <span className="ag-hung-f"><Face slug={slug} look={look} size={banner ? 84 : 96} /></span>}</div>;
}
