"use client";

import { useAgentImage } from "@/world/logic/useAgentImage";

/**
 * PICK A PICTURE FOR YOUR AGENT.
 *
 * This is the drawing. Why it uploads the moment a file is chosen, and what is
 * shown meanwhile, are in world/logic/useAgentImage.ts.
 */
export function AgentImageField({
  kind,
  slug,
  label,
  hint,
}: {
  kind: "avatar" | "banner";
  /** Null before an agent exists — there is nothing to show and nowhere to put it. */
  slug: string | null;
  label: string;
  hint: string;
}) {
  const { phase, input, busy, error, shown, remove, pick, imageFailed } = useAgentImage({ kind, slug });

  if (phase === "no-agent") {
    return (
      <div className="mm-field setting-field">
        <span className="mm-label">{label}</span>
        <p className="mm-hint">Deploy an agent first — a picture needs something to belong to.</p>
      </div>
    );
  }

  return (
    <div className="mm-field setting-field">
      <span className="mm-label">{label}</span>
      <div className={`agent-image-pick ${kind}`}>
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element -- served from our
          // own origin at a bounded size; next/image would add a loader for nothing.
          <img className={`agent-image-preview ${kind}`} src={shown} alt="" onError={imageFailed} />
        ) : (
          // NOT AN ERROR STATE. Most agents have no picture, and the feed draws
          // a seeded gradient for them; this says so rather than showing a
          // broken frame.
          <span className={`agent-image-empty ${kind}`} aria-hidden />
        )}
        <div className="agent-image-actions">
          <input
            ref={input}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            disabled={busy}
            onChange={pick}
          />
          {shown && (
            <button type="button" className="mm-btn danger sm" disabled={busy} onClick={() => void remove()}>
              remove
            </button>
          )}
        </div>
      </div>
      <p className="mm-hint">{hint}</p>
      {busy && <p className="mm-hint">updating…</p>}
      {error && <p className="mm-hint mm-bad">{error}</p>}
    </div>
  );
}
