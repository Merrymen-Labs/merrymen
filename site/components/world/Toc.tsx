"use client";
/**
 * WHAT IS ON THIS PAGE. On a wide window it stands beside the words and marks the part that is being read. On a phone it
 * is one board in the corner that opens a sheet of paper upwards. A page can give the list; if it does not, it is made
 * of the page's own headings.
 */
import { useEffect, useRef, useState } from "react";

export type TocGroup = readonly [title: string, links: readonly (readonly [id: string, name: string])[]];
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

export function Toc({ groups }: { groups?: readonly TocGroup[] }) {
  const [made, setMade] = useState<readonly TocGroup[]>(groups ?? []), [here, setHere] = useState(""), box = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const heads = [...document.querySelectorAll<HTMLElement>(".read h2")];
    for (const h of heads) if (!h.id) h.id = slug(h.textContent ?? "");
    if (!groups) setMade([["", heads.map((h) => [h.id, h.textContent ?? ""] as const)]]);
    // Whoever came with a # that had no heading yet is taken there now.
    if (!groups && window.location.hash.length > 1) document.getElementById(decodeURIComponent(window.location.hash.slice(1)))?.scrollIntoView();
    const look = () => { const now = heads.filter((h) => h.getBoundingClientRect().top < window.innerHeight * 0.34).at(-1); setHere(now?.id ?? ""); };
    const eye = new IntersectionObserver(look, { rootMargin: "0px 0px -66% 0px" }); heads.forEach((h) => eye.observe(h));
    const shut = (back: boolean) => { const b = box.current; if (!b?.open) return; b.open = false; if (back) b.querySelector("summary")?.focus(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") shut(true); }, press = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) shut(false); };
    document.addEventListener("keydown", key); document.addEventListener("pointerdown", press);
    return () => { eye.disconnect(); document.removeEventListener("keydown", key); document.removeEventListener("pointerdown", press); };
  }, [groups]);
  if (!made.some(([, links]) => links.length > 3)) return null;
  const list = made.map(([title, links]) => <div key={title}>{title ? <h2>{title}</h2> : null}<ul>{links.map(([id, name]) => <li key={id}><a href={`#${id}`} aria-current={here === id ? "true" : undefined}>{name}</a></li>)}</ul></div>);
  return <>
    <nav className="toc-side" aria-label="On this page">{list}</nav>
    <details className="toc" ref={box}><summary className="board board-s">Contents</summary>
      <nav className="toc-in" aria-label="On this page" onClick={(e) => { if ((e.target as HTMLElement).closest("a") && box.current) box.current.open = false; }}>{list}</nav></details>
  </>;
}
