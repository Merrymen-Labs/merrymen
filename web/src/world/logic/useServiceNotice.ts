"use client";
/**
 * WHAT MERRYMEN SAYS TO EVERYBODY while something is wrong: "Trading paused", say. Asked every five minutes and kept
 * when an answer fails. It is put away one revision at a time, under the key the old banner used, so nobody who has read
 * it is told twice.
 */
import { useCallback, useEffect, useState } from "react";
import { noticeRevision, serviceNoticeFromWire, type ServiceNotice } from "@/lib/service-notice";

const AWAY = "merrymen:service-notice:dismissed", EVERY = 5 * 60_000;
export function useServiceNotice(): { notice: { it: ServiceNotice; revision: string } | null; putAway: () => void } {
  const [it, setIt] = useState<ServiceNotice | null>(null), [away, setAway] = useState<string | null>(null);
  useEffect(() => {
    let off = false; try { setAway(localStorage.getItem(AWAY)); } catch { /* put away for this page, then */ }
    const read = async () => { try { const r = await fetch("/api/service-notice"); if (!r.ok) return; const n = serviceNoticeFromWire(((await r.json()) as { notice?: unknown }).notice); if (!off) setIt(n); } catch { /* the last answer stays */ } };
    void read(); const id = setInterval(() => void read(), EVERY); return () => { off = true; clearInterval(id); };
  }, []);
  const revision = it ? noticeRevision(it) : null, putAway = useCallback(() => { if (!revision) return; try { localStorage.setItem(AWAY, revision); } catch { /* as above */ } setAway(revision); }, [revision]);
  return { notice: it && revision && revision !== away ? { it, revision } : null, putAway };
}
