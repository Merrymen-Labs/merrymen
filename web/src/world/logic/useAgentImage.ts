"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { publishAgentImage, useAgentImageSrc } from "@/terminal/agent-image-state";

/**
 * PICK A PICTURE FOR YOUR AGENT, WITHOUT ITS DRAWING.
 *
 * Moved word for word out of the old picture field.
 *
 * ── WHY THIS IS NOT PART OF THE SETTINGS FORM ────────────────────────────
 *
 * Every other control on the Settings screen edits a field in one draft object
 * that `save()` sends as JSON to `PUT /api/settings`. An image cannot ride that
 * request: the settings blob is sealed under the money DEK and handed to every
 * child worker on every read, so a megabyte of picture in it would make a
 * public avatar depend on the key that decrypts grants (see image-store.ts).
 *
 * So this uploads on selection, to its own endpoint, and reports its own
 * result. The consequence is worth stating because it is visible: unlike the
 * fields around it, there is no Save — choosing a file IS the change, and
 * "Remove" is immediate too.
 *
 * ── AND WHY IT SHOWS A LOCAL PREVIEW BEFORE THE SERVER HAS IT ────────────
 *
 * The server re-encodes an upload (cover-cropped, stripped, webp), so the file
 * on disk and the picture that ends up public are not the same bytes. The local
 * preview is the owner's own file — honest about WHICH image is being set, and
 * deliberately not a promise about the exact crop. Once the upload succeeds the
 * preview switches to the served URL with a version query, so what is shown
 * from then on is the real stored image rather than an optimistic guess.
 */
export type AgentImage = ReturnType<typeof useAgentImage>;

export function useAgentImage({
  kind,
  slug,
}: {
  kind: "avatar" | "banner";
  /** Null before an agent exists — there is nothing to show and nowhere to put it. */
  slug: string | null;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** A local object URL while uploading, then the served URL with a version. */
  const [preview, setPreview] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const base = useAgentImageSrc(slug, kind);
  useEffect(() => { setFailed(false); setPreview(null); }, [base]);
  const shown = preview ?? (failed ? null : base);

  async function upload(file: File) {
    setBusy(true);
    setError(null);
    const local = URL.createObjectURL(file);
    setPreview(local);
    try {
      const r = await fetch(`/api/agent-image/me/${kind}`, {
        method: "PUT",
        // The file IS the body. No multipart, so no parser and no filename —
        // one fewer piece of attacker-chosen text in the system.
        headers: { "content-type": file.type || "application/octet-stream" },
        body: file,
      });
      const body = (await r.json().catch(() => ({}))) as { error?: string; version?: string };
      if (!r.ok) {
        // THE SERVER'S SENTENCE, NOT A GENERIC ONE. It distinguishes "that is
        // not an image" from "this deployment cannot process images", and only
        // one of those is the owner's to act on.
        setError(body.error ?? "that upload did not go through");
        setPreview(null);
        return;
      }
      if (slug) publishAgentImage(slug, kind, body.version ?? String(Date.now()));
      setFailed(false);
      setPreview(null);
    } catch {
      setError("that upload did not go through");
      setPreview(null);
    } finally {
      URL.revokeObjectURL(local);
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/agent-image/me/${kind}`, { method: "DELETE" });
      if (!response.ok) {
        const body = await response.json().catch(() => ({})) as { error?: string };
        setError(body.error ?? "that removal did not go through");
        return;
      }
      if (slug) publishAgentImage(slug, kind, null);
      setPreview(null);
    } catch {
      setError("that did not go through");
    } finally {
      setBusy(false);
    }
  }

  /** The file input's change. The same input is emptied after each upload, so the same file can be picked twice. */
  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) void upload(f);
  };
  /** The picture could not be drawn: show the empty place, not a broken frame. */
  const imageFailed = () => setFailed(true);

  return { phase: slug ? "ready" as const : "no-agent" as const, input, busy, error, preview, failed, base, shown, upload, remove, pick, imageFailed };
}
