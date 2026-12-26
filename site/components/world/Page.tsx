/**
 * EVERY PAGE BUT THE FIRST: somebody of the camp stands in a lower piece of the same evening and says what this is about,
 * and the hill below is for reading. A page gives its title, who stands there and its words; everything else is here.
 */
import type { ReactNode } from "react";
import "@/app/pages.css";
import { Hill } from "./Hill";
import { Petals, Sky } from "./Sky";
import { Toc, type TocGroup } from "./Toc";

export function Page({ title, who, says, lead, tool, toc = false, plain = false, children }: {
  title: ReactNode;
  /** A figure of public/world, by its file's name. */
  who: string;
  says?: string;
  lead?: ReactNode;
  /** What can be used here. It has the whole width, above the words. */
  tool?: ReactNode;
  /** The list of what is on the page: given, or made of its headings. */
  toc?: boolean | readonly TocGroup[];
  /** Its parts have their own layout: no reading column around them. */
  plain?: boolean;
  children?: ReactNode;
}) {
  return <>
    <header className="eve" data-alive="">
      <div className="eve-air"><Sky />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="eve-who" src={`/world/${who}.webp`} alt="" width={690} height={960} decoding="async" fetchPriority="high" />
        <Petals /></div>
      <div className="eve-in"><h1 className="say">{title}</h1>{says ? <p className="bubble eve-says" aria-hidden="true">{says}</p> : null}</div>
    </header>
    <Hill className="page-hill" foot={false}>
      {lead || tool ? <div className="page-top">{lead ? <p className="lead">{lead}</p> : null}{tool ? <div className="tool">{tool}</div> : null}</div> : null}
      {plain ? children : children ? <div className={toc ? "with-toc" : undefined}><article className="read">{children}</article>{toc ? <Toc groups={toc === true ? undefined : toc} /> : null}</div> : null}
    </Hill>
  </>;
}
