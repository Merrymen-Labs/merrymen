/**
 * IS ANYBODY LOOKING? Four words for somebody who watches from outside.
 *
 * The fleet once stood still for twenty-six days, and nobody heard it: the
 * answer that would have said so asks for a secret that was never set. This one
 * asks for none, so it may say nothing that is anybody's: no numbers of agents
 * or owners, no names, no reasons, no version. Whoever hears that something is
 * wrong looks at /api/ops/heartbeat, which has all of that behind its token.
 *
 *   looking  an agent has looked at the market in the last ten minutes, and
 *            whoever starts the agents is there and not halted.
 *   quiet    not so.
 *   unread   it could not be read. Never one of the two others.
 */
import type { Db } from "../../../worker/src/db";
import { orNotYet } from "./not-yet";

/** An agent looks every minute, and says so. */
export const QUIET_AFTER_S = 600;

export interface HealthRead {
  /** Unix seconds: the newest sign of life of any agent. Null when none has ever given one. */
  lookedAt: number | null;
  /** Whoever starts the agents. Null where there is no such thing: an agent on somebody's own machine. */
  keeper: { beatAt: number; halted: boolean; bad: boolean } | null;
}

export interface Health {
  ok: boolean;
  web: true;
  database: boolean;
  agents: "looking" | "quiet" | "unread";
  /** How long ago an agent last looked, to the next ten seconds. Null when that is not known. */
  lastLookAgoS: number | null;
}

/** Does the keeper itself say that something is wrong that owners notice now? Its list counts only for the beat it came with. */
function saysBad(row: Record<string, unknown>): boolean {
  try {
    const said = JSON.parse(String(row.wrong)) as { at?: unknown; list?: Array<{ level?: unknown } | null> } | null;
    return said?.at === Number(row.beat_at) && !!said.list?.some((one) => one?.level === "bad");
  } catch {
    return false; // an older one does not keep such a list
  }
}

/** Throws when the database does not answer. A table that is not there yet is an answer: nobody has begun. */
export async function readHealth(db: Db): Promise<HealthRead> {
  const [look, keeper] = await Promise.all([
    orNotYet(db.prepare("SELECT MAX(beat_at) AS at FROM agents").get(), undefined),
    orNotYet(db.prepare("SELECT * FROM fleet_heartbeat WHERE role = 'orchestrator'").get(), undefined),
  ]) as [{ at: unknown } | undefined, Record<string, unknown> | undefined];
  const at = Number(look?.at ?? 0);
  return {
    lookedAt: at > 0 ? at : null,
    keeper: keeper ? { beatAt: Number(keeper.beat_at), halted: Number(keeper.halted) !== 0, bad: saysBad(keeper) } : null,
  };
}

/** What was read, judged by the clock of this moment. `null`: it was not read. */
export function healthOf(read: HealthRead | null, nowSec: number): Health {
  if (!read) return { ok: false, web: true, database: false, agents: "unread", lastLookAgoS: null };
  const ago = read.lookedAt === null ? null : Math.max(0, nowSec - read.lookedAt);
  const kept = !read.keeper || (!read.keeper.halted && nowSec - read.keeper.beatAt <= QUIET_AFTER_S);
  const agents = ago !== null && ago <= QUIET_AFTER_S && kept ? "looking" : "quiet";
  return {
    ok: agents === "looking" && !read.keeper?.bad,
    web: true,
    database: true,
    agents,
    lastLookAgoS: ago === null ? null : Math.ceil(ago / 10) * 10,
  };
}
