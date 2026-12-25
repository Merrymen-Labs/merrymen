import { createPortal } from "react-dom";
import { usePnlCard } from "@/world/logic/usePnlCard";

/** Kept in memory, never cached or stored alongside the wallet. */
export function PnlCardDialog({ tradeId, symbol, onClose }: {
  tradeId: number;
  symbol: string;
  onClose: () => void;
}) {
  const {
    dialog, titleId, noteId, state, loaded, filename, shareable, copyable, share, copy, onCancel, tryAgain, onImageLoad, onImageError, print, outcome,
  } = usePnlCard({ tradeId, symbol, onClose });
  return createPortal(
    <div className="terminal-host pnl-card-layer">
      <dialog ref={dialog} className="pnl-card-dialog" aria-labelledby={titleId} aria-describedby={noteId}
        onCancel={onCancel}>
        <header className="pnl-card-toolbar">
          <h2 id={titleId}>{symbol} P&amp;L image</h2>
          <button type="button" onClick={onClose}>Close</button>
        </header>
        <p id={noteId} className="pnl-card-note">Realized P&amp;L for this sell, in USDG. A partial sell shows only the portion sold.</p>
        {state.kind === "loading" && <p className="pnl-card-status" role="status">Creating your image…</p>}
        {state.kind === "error" && <div className="pnl-card-status" role="alert">
          <p>{state.message}</p>
          <button type="button" onClick={tryAgain}>Try again</button>
        </div>}
        {state.kind === "image" && <>
          {/* The renderer returns authenticated PNG bytes, not a public image URL. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="pnl-card-image" src={state.url} width={1280} height={853}
            alt={`${symbol} realized profit and loss card, with invested amount, sale proceeds and P&L in USDG`}
            onLoad={onImageLoad}
            onError={onImageError} />
          <div className="pnl-card-actions">
            {loaded ? <a href={state.url} download={filename}>Download PNG</a> : <span role="status">Loading preview…</span>}
            {shareable && <button type="button" disabled={!loaded} onClick={share}>Share</button>}
            {copyable && <button type="button" disabled={!loaded} onClick={copy}>Copy image</button>}
            <button type="button" disabled={!loaded} onClick={print}>Print</button>
          </div>
          {/* One live region for the preview whose text alone changes: screen
              readers often skip a region inserted together with its text. */}
          <p className="pnl-card-note" role="status">{outcome}</p>
        </>}
      </dialog>
    </div>, document.body,
  );
}
