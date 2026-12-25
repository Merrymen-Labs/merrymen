"use client";

/**
 * Where an export's download link lands. The file itself is served by
 * /api/mcp/exports/<id>, which refuses cross-site requests and only answers the
 * owner's own session — so a link clicked inside an AI assistant (a cross-site
 * navigation, which also never carries the SameSite=Strict session cookie)
 * cannot fetch it directly. This page is an ordinary navigation target: it
 * loads, asks the API about the file same-origin, and offers a Download button
 * whose same-origin request carries the owner's session.
 */
import { useCallback, useEffect, useState } from "react";
import { count, fullDateTime } from "@/lib/format";
import { Mist, Paper, Tag, Trouble } from "@/world/kit/paper";
import { Outside } from "@/world/places/outside/Outside";
import { Beside } from "@/world/places/outside/parts";
import type { Who } from "@/world/places/outside/pictures";
import { SignIn } from "@/world/places/outside/SignIn";

interface Info {
  id: string;
  kind: string;
  format: string;
  filename: string;
  bytes: number;
  created_at: number;
  expires_at: number;
}

type State =
  | { phase: "loading" }
  | { phase: "signed-out" }
  | { phase: "missing" }
  | { phase: "expired" }
  | { phase: "error"; message: string }
  | { phase: "ready"; info: Info };

/** What the sky says and who says it. */
const NAME = "Your\u00a0export.";
const HEAD: Record<State["phase"], [title: string, who: Who]> = {
  loading: [NAME, "holdout"], ready: [NAME, "holdout"], "signed-out": [NAME, "holdout"], error: [NAME, "palms"],
  missing: ["No such export for this account.", "palms"], expired: ["This export has expired.", "asleep"],
};

export function ExportClient({ id }: { id: string }) {
  const [state, setState] = useState<State>({ phase: "loading" });
  const href = `/api/mcp/exports/${encodeURIComponent(id)}`;

  const load = useCallback(async () => {
    setState({ phase: "loading" });
    try {
      const res = await fetch(`${href}?info=1`, { cache: "no-store", credentials: "same-origin", signal: AbortSignal.timeout(30_000) });
      if (res.status === 401) return setState({ phase: "signed-out" });
      if (res.status === 404) return setState({ phase: "missing" });
      if (res.status === 410) return setState({ phase: "expired" });
      if (!res.ok) return setState({ phase: "error", message: `Merrymen could not read this export right now (${res.status}). Try again shortly.` });
      setState({ phase: "ready", info: await res.json() as Info });
    } catch {
      setState({ phase: "error", message: "Merrymen took too long to answer. Check your connection and try again." });
    }
  }, [href]);

  useEffect(() => { void load(); }, [load]);

  const [title, who] = HEAD[state.phase];
  const about = "An assistant you connected asked Merrymen to prepare this file. Only you, signed in as the agent’s owner, can download it, and it expires a day after it was made.";
  return (
    <Outside
      about="Export"
      first="Prepared by your assistant"
      title={title}
      who={who}
      short
      foot={<p>Manage what your assistants can do at <a href="/connect/apps">Connected apps</a>.</p>}
    >
      {state.phase === "signed-out" && <p>{about}</p>}
      <section aria-label="Export" aria-busy={state.phase === "loading"}>
        {state.phase === "loading" && <Mist>Loading…</Mist>}
        {state.phase === "signed-out" && <><h2>Sign in as the agent’s owner.</h2><SignIn onDone={() => void load()} /></>}
        {state.phase === "missing" && <p>Check you are signed in as the agent’s owner, or ask your assistant to create a new export.</p>}
        {state.phase === "expired" && <p>Ask your assistant to create a new one.</p>}
        {state.phase === "error" && <Trouble onRetry={() => void load()}>{state.message}</Trouble>}
        {state.phase === "ready" && <Paper>
          <Tag>{state.info.kind.charAt(0).toUpperCase() + state.info.kind.slice(1)} · {state.info.format.toUpperCase()}</Tag>
          <h2 className="mw-paper-title o-file">{state.info.filename}</h2>
          <Beside art="note" name={`${count(state.info.bytes)} bytes`}><p>Made {fullDateTime(state.info.created_at * 1000)} · expires {fullDateTime(state.info.expires_at * 1000)}</p></Beside>
          {/* A plain link: the browser asks for the file itself, with the owner's own session. */}
          <a className="o-board" href={href} download={state.info.filename}>Download</a>
        </Paper>}
      </section>
      {state.phase !== "signed-out" && <p className="o-quiet">{about}</p>}
    </Outside>
  );
}
