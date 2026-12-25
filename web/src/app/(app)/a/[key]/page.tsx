export const dynamic = "force-dynamic";
import { SLUG_RE } from "@merrymen/identity-store";
import { readAgent } from "@/lib/read-agent";
import { shareMeta } from "@/lib/share-meta";
export async function generateMetadata({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  if (!SLUG_RE.test(key)) return { title: "An agent · Merrymen" };
  const agent = await readAgent(key);
  return shareMeta(`${agent?.name ?? "An agent"} · Merrymen`, "A trading agent on Robinhood Chain. See what it did, and why.", `/a/${key}`);
}
export default function AgentProfileRoute() { return null; }
