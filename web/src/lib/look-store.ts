/**
 * THE LOOKS OWNERS CHOSE, one row per public address.
 *
 * By address (slug) and not by owner: an address outlives a new permission and
 * a fresh start, a stranger can ask by it, and nothing in here says whose it
 * is. An agent without a row has the look its address grows (world/look.ts).
 *
 * Apart from the settings on purpose. Those are private and steer trading; a
 * hat must never travel in the same write as a limit.
 */
import { keptLook, type Look } from "@/world/look";
import { smallTable } from "@/lib/small-table";

const looks = smallTable({
  file: "agent-looks.sqlite",
  schema: "CREATE TABLE IF NOT EXISTS agent_looks (slug TEXT PRIMARY KEY, look TEXT NOT NULL, updated_at INTEGER NOT NULL);",
  lock: 1_297_692_161,
});

/** The chosen looks among these, by address. Whoever chose none is not in it. Throws when the table cannot be read. */
export async function readLooks(slugs: readonly string[]): Promise<Record<string, Look>> {
  if (slugs.length === 0) return {};
  const rows = await looks.use((db) => db.prepare(`SELECT slug, look FROM agent_looks WHERE slug IN (${slugs.map(() => "?").join(", ")})`).all(...slugs));
  const found: Record<string, Look> = {};
  for (const row of rows as { slug: string; look: string }[]) {
    let raw: unknown = null;
    try {
      raw = JSON.parse(row.look);
    } catch {
      // One spoiled row is one agent back in the look it was born with, not everybody's.
      continue;
    }
    found[row.slug] = keptLook(raw, row.slug);
  }
  return found;
}

/** `look` has been through checkLook. */
export async function saveLook(slug: string, look: Look, now = Math.floor(Date.now() / 1000)): Promise<void> {
  await looks.use((db) =>
    db
      .prepare("INSERT INTO agent_looks (slug, look, updated_at) VALUES (?, ?, ?) ON CONFLICT(slug) DO UPDATE SET look = excluded.look, updated_at = excluded.updated_at")
      .run(slug, JSON.stringify(look), now),
  );
}
