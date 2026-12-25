/**
 * THE BOARD AND THE DIRECTORY, each worked out once for everybody who asks
 * (shared-answer.ts). The board asks some ten things of every agent there is;
 * worked out for every visitor by itself, two hundred of them brought the
 * database to a stand and nobody was answered.
 *
 * Every half minute there is a new one while somebody looks, and the last one
 * is handed out meanwhile. When the database is away, the last good one stands
 * for an hour and says how old it is.
 */
import { readAgentDirectory, type AgentDirectory } from "./agent-directory";
import { readBoard, type Board, type LeaderboardRead } from "./read-leaderboard";
import { sharedAnswer } from "./shared-answer";
import { sharedJson } from "./shared-json";
import { asShownNow, onDollarsChange, whoShows } from "./shown-dollars";

const HOUR = 3_600_000;
const NOTHING: LeaderboardRead = { source: "none", agents: [], retired: null, retiredAgents: [] };
/** A list whose retired count nobody could tell is one read without its names: it may stand in, it is not the answer. */
const known = (r: { source: string; retired: number | null }) => r.source !== "none" && r.retired !== null;

export function boardAnswers(from: {
  board?: () => Promise<Board>;
  directory?: () => Promise<AgentDirectory>;
  shows?: typeof whoShows;
} = {}) {
  const board = sharedAnswer<Board>({
    read: from.board ?? (() => readBoard()), ok: (b) => b.whole && known(b.body),
    freshMs: 30_000, staleMs: 150_000, keepMs: HOUR, hangMs: 60_000,
  });
  const directory = sharedAnswer<AgentDirectory>({
    read: from.directory ?? (() => readAgentDirectory()), ok: known,
    freshMs: 10_000, staleMs: 60_000, keepMs: HOUR,
  });
  return {
    forget: board.forget,

    async directory(req: Request): Promise<Response> {
      const got = await directory.get();
      const value = got.value ?? { source: "none", directory: true, fetchedAt: Date.now(), agents: [], retired: null };
      return sharedJson(req, { ...got, value }, "public, max-age=5, s-maxage=15");
    },

    /**
     * Percentages may be kept by a browser and by an edge. A board that holds
     * somebody's dollars may not, so that nobody replays them once they stop
     * publishing them, and here they are asked again before it goes out.
     */
    async board(req: Request): Promise<Response> {
      const got = await board.get();
      const kept = got.value;
      if (!kept) return sharedJson(req, { ...got, value: NOTHING }, "no-store");
      const body = await asShownNow(kept, board.forget, from.shows);
      const dollars = kept.owners.length > 0 || body.agents.some((a) => a.performance?.publicBook === true)
        || body.retiredAgents.some((a) => a.pnlUsdg !== null);
      return sharedJson(req, { ...got, value: body }, dollars ? "no-store" : "public, s-maxage=60, stale-while-revalidate=120");
    },
  };
}
/** This server's own. */
export const publicBoard = boardAnswers();
onDollarsChange(publicBoard.forget);
