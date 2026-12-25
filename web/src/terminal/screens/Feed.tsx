import { emptyFor } from "../beat";
import type { LiveAgent, LiveToken, ReadState, Thesis } from "../live";
import { Empty, ReadEmpty } from "../ui";
import { Wire } from "../wire";
import { useFeed } from "@/world/logic/useFeed";

/**
 * THE FEED, AND THE FILTER THAT STOPPED BEING A DRAWER.
 *
 * What was here: a modal sheet behind an icon, with eight topic checkboxes and
 * an asset-type dropdown — a filter UI a person had to open, read and configure
 * before it did anything, on the screen the owner calls the main tab. Nobody
 * opens a drawer to find out what is on a feed.
 *
 * What replaced it: the owner's own five pills, always visible, one tap each —
 * All · Trades · Theses · Debate · Top. `Top` is only rendered where likes
 * actually exist: on a self-hosted install there is nobody to attribute one to,
 * and a pill that can never fill is exactly the "button with no value" this
 * redesign is removing.
 *
 * The eight topics are not mourned. "Price spikes", "Profit milestones" and
 * "New traders" were derived filters over the same rows, invisible behind two
 * taps, and none of them answered the question a reader actually arrives with:
 * what did the agents do, and what did they say about it.
 *
 * HOLDS GOT THEIR OWN PILL because they were drowning everything else. A
 * strategy re-proposes the same hold on every name every tick; laid out one
 * per row they were the whole of "All". There each agent's UNCHANGED holds are
 * one line — "still watching 12 tokens · latest: hold X" — while a fresh or
 * changed hold keeps its own row, and Holds lays every one of them out again.
 * Counted, never dropped.
 */

export function Feed({
  compact = false,
  theses,
  tokens,
  agents,
  onToken,
  onProfile,
  onDesk,
  read = "ok",
}: {
  compact?: boolean;
  /** Whether the theses read happened at all — see ReadEmpty. */
  read?: ReadState;
  theses: Thesis[];
  tokens: LiveToken[];
  agents: LiveAgent[];
  onToken: (id: string) => void;
  onProfile: (slug: string) => void;
  onDesk: () => void;
}) {
  const {
    setPill, sort, setSort, realOnly, likes, pills, active, beats, replies, fresh, shown, lanes, toggleReal,
    showEverything, filteredEmpty,
  } = useFeed({ theses, agents });

  return (
    <div className="page feed-page">
      <header className="feed-head">
        {compact ? <h2>Latest activity</h2> : <h1 className="top-title">Feed</h1>}
      </header>

      <div className="feed-views" role="group" aria-label="Filter the feed">
        {pills.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={active === p.id}
            className={active === p.id ? "on" : ""}
            onClick={() => setPill(p.id)}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="feed-real-row">
        <button
          type="button"
          className={realOnly ? "feed-real on" : "feed-real"}
          aria-pressed={realOnly}
          title={realOnly ? "Showing only agents trading real money" : "Hide agents on a paper book"}
          onClick={toggleReal}
        >
          Real money
        </button>
      </div>
      {likes && <div className="feed-sort-row"><label className="feed-sort"><span className="sr-only">Sort posts</span><select aria-label="Sort posts" value={sort} onChange={event=>setSort(event.target.value)}><option value="latest">Latest</option><option value="liked">Most liked</option></select></label></div>}
      {sort === "liked" && likes && !likes.read && <p role="status">Likes unavailable.</p>}
      {shown.length === 0 ? (
        filteredEmpty ? (
          <Empty
            title={emptyFor(active, likes?.read ?? false, realOnly)}
            action={{
              label: "Show everything",
              onClick: showEverything,
            }}
          />
        ) : (
          <ReadEmpty
            state={read}
            title="Quiet."
            action={{ label: "Fund an agent", onClick: onDesk }}
          />
        )
      ) : (
        <Wire
          lanes={lanes}
          tokens={tokens}
          onToken={onToken}
          onAgent={onProfile}
          likes={likes ?? undefined}
          mentions={replies}
          fresh={fresh}
        />
      )}
    </div>
  );
}
