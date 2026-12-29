"use client";
/** SEND THIS PAGE: with whatever the device sends things with, or else as a link on the clipboard. */
import { useEffect, useRef, useState } from "react";
import { canShare, shareOut } from "@/lib/shell";

/** "shown": this browser gives neither, so the page shows the link itself. */
export function useSend(path: string, title: string): { state: "ready" | "copied" | "shown"; link: string; send: () => void } {
  const [state, set] = useState<"ready" | "copied" | "shown">("ready"), t = useRef<ReturnType<typeof setTimeout> | undefined>(undefined), link = typeof location === "undefined" ? path : new URL(path, location.origin).href;
  useEffect(() => { set("ready"); return () => clearTimeout(t.current); }, [path]);
  const send = async () => {
    try { if (canShare()) { await shareOut({ title, url: link }); return; } } catch (e) { if ((e as { name?: string } | null)?.name === "AbortError") return; }
    try { await navigator.clipboard.writeText(link); set("copied"); clearTimeout(t.current); t.current = setTimeout(() => set("ready"), 2600); } catch { set("shown"); }
  };
  return { state, link, send: () => void send() };
}
