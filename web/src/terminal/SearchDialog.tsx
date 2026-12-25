"use client";
import type { LiveAgent, LiveToken } from "./live";
import { Search } from "./screens/Search";
import { useSearchDialog } from "@/world/logic/useSearchDialog";

/**
 * SEARCH AS A POP-UP, OVER WHATEVER IS ON SCREEN.
 *
 * The search screen is unchanged (screens/Search.tsx) and /search still
 * renders it full-page; this wraps the same component in a dialog so the
 * header's search, the "/" key and the phone's search icon open it in place,
 * with the page the reader was on still under it. Picking a result closes it
 * and enters that screen (App.tsx), so Back returns to where they were.
 *
 * Keys: Escape closes; Up and Down move between results; Enter opens the
 * focused one, which is the button's own behaviour. Tab stays inside the
 * dialog. A click that starts and finishes on the backdrop closes it too.
 */
export function SearchDialog({
  tokens,
  agents,
  onClose,
  onToken,
  onProfile,
}: {
  tokens: LiveToken[];
  agents: LiveAgent[];
  onClose: () => void;
  onToken: (id: string) => void;
  onProfile: (slug: string) => void;
}) {
  const { dialog, onKeyDown, onCancel, onPointerDown, onPointerUp, onPointerCancel, onClick } = useSearchDialog({ onClose });
  return (
    <dialog ref={dialog} className="search-dialog-backdrop" aria-label="Search tokens or agents" onKeyDown={onKeyDown}
      onCancel={onCancel}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onClick={onClick}>
      <div className="search-dialog">
        <button type="button" className="search-dialog-close" onClick={onClose}>Close search</button>
        <Search tokens={tokens} agents={agents} onBack={onClose} onToken={onToken} onProfile={onProfile} />
        <p className="search-dialog-keys" aria-hidden="true">
          <kbd>↑↓</kbd> move <kbd>↵</kbd> open <kbd>esc</kbd> close
        </p>
      </div>
    </dialog>
  );
}
