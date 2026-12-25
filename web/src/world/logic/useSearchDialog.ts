"use client";
/**
 * A POP-UP THAT GIVES THE KEYBOARD BACK, WITHOUT THE POP-UP.
 *
 * The old search dialog's behaviour, moved word for word: a real modal over the
 * page, focus back on the button that opened it, Tab kept inside, arrows between
 * results, and a click that must start and finish on the backdrop to close.
 *
 * It finds its controls by the names they have always had, so whatever draws it
 * keeps them: `search-dialog-close` on the close button, `search` on the input,
 * `tok` on each result.
 */
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type SyntheticEvent } from "react";

export function useSearchDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const backdropPress = useRef<"none" | "pressed" | "released">("none");
  // Capture before Search's autofocus runs during the commit. Capturing in
  // the effect can mistake the search input for the button that opened it.
  const [opener] = useState(() => typeof document === "undefined" ? null : document.activeElement);
  useEffect(() => {
    const node = dialog.current!;
    const was = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // A real modal makes the rest of the document inert, including controls
    // in the portfolio and wallet beneath this overlay.
    node.showModal();
    node.querySelector<HTMLInputElement>("input.search")?.focus({ preventScroll: true });
    return () => {
      node.close();
      document.body.style.overflow = was;
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, [opener]);
  const onKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onClose();
      return;
    }
    const root = dialog.current;
    if (!root) return;
    if (event.key === "Tab") {
      // Search's full-page Back button is hidden in this presentation. The
      // visible close control remains reachable even when there are no hits.
      const controls = [...root.querySelectorAll<HTMLElement>(".search-dialog-close, input.search, button.tok")];
      const at = controls.indexOf(document.activeElement as HTMLElement);
      const next = at < 0 ? (event.shiftKey ? controls.length - 1 : 0)
        : (at + (event.shiftKey ? -1 : 1) + controls.length) % controls.length;
      controls[next]?.focus();
      event.preventDefault();
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const items = [...root.querySelectorAll<HTMLElement>(".tok, input.search")];
    const at = items.indexOf(document.activeElement as HTMLElement);
    if (at < 0) return;
    const next = event.key === "ArrowDown" ? Math.min(items.length - 1, at + 1) : Math.max(0, at - 1);
    items[next]?.focus();
    event.preventDefault();
  };

  // From inside the drawing, with the same bodies.
  const onCancel = (event: SyntheticEvent<HTMLDialogElement>) => { event.preventDefault(); onClose(); };
  const onPointerDown = (event: PointerEvent<HTMLDialogElement>) => { backdropPress.current = event.target === event.currentTarget ? "pressed" : "none"; };
  const onPointerUp = (event: PointerEvent<HTMLDialogElement>) => {
        backdropPress.current = backdropPress.current === "pressed" && event.target === event.currentTarget ? "released" : "none";
  };
  const onPointerCancel = () => { backdropPress.current = "none"; };
  const onClick = (event: MouseEvent<HTMLDialogElement>) => {
        const dismiss = backdropPress.current === "released" && event.target === event.currentTarget;
        backdropPress.current = "none";
        if (dismiss) onClose();
  };

  return { dialog, backdropPress, opener, onKeyDown, onCancel, onPointerDown, onPointerUp, onPointerCancel, onClick };
}
