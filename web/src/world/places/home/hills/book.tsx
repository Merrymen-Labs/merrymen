"use client";
/** WHO ASKS, and are the books open? One answer for all four hills, and what stands there when they are not. */
import { useEffect } from "react";
import { useFrame, useOwner } from "../../../frame/frame";
import { OnHill } from "../../../frame/hill";
import { Mist, Plate, Say, Why } from "../../../kit";
import { useWords } from "../../../words";
import { HOME } from "../words";
import { unreachedKey } from "../worth";
import { HILLS } from "./words";

/** Whoever could only not be read is never sent away as a newcomer. */
export type Book = "open" | "reading" | "unreached" | "visitor" | "none" | "unread";
export function useBook(): Book {
  const o = useOwner(), a = o.account; if (!a) return o.accountFailed ? "unreached" : "reading"; if (o.owner.kind === "checking") return "reading";
  if (a.session.hosted && !a.session.address) return "visitor"; if (o.owner.kind === "none" || o.owner.kind === "perps-only") return "none";
  const { source } = (o.sources.feed.body ?? {}) as { source?: unknown }; if (o.ownerFeedReady && source !== undefined && source !== "none") return "open";
  return o.portfolioRead === "unread" ? "reading" : "unread";
}

/** A phone on its side has room for the words or for the picture, and the words come first. */
export function useTop(): "half" | "full" { const { wide, h } = useFrame(); return !wide && h < 520 ? "full" : "half"; }

/** Everywhere but where he walks along his worth he stands at Home. */
export function useAtHome(on = true) { const { world } = useFrame(); useEffect(() => { if (on) world.go("home", ""); }, [world, on]); }

export function Shut({ book, label }: { book: Exclude<Book, "open">; label: string }) {
  const say = useWords("hills", HILLS), home = useWords("home", HOME), o = useOwner(), top = useTop(); useAtHome();
  return <OnHill label={label} top={top} className="hl hl-shut">
    {book === "reading" ? <Mist>{home("reading")}</Mist>
      : book === "visitor" ? <><Say>{say("closedVisitor")}</Say><div className="hl-do"><Plate href="/create">{say("signIn")}</Plate></div></>
      : book === "none" ? <><Say>{say("closedNone")}</Say><div className="hl-do"><Plate href="/create">{say("make")}</Plate></div></>
      : <><Say>{home(book === "unread" ? book : unreachedKey(o.banner))}</Say><Why>{home(book === "unread" ? "unreadWhy" : "unreachedWhy")}</Why><div className="hl-do"><Plate busy={o.accountBusy} onPress={book === "unread" ? o.refreshAccount : o.clockShell.retryFailing}>{home("retry")}</Plate></div></>}
  </OnHill>;
}
