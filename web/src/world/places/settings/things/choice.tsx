"use client";
/** Small choices among a few words. */
import { useMemo } from "react";
import { Pegs } from "../../../kit";
import { useTent } from "../form";
import { lineOf, type LineId } from "../table";
import type { Word } from "../words";

export function Choice({ id, of }: { id: LineId; of: readonly (readonly [string, Word, Word?])[] }) {
  const { f, put, busy, say } = useTent(), key = lineOf(id).keys[0]!, now = String(f.v[key] ?? of[0]![0]), list = useMemo(() => of.map(([v, label, hint]) => ({ id: v, label: say(label), hint: hint ? say(hint) : undefined })), [of, say]);
  return <Pegs options={list} value={now} label={say(`${id}_n` as Word)} disabled={busy} onPick={(v) => put(key, v)} />;
}
export const ASSETS = [["all", "assets_pall"], ["stocks", "assets_pstocks"], ["crypto", "assets_pcrypto"]] as const, CHATTY = [["quiet", "chatty_pquiet"], ["normal", "chatty_pnormal"], ["chatty", "chatty_pchatty"]] as const, VOICE = [["default", "xvoice_pdefault"], ["dry", "xvoice_pdry"]] as const, FOCUS = [["balanced", "focus_pbalanced"], ["new-projects", "focus_pnew"]] as const;
