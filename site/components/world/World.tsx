"use client";
/**
 * WHAT THE STYLESHEET CANNOT KNOW. Which part of the country is far away, so that nothing moves there; whether the
 * reader goes down or comes back up, so that the head of the page can step aside; where the mouse is, so that the
 * evening has some depth. Every page is whole without any of it.
 */
import { usePathname } from "next/navigation";
import { useEffect } from "react";

export function World() {
  const path = usePathname();
  useEffect(() => {
    const root = document.documentElement, far = new IntersectionObserver((all) => { for (const e of all) e.target.toggleAttribute("data-far", !e.isIntersecting); }, { rootMargin: "25% 0px" });
    document.querySelectorAll("[data-alive]").forEach((el) => far.observe(el));
    let was = window.scrollY, raf = 0;
    const settle = () => { raf = 0; const y = window.scrollY, d = y - was; if (Math.abs(d) < 6 && y > 80) return; root.toggleAttribute("data-down", d > 0 && y > 160); root.toggleAttribute("data-off", y > 60); was = y; }, scrolled = () => { if (!raf) raf = requestAnimationFrame(settle); };
    root.setAttribute("data-script", ""); root.removeAttribute("data-down"); root.toggleAttribute("data-off", window.scrollY > 60); window.addEventListener("scroll", scrolled, { passive: true });
    const hero = document.querySelector<HTMLElement>("[data-depth]"), may = window.matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches; let mx = 0, my = 0, frame = 0;
    const lay = () => { frame = 0; hero!.style.setProperty("--mx", mx.toFixed(3)); hero!.style.setProperty("--my", my.toFixed(3)); }, moved = (e: PointerEvent) => { mx = e.clientX / window.innerWidth - 0.5; my = e.clientY / window.innerHeight - 0.5; if (!frame) frame = requestAnimationFrame(lay); };
    if (hero && may) hero.addEventListener("pointermove", moved, { passive: true });
    return () => { far.disconnect(); window.removeEventListener("scroll", scrolled); cancelAnimationFrame(raf); cancelAnimationFrame(frame); hero?.removeEventListener("pointermove", moved); };
  }, [path]);
  return null;
}
