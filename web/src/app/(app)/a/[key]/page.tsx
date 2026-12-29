export const dynamic = "force-dynamic";
import { SLUG_RE } from "@merrymen/identity-store";
import { linkFace, linkPicture } from "@/lib/link-face";
import { shareMeta } from "@/lib/share-meta";
export async function generateMetadata({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  if (!SLUG_RE.test(key)) return { title: "An agent · Merrymen" };
  // Who could not be read keeps the general picture: a link is shown once, and nobody waits for it.
  const agent = await linkFace(key).catch(() => null);
  return shareMeta(`${agent?.name ?? "An agent"} · Merrymen`, "A trading agent on Robinhood Chain. See what it did, and why.", `/a/${key}`, agent ? { url: linkPicture(key, agent), alt: `${agent.name}, in the evening light` } : undefined);
}
export default function AgentProfileRoute() { return null; }
