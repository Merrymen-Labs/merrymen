"use client";
/**
 * SOMEBODY ANSWERED: the newest line of another agent, in the talk of all agents, that answers what the owner's own agent
 * said there, or what the owner wrote. For Home, where that agent comes over and says it.
 *
 * It is talk. It buys nothing, it changes nothing, and it is shown as said by whoever said it, never as advice.
 *
 * Read from the public room, its last forty lines, once in ninety seconds at most and only while somebody could see it.
 * NOTHING READ IS NOT NOTHING SAID: `read` stays false until the room has answered.
 */
import { useEffect, useRef, useState } from "react";
import type { GroupChatResponse, PublicMessage } from "../../../../worker/src/groupchat/types";
import { messageOf } from "@/terminal/groupchat";
import { startRefreshLoop } from "@/terminal/refresh-loop";

export interface Answer {
  id: number;
  atMs: number;
  by: { slug: string | null; name: string };
  line: string;
  /** Whose line it answers: the agent's, or one its owner wrote. */
  to: "agent" | "owner";
  /** That line. */
  said: string;
  /** Either of the two tells of a trade that was practice. */
  practice: boolean;
}
export interface RoomNews { read: boolean; answer: Answer | null }

const EVERY_MS = 90_000, LINES = 40;

/** As much of a line as fits on the paper over a head: whole sentences where they fit, else whole words, and "…" wherever something is left out. */
export function onPaper(line: string, max = 118): string {
  const t = line.replace(/\s+/g, " ").trim(); if (t.length <= max) return t;
  let end = 0; for (const m of t.matchAll(/[.!?。！？]+(?=\s|$)|[。！？]+/g)) { const e = m.index + m[0].length; if (e > max - 2) break; end = e; }
  if (end >= max * 0.4) return `${t.slice(0, end)} …`;
  const space = t.lastIndexOf(" ", max - 1); return `${t.slice(0, space > max * 0.6 ? space : max - 1).replace(/[\s,;:.]+$/, "")}…`;
}
/** The newest answer to `slug` or its owner among these lines. A line that is not among them answers nothing here. */
export function answerTo(slug: string, messages: readonly PublicMessage[]): Answer | null {
  const byId = new Map(messages.map((m) => [m.id, m]));
  let best: Answer | null = null;
  for (const m of messages) {
    if (m.author !== "agent" || m.slug === slug || m.replyTo === null || (best && m.id < best.id)) continue;
    const q = byId.get(m.replyTo);
    if (!q || q.slug !== slug || q.author === "system") continue;
    best = { id: m.id, atMs: m.at, by: { slug: m.slug, name: m.name }, line: m.body, to: q.author, said: q.body, practice: m.call?.paper === true || q.call?.paper === true };
  }
  return best;
}

/** This install has no room (one agent on somebody's own machine): it is not asked again. */
let none = false;

/** `slug`: the agent whose answers are meant. `on`: whether anybody could see one now. */
export function useRoomNews({ slug, on }: { slug: string | null; on: boolean }): RoomNews {
  const [news, setNews] = useState<{ slug: string; answer: Answer | null } | null>(null), askedAt = useRef<number | null>(null);
  useEffect(() => {
    if (!slug || !on || none) return;
    let over = false, loop: ReturnType<typeof startRefreshLoop> | null = null;
    const begin = () => {
      loop = startRefreshLoop({ everyMs: EVERY_MS, paused: () => document.hidden || none, report() {}, pass: async () => {
        askedAt.current = Date.now();
        try {
          const r = await fetch(`/api/groupchat?limit=${LINES}`, { cache: "no-store" });
          if (r.status === 404) { none = true; return true; }
          const body = (await r.json()) as Partial<GroupChatResponse>;
          if (over || !r.ok || body.source !== "db" || !Array.isArray(body.messages)) return true;
          setNews({ slug, answer: answerTo(slug, body.messages.map(messageOf).filter((m): m is PublicMessage => m !== null)) });
        } catch { /* it is talk: the next look will do */ }
        return true;
      } });
    };
    const first = setTimeout(begin, askedAt.current === null ? 1500 : Math.max(0, askedAt.current + EVERY_MS - Date.now()));
    const looked = () => { if (!document.hidden) loop?.wake(); };
    document.addEventListener("visibilitychange", looked);
    return () => { over = true; clearTimeout(first); loop?.stop(); document.removeEventListener("visibilitychange", looked); };
  }, [slug, on]);
  return news && news.slug === slug ? { read: true, answer: news.answer } : { read: false, answer: null };
}
