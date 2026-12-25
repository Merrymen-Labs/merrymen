/**
 * WHO A LINK TO AN AGENT IS ABOUT: the name and the face that anybody sees who opens it, and the address of the picture that
 * stands beside the link. The address changes with the name and the look, because whoever shows a link keeps its picture for
 * a week and asks again only for an address that it does not know.
 */
import { createHash } from "node:crypto";
import { SLUG_RE } from "@merrymen/identity-store";
import { lookOf, type Look } from "@/world/look";
import { readLooks } from "./look-store";
import { readAgentSummary } from "./read-agent";
import { PART_MS, tooLate, whileItAnswers } from "./within";

export interface LinkFace { name: string; look: Look }
/** One more whenever the same agent is painted differently, so that every link shows it. */
const PAINTED = 1;

/** Null for an address nobody lives at. Throws when it could not be read, which is not the same. */
export async function linkFace(slug: string): Promise<LinkFace | null> {
  if (!SLUG_RE.test(slug)) return null;
  const [who, looks] = await whileItAnswers(PART_MS, Promise.all([readAgentSummary(slug), readLooks([slug])]), tooLate);
  return who && { name: who.name, look: looks[slug] ?? lookOf(slug) };
}
export const faceVersion = (face: LinkFace): string => createHash("sha256").update(JSON.stringify([PAINTED, face.name, face.look])).digest("hex").slice(0, 12);
export const linkPicture = (slug: string, face: LinkFace): string => `/api/share/${slug}?v=${faceVersion(face)}`;
