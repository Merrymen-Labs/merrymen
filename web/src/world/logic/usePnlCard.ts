"use client";

/**
 * THE PICTURE OF ONE SALE'S RESULT, WITHOUT ITS DRAWING.
 *
 * Moved word for word out of the old image window: asking for the picture,
 * trying again, and handing it to the share sheet or the clipboard when the
 * owner presses. The server draws the picture and refuses one it cannot verify.
 */
import { useEffect, useId, useMemo, useRef, useState, type SyntheticEvent } from "react";

/** The same reason in one word, for whoever says it in words of their own. */
export type CardWhy = "gone" | "unproven" | "failed" | "slow" | "unread" | "offline" | "unshown";
export type CardDone = "" | "notShared" | "notCopied" | "copied";
const WHY = new Map<string, CardWhy>([
  ["This trade is no longer available in this account. Close this window and refresh your trades.", "gone"], ["A verified P&L image is not available for this trade.", "unproven"],
  ["The image could not be generated. Please try again.", "failed"], ["The image took too long to load. Please try again.", "slow"], ["The image could not be loaded. Please try again.", "unread"],
  ["The image could not be loaded. Check your connection and try again.", "offline"], ["The image could not be displayed. Please try again.", "unshown"],
]);
const DONE = new Map<string, CardDone>([["Could not share this image. Use Download PNG instead.", "notShared"], ["Could not copy this image. Use Download PNG instead.", "notCopied"], ["Image copied.", "copied"]]);

type CardState = { kind: "loading" } | { kind: "error"; message: string } | { kind: "image"; url: string; blob: Blob };

/** Feature-detect the system share sheet for this exact PNG: desktop browsers
 *  that share links but not files (or no share sheet at all) get no button. */
function canShareFile(file: File | null): file is File {
  if (!file || typeof navigator.share !== "function" || typeof navigator.canShare !== "function") return false;
  try { return navigator.canShare({ files: [file] }); } catch { return false; }
}

/** The owner closing the share sheet is a choice, not a failure to report.
 *  Compared by name so a rejection from another realm still matches. */
const dismissed = (error: unknown) => (error as { name?: unknown } | null)?.name === "AbortError";
/** A second Share press while the first sheet is still open (desktop pickers
 *  are not always modal) is refused with InvalidStateError, because a page may
 *  have only one share pending. That sheet is still open and working, so the
 *  refusal is not a failure to report either. */
const shareDismissed = (error: unknown) =>
  dismissed(error) || (error as { name?: unknown } | null)?.name === "InvalidStateError";

export type PnlCard = ReturnType<typeof usePnlCard>;

/** Kept in memory, never cached or stored alongside the wallet. */
export function usePnlCard({ tradeId, symbol, onClose }: {
  tradeId: number;
  symbol: string;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const noteId = useId();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<CardState>({ kind: "loading" });
  const [loaded, setLoaded] = useState(false);
  const [notice, setNotice] = useState<{ url: string; text: string }>();
  const presses = useRef(0);
  const reported = useRef(0);

  useEffect(() => {
    const node = dialog.current!;
    const previous = document.activeElement;
    node.showModal();
    return () => {
      node.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let disposed = false;
    let timedOut = false;
    let objectUrl: string | undefined;
    const timeout = setTimeout(() => { timedOut = true; controller.abort(); }, 20_000);
    setState({ kind: "loading" });
    setLoaded(false);
    void (async () => {
      try {
        const response = await fetch(`/api/pnl?trade=${tradeId}`, {
          credentials: "same-origin", cache: "no-store", signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error(response.status === 401 || response.status === 403 || response.status === 404
            ? "This trade is no longer available in this account. Close this window and refresh your trades."
            : response.status === 409
              ? "A verified P&L image is not available for this trade."
              : "The image could not be generated. Please try again.");
        }
        if (response.headers.get("content-type")?.split(";")[0]?.trim() !== "image/png") {
          throw new Error("The image could not be loaded. Please try again.");
        }
        const blob = await response.blob();
        if (disposed) return;
        objectUrl = URL.createObjectURL(blob);
        setState({ kind: "image", url: objectUrl, blob });
      } catch (error) {
        if (disposed) return;
        setState({ kind: "error", message: timedOut
          ? "The image took too long to load. Please try again."
          : error instanceof Error && error.name !== "TypeError" ? error.message : "The image could not be loaded. Check your connection and try again." });
      } finally {
        clearTimeout(timeout);
      }
    })();
    return () => {
      disposed = true;
      clearTimeout(timeout);
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [tradeId, attempt]);

  const filename = `${symbol.replace(/[^a-z0-9_-]/gi, "").slice(0, 40) || "trade"}-${tradeId}-pnl.png`;
  // Share and Copy hand the same in-memory PNG to the browser, and only when
  // the owner presses them. Each is offered only where the browser can take a
  // file; Download stays the fallback that works everywhere.
  const file = useMemo(() => state.kind === "image" ? new File([state.blob], filename, { type: "image/png" }) : null, [state, filename]);
  const shareable = useMemo(() => canShareFile(file), [file]);
  const copyable = typeof ClipboardItem === "function" && typeof navigator.clipboard?.write === "function";
  const offer = (run: () => Promise<void>, failure: string, success = "", quiet = dismissed) => {
    if (state.kind !== "image") return;
    // The outcome names the preview it was about, so a press that settles
    // after a retry or a changed trade never reports on the newer image.
    const { url } = state;
    // Presses are numbered, and an older press that settles after a newer one
    // has already reported is dropped: two quick Copy presses whose first
    // write fails last still end on "Image copied." A press that reports
    // nothing (a dismissed sheet) does not hide the outcome of the one before.
    const press = ++presses.current;
    const report = (text: string) => {
      if (press < reported.current) return;
      reported.current = press;
      setNotice({ url, text });
    };
    setNotice(undefined);
    // An async body runs synchronously up to its first await, so the share or
    // clipboard call still happens inside the press, as browsers require.
    void run().then(() => report(success),
      (error: unknown) => { if (!quiet(error)) report(failure); });
  };
  const share = () => {
    if (file) offer(async () => navigator.share({ files: [file], title: `${symbol} P&L` }),
      "Could not share this image. Use Download PNG instead.", "", shareDismissed);
  };
  const copy = () => {
    if (state.kind === "image") offer(async () => navigator.clipboard.write([new ClipboardItem({ "image/png": state.blob })]),
      "Could not copy this image. Use Download PNG instead.", "Image copied.");
  };

  const onCancel = (event: SyntheticEvent) => { event.preventDefault(); onClose(); };
  const tryAgain = () => setAttempt((value) => value + 1);
  /** The picture's own load and error. Nothing may be shared, copied or printed before `loaded`. */
  const onImageLoad = () => setLoaded(true);
  const onImageError = () => setState({ kind: "error", message: "The image could not be displayed. Please try again." });
  const print = () => window.print();
  /** What the last press came to, and only while the picture it was about is still the one shown. */
  const outcome = state.kind === "image" && notice?.url === state.url ? notice.text : "", done: CardDone = DONE.get(outcome) ?? "", why: CardWhy | null = state.kind === "error" ? WHY.get(state.message) ?? "failed" : null;

  return {
    dialog, titleId, noteId, state, loaded, filename, shareable, copyable, share, copy, onCancel, tryAgain, onImageLoad, onImageError, print, outcome, done, why,
  };
}
