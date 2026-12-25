import { DEFAULT_AGENT_NAME } from "@merrymen/core";
import { useName } from "@/world/logic/useName";

/**
 * "NAME YOUR AGENT", ONE TAP, ON THE AGENT'S OWN HEADER.
 *
 * This is the drawing. When it is offered, what is suggested and what a tap
 * saves are in world/logic/useName.ts.
 */
export function NameChip({
  name,
  nameSource,
  slug,
  owner,
  onSettings,
}: {
  name: string;
  /** Where the feed read the name. See useName. */
  nameSource: "settings" | "ledger" | "fallback" | null;
  slug: string | null;
  /** Whose agent it is: the save names them. See useName. */
  owner: string | null;
  onSettings: () => void;
}) {
  const { phase, state, suggestion, save, keepIt } = useName({ name, nameSource, slug, owner });
  if (phase === "nothing") return null;

  if (state.kind === "saved") {
    return (
      <p className="meta" role="status">
        Named {state.name}. It answers to it from its next tick.
      </p>
    );
  }

  return (
    <div className="asks name-chip" role="group" aria-label="Name your agent">
      {suggestion ? (
        <>
          <button type="button" className="ask-chip" disabled={state.kind === "saving"} onClick={() => void save(suggestion)}>
            {`Name your agent: ${suggestion}`}
          </button>
          <button type="button" className="ask-chip" onClick={onSettings}>
            Choose my own
          </button>
        </>
      ) : (
        // No public id yet, so no seed for a suggestion — the name field is
        // the only honest offer.
        <button type="button" className="ask-chip" onClick={onSettings}>
          Name your agent
        </button>
      )}
      <button type="button" className="ask-chip" onClick={keepIt}>
        {`Keep ${DEFAULT_AGENT_NAME}`}
      </button>
      {state.kind === "error" && (
        <p className="meta" role="alert">
          {state.why}
        </p>
      )}
    </div>
  );
}
