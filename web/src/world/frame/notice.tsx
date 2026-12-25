"use client";
/**
 * WHAT MERRYMEN SAYS TO EVERYBODY while something is wrong. It is read once for the whole app and stands at the head of
 * whatever page is open, before a visitor and before an owner who is about to pay in, until it is put away. The words are
 * a person's and stay words: nothing in them is read as markup, and a link leads only to one of our own pages.
 */
import { createContext, useContext, type ReactNode } from "react";
import { Gold, Note, Tag, Why } from "../kit";
import { when } from "../logic/at";
import { useServiceNotice } from "../logic/useServiceNotice";
import { useWords } from "../words";
import { WORLD } from "../words-world";

const Ctx = createContext<ReturnType<typeof useServiceNotice>>({ notice: null, putAway() {} });
export function NoticeIs({ children }: { children: ReactNode }) { return <Ctx.Provider value={useServiceNotice()}>{children}</Ctx.Provider>; }
export const useNotice = () => useContext(Ctx);

/** One of our own pages: opened in this tab, and without loading the app anew where it is the app that is linked to. */
function Way({ href, children }: { href: string; children: string }) {
  const u = new URL(href); if (u.origin === window.location.origin) return <Gold small href={`${u.pathname}${u.search}${u.hash}`}>{children}</Gold>;
  return <a className="mw-touch mw-gold mw-gold-s" href={href} rel="noopener noreferrer"><span className="mw-dots">{children}</span></a>;
}
export function Posted({ more }: { /** What stands behind it, in the same line. */ more?: ReactNode }) {
  const { notice, putAway } = useNotice(), say = useWords("world", WORLD); if (!notice) return null; const { title, body, updatedAt, links, tradingPaused } = notice.it;
  return <Note onAway={putAway} awayLabel={say("noticeAway")}>
    {tradingPaused ? <Tag tone="warn">{say("paused")}</Tag> : null}
    <p><b>{say("notice", { title })}</b></p>
    <Why lines={4}><span className="fposted-t">{body}</span></Why>
    <p className="fposted-w">{links.map((l) => <Way key={l.href + l.label} href={l.href}>{l.label}</Way>)}<time dateTime={updatedAt}>{say("noticeAt", { time: when(Date.parse(updatedAt), Date.now()) })}</time>{more}</p>
  </Note>;
}
