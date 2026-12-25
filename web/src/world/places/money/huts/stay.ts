"use client";
/** While something signed is held by a page, the page stays: nothing in the app closes it, the window asks before it goes, and the phone's own Back comes back here. */
import { useEffect } from "react";
import { useFrame } from "../../../frame/frame";

export function useStay(on: boolean, why: string) {
  const { lock, tell } = useFrame();
  useEffect(() => {
    if (!on) return; const at = window.location.href, free = lock(why), ask = (e: BeforeUnloadEvent) => e.preventDefault(), back = () => { window.history.pushState(null, "", at); tell(why); };
    window.addEventListener("beforeunload", ask); window.addEventListener("popstate", back); return () => { free(); window.removeEventListener("beforeunload", ask); window.removeEventListener("popstate", back); };
  }, [on, why, lock, tell]);
}
