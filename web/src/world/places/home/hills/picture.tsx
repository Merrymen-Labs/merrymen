"use client";
/** A PICTURE OF ONE SALE, a gain and a loss alike. The server draws it and refuses one it cannot prove; it leaves this page only when somebody presses the word for it. */
import { useQuiet } from "../../../frame/show";
import { Gold, Mist, Paper, Plate, Trouble } from "../../../kit";
import { usePnlCard, type CardDone, type CardWhy } from "../../../logic/usePnlCard";
import { useWords } from "../../../words";
import { HILLS } from "./words";

/** Why there is none, and what became of a press, in its own words. */
const NOT: Record<CardWhy, keyof typeof HILLS> = { gone: "noPicGone", unproven: "noPicProof", failed: "noPicMade", slow: "noPicSlow", unread: "noPicMade", offline: "noPicSlow", unshown: "noPicMade" };
const DID: Record<Exclude<CardDone, "">, keyof typeof HILLS> = { notShared: "notShared", notCopied: "notCopied", copied: "copied" };

export function Picture({ tradeId, name, coin, onClose }: { tradeId: number; name: string; coin: string; onClose: () => void }) {
  const say = useWords("hills", HILLS), p = usePnlCard({ tradeId, symbol: name, onClose }), { state } = p; useQuiet(true, "picture");
  const save = () => { if (state.kind !== "image") return; const a = document.createElement("a"); a.href = state.url; a.download = p.filename; document.body.append(a); a.click(); a.remove(); };
  return <dialog ref={p.dialog} className="hl-pic" aria-labelledby={p.titleId} aria-describedby={p.noteId} onCancel={p.onCancel} onKeyDown={(e) => { if (e.key === "Escape") e.stopPropagation(); /* it puts this window away, not the page under it */ }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <Paper seed={11}>
      <h2 id={p.titleId} className="mw-paper-title">{say("pictureOf", { coin })}</h2>
      {state.kind === "loading" ? <Mist>{say("making")}</Mist> : state.kind === "error" ? <Trouble onRetry={p.tryAgain} retry={say("pictureAgain")}>{say(NOT[p.why ?? "failed"])}</Trouble>
        : /* eslint-disable-next-line @next/next/no-img-element -- bytes the server made for this owner alone, not an address anybody can open. */
          <img src={state.url} width={1280} height={853} alt={say("pictureOf", { coin })} data-seen={p.loaded || undefined} onLoad={p.onImageLoad} onError={p.onImageError} />}
      <p id={p.noteId} className="hl-pic-note">{say("pictureNote")}</p>
      <div className="hl-pic-do">
        {state.kind === "image" && p.loaded && <>{p.shareable ? <Plate small onPress={p.share}>{say("share")}</Plate> : <Plate small onPress={save}>{say("save")}</Plate>}
          {p.shareable && <Gold onPress={save}>{say("save")}</Gold>}{p.copyable && <Gold onPress={p.copy}>{say("copyPicture")}</Gold>}{p.print && <Gold onPress={p.print}>{say("print")}</Gold>}</>}
        <Gold onPress={onClose}>{say("shut")}</Gold>
      </div>
      <p className="hl-pic-said" role="status">{p.done && say(DID[p.done])}</p>
    </Paper>
  </dialog>;
}
