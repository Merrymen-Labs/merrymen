"use client";
/**
 * WAITS UNTIL SOMEBODY ASKS TO BE SHOWN AROUND. Mounted once for the whole app: it hears `merrymen:tour` on any page,
 * brings them Home, where the eight things are, and fetches the tour then and not before. It never opens it by itself;
 * only whoever chose another language in the middle of it is shown on, because choosing one loads the page again.
 */
import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { useFrame, useOwner } from "../../frame/frame";

/** Asks for the tour, from anywhere. */
export const showMeAround = () => { window.dispatchEvent(new Event("merrymen:tour")); };
const GO_ON = "merrymen.tour.go-on";
export const goOnAfterReload = () => { try { sessionStorage.setItem(GO_ON, "1"); } catch { /* then they ask again */ } };
const goesOn = () => { try { const yes = sessionStorage.getItem(GO_ON) === "1"; sessionStorage.removeItem(GO_ON); return yes; } catch { return false; } };

function Lost({ onEnd }: { onEnd: () => void }): null { useEffect(onEnd, [onEnd]); return null; }
const Tour = lazy(() => import("./tour").catch(() => ({ default: Lost })));

export default function TourCall(): ReactNode {
  const { here, go } = useFrame(), { account } = useOwner(), [asked, setAsked] = useState(false), home = here.place === "home" && here.page === "", [there, setThere] = useState(false);
  useEffect(() => { if (goesOn()) setAsked(true); const on = () => setAsked(true); window.addEventListener("merrymen:tour", on); return () => window.removeEventListener("merrymen:tour", on); }, []);
  // The tour is about Home. Whoever leaves it on the way has seen enough.
  useEffect(() => { if (!asked) { setThere(false); return; } if (home) setThere(true); else if (there) setAsked(false); else go("/home"); }, [asked, home, there, go]);
  return asked && home && there ? <Suspense fallback={null}><Tour key={account?.session.address ?? ""} onEnd={() => setAsked(false)} /></Suspense> : null;
}
