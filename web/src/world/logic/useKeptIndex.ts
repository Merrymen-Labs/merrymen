"use client";
/**
 * THE LAST LIST OF COINS THE INDEX GAVE, for as long as this tab is open.
 *
 * When the index refuses, the server answers with no rows at all, and that
 * answer takes the place of the good one. This keeps the good one, so the
 * Market can still show it with its time. It is kept outside the page, because
 * the reader may be somewhere else when the index stops: call it once in a
 * place that is always there, and wherever the list is drawn.
 */
import { useEffect, useState } from "react";
import { keepIndex, type KeptIndex } from "./market-rows";

/** Public prices, the same for everybody: nothing here belongs to an owner. */
let last: KeptIndex | null = null;

export function useKeptIndex(body: unknown): KeptIndex | null {
  const [kept, setKept] = useState(last);
  const next = keepIndex(kept, body);
  if (next !== kept) setKept(next);
  useEffect(() => { last = next; }, [next]);
  return next;
}
