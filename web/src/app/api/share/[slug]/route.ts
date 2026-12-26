/**
 * GET /api/share/<agent>?v=<version>: THE PICTURE BESIDE A PASTED LINK, this agent with its own face and its name.
 *
 * It is asked for by the servers of X, Telegram and Apple, which show it to everybody and keep it for a week. So there is
 * always a picture: whatever goes wrong here, they are sent to the general one. Only an address where nobody lives is a 404.
 * On it is what anybody sees on the agent's page without signing in, and nothing else of that page.
 */
import { SLUG_RE } from "@merrymen/identity-store";
import { faceVersion, linkFace, type LinkFace } from "@/lib/link-face";
import { linkStudio } from "@/lib/link-studio";
import { steadyPace } from "@/lib/pace";
import { walletNotSupported } from "@/lib/route-guard";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Its own version can be kept: another face has another address. Under any other it is only good for now. */
const KEPT = "public, max-age=86400, s-maxage=604800", FOR_NOW = "public, max-age=300";
/** Those who show links ask from a few addresses for all their readers, and what is kept costs nothing. */
const pace = steadyPace({ owner: 60, address: 240 });
/** And so many that are not kept yet may be painted for one address: it goes round all agents once, and does not keep the painter from others. */
const paints = steadyPace({ owner: 20, address: 20 });
const studio = linkStudio<LinkFace>(async ({ look, name }, until) => {
  const [{ sharePicture }, { turnsUntil }] = await Promise.all([import("@/world/server/share-picture"), import("@/world/server/turns")]);
  return sharePicture(look, name, turnsUntil(until));
});

const general = () => new Response(null, { status: 302, headers: { Location: "/og.png", "Cache-Control": "no-store" } });
const nobody = () => new Response("Nobody lives at this address.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const walletRefused = walletNotSupported(req);
  if (walletRefused) return walletRefused;
  const { slug } = await params;
  if (!SLUG_RE.test(slug)) return nobody();
  if (pace(req)) return general();
  try {
    const face = await linkFace(slug);
    if (!face) return nobody();
    const version = faceVersion(face), picture = await studio(`${slug} ${version}`, face, () => !paints(req));
    if (!picture) return general();
    return new Response(new Uint8Array(picture), { headers: { "Content-Type": "image/jpeg", "Content-Length": String(picture.length), "X-Content-Type-Options": "nosniff", "Cache-Control": new URL(req.url).searchParams.get("v") === version ? KEPT : FOR_NOW } });
  } catch {
    return general();
  }
}
