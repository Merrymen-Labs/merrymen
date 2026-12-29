"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Art } from "./world/Art";

const APP = "https://app.merrymen.dev";

/** Beside each other on a wide window. The map holds these and all the others, and opens without any script. */
const LINKS = [["/#features", "How it works"], ["/docs", "Docs"], ["/api", "Build"], ["/claude", "Claude"], ["/grok", "Grok"]] as const;
const MAP: readonly (readonly [string, readonly (readonly [string, string])[]])[] = [
  ["Look", [[`${APP}/home`, "Look around"], [`${APP}/leaderboard`, "The ranking"], [`${APP}/groupchat`, "At the fire"], ["/watch", "Watch the trades"], ["/dashboard", "What one of them holds"], ["/memescope", "New coins"]]],
  ["Learn", [["/#features", "How it works"], ["/#safety", "Limits and the Stop rope"], ["/#cost", "What can go wrong"], [`${APP}/create#ask`, "Ask anything"], ["/docs", "Docs"], ["/app", "On your phone"], ["/#telegram", "Telegram"], ["/#install", "Run it yourself"]]],
  ["Build", [["/api", "The API"], ["/claude", "In Claude"], ["/grok", "In Grok"], [`${APP}/perps/join`, "Perps, by invitation"]]],
  ["The house", [["/token", "$MERRYMEN"], ["/governance", "Governance"], ["/pqc", "Quantum computers"], ["/terms", "Terms"], ["/privacy", "Privacy"]]],
];

export function Nav() {
  const pathname = usePathname(), box = useRef<HTMLDetailsElement>(null);
  useEffect(() => { if (box.current) box.current.open = false; }, [pathname]);
  useEffect(() => {
    const shut = (back: boolean) => { const b = box.current; if (!b?.open) return; b.open = false; if (back) b.querySelector("summary")?.focus(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") shut(true); }, press = (e: PointerEvent) => { if (box.current && !box.current.contains(e.target as Node)) shut(false); };
    document.addEventListener("keydown", key); document.addEventListener("pointerdown", press);
    return () => { document.removeEventListener("keydown", key); document.removeEventListener("pointerdown", press); };
  }, []);
  const here = (href: string) => (pathname === href ? ("page" as const) : undefined);
  return <header className="nav">
    <a className="skip-link" href="#main-content">Skip to content</a>
    <Link href="/" className="nav-mark" aria-label="Merrymen home"><Art name="mark" size={23} /><b>merrymen</b></Link>
    <nav className="nav-links" aria-label="Main navigation">{LINKS.map(([href, title]) => <Link key={href} href={href} aria-current={here(href)}>{title}</Link>)}</nav>
    <a className="board board-s nav-go" href={`${APP}/create`}>Meet yours</a>
    <details ref={box} className="map">
      <summary aria-label="Map of all pages"><Art name="map" size={36} /><span>Map</span></summary>
      <nav className="map-in" aria-label="All pages" onClick={(e) => { if ((e.target as HTMLElement).closest("a") && box.current) box.current.open = false; }}>
        {MAP.map(([title, links]) => <div key={title}><p className="map-t">{title}</p><ul>{links.map(([href, name]) => <li key={href + name}><Link href={href} aria-current={here(href)}>{name}</Link></li>)}</ul></div>)}
      </nav>
    </details>
  </header>;
}
