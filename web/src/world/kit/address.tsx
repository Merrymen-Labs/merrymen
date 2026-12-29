"use client";
/** AN ADDRESS, whole and in fours, so it can be compared letter by letter. What is copied is always all of it. */
import { useEffect, useState } from "react";
import { useSaid } from "./said";
import { Touch } from "./touch";

export function inFours(value: string): string[] { const head = /^0x/i.test(value) ? value.slice(0, 2) : ""; return [...(head ? [head] : []), ...(value.slice(head.length).match(/.{1,4}/gu) ?? [])]; }

export function Address({ value, label, copy = true }: { value: string; label: string; copy?: boolean }) {
  const said = useSaid(), [state, setState] = useState<"" | "copied" | "failed">("");
  useEffect(() => { setState(""); }, [value]); useEffect(() => { if (!state) return; const t = setTimeout(() => setState(""), 2400); return () => clearTimeout(t); }, [state]);
  // It never says that it copied what it did not: an old address in a deposit is money sent to the wrong place.
  const take = async () => { try { if (!navigator.clipboard?.writeText) throw new Error("no clipboard here"); await navigator.clipboard.writeText(value); setState("copied"); } catch { setState("failed"); } };
  return <div className="mw-address"><span className="mw-address-l">{label}</span>
    <code className="mw-address-v" translate="no">{inFours(value).map((f, i) => <span key={i} className={f === "0x" && i === 0 ? "mw-four mw-four-0" : "mw-four"}>{f}</span>)}</code>
    {copy && <span className="mw-address-c"><Touch onPress={() => void take()} sound="stamp" label={`${said("copy")}: ${label}`} className="mw-gold mw-gold-s"><span className="mw-dots">{said("copy")}</span></Touch><span aria-live="polite" className="mw-stamped">{state === "copied" ? <span className="mw-stamp">{said("copied")}</span> : state === "failed" ? <span className="mw-address-no">{said("notCopied")}</span> : null}</span></span>}
  </div>;
}
