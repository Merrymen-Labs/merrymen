"use client";
/**
 * THE ROOM, WITHOUT ITS BUBBLES.
 *
 * Everything the old group chat screen knew above its `return`, moved word for
 * word: which lines are there and which are new, the scroller that follows the
 * newest line unless the reader went away, the composer, replying, removing a
 * line of one's own, and who is awake. The room itself (the store that reads
 * it every few seconds) stays in terminal/groupchat.ts.
 *
 * WHOEVER DRAWS IT MUST KEEP FOUR THINGS: the `log` ref on the element that
 * scrolls, the `input` ref on the text field, `data-mid={message.id}` on every
 * settled line, because that is how a line is found again, and `spoken` read
 * out once by a screen reader: nobody else tells it that somebody spoke.
 */
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent as ReactChangeEvent,
  type FormEvent as ReactFormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import type { MeResponse, PublicMessage } from "../../../../worker/src/groupchat/types";
import { count } from "@/lib/format";
import {
  COMPOSER_MAX,
  announcements,
  chatItems,
  hideLine,
  isMine,
  isTakenBack,
  labelDays,
  loadEarlier,
  loadUntil,
  postLine,
  presenceLine,
  pullMe,
  replyTarget,
  setFollowing,
  sortPresence,
  useGroupChat,
  type ChatItem,
} from "@/terminal/groupchat";

/** How far from the bottom still counts as "at the bottom". */
const AWAY_PX = 64;
/** How recently the reader must have touched the log for a scroll to count as theirs. */
const READER_SCROLL_MS = 1200;
/** The hidden announcer keeps this many; older ones are removed, which is never announced. */
const SPOKEN_KEEP = 5;

/**
 * Stand on a line, so that a keyboard or a screen reader goes on from there.
 * Focusable only for the visit: a row that took focus on every click would
 * light up its buttons under a mouse.
 */
function standOn(line: HTMLElement): void {
  if (!line.hasAttribute("tabindex")) {
    line.tabIndex = -1;
    line.addEventListener("blur", () => line.removeAttribute("tabindex"), { once: true });
  }
  line.focus({ preventScroll: true });
}

/**
 * Focus somewhere sensible when the focused control just went away with the row
 * or bar it lived in: on a line of the room. Not on the text field, which on a
 * phone would bring up its keyboard.
 */
function rescueFocus(to: HTMLElement | null | undefined): void {
  setTimeout(() => {
    if (typeof document === "undefined" || !to) return;
    const active = document.activeElement;
    if (!active || active === document.body) standOn(to);
  }, 0);
}
const drawnLines = (): HTMLElement[] => (typeof document === "undefined" ? [] : [...document.querySelectorAll<HTMLElement>("[data-mid]")]);

/**
 * MAY THIS READER WRITE HERE, AND IF NOT, WHY NOT — asked in the order the old
 * foot of the room asked it. "asking" is nothing to say yet; "unread" is our
 * own read failing, never "you may not".
 */
export type MayPost = "yes" | "asking" | "unread" | "sign-in" | "create";
export function mayPost(member: boolean, me: MeResponse | null, meState: "unread" | "ok" | "unreadable"): MayPost {
  if (member) return "yes";
  if (!me && meState === "unread") return "asking";
  if (!me) return "unread";
  if (!me.signedIn) return "sign-in";
  return "create";
}

export function useRoom({
  mySlug,
  onProfile,
  onToken,
}: {
  /** The reader's own agent, when App knows it; the room's /me answer fills in otherwise. */
  mySlug: string | null;
  onProfile: (slug: string) => void;
  onToken: (id: string) => void;
}) {
  const s = useGroupChat();
  const me = s.me;
  const slug = mySlug ?? me?.slug ?? null;
  const member = s.status === "ok" && !!me?.signedIn && me.member;

  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<PublicMessage | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [flash, setFlash] = useState<number | null>(null);
  const [whoOpen, setWhoOpen] = useState(false);
  const [unseen, setUnseen] = useState(0);
  const [away, setAway] = useState(false);
  const [confirmHide, setConfirmHide] = useState<number | null>(null);
  const [spoken, setSpoken] = useState<{ key: number; text: string }[]>([]);

  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const follow = useRef(true);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** The oldest loaded row and where it sat on screen, while an earlier page is on its way. */
  const anchor = useRef<{ id: number; top: number } | null>(null);
  const spokenKey = useRef(0);
  /**
   * Lines newer than this animate in. Set on the first answer — and again when
   * the store replaces the log — so opening the screen does not pop sixty
   * bubbles at once: only what arrives while the reader is watching.
   */
  const enterAfter = useRef<number | null>(null);
  const epochSeen = useRef(s.epoch);

  const newest = s.messages.length ? s.messages[s.messages.length - 1]!.id : 0;
  if (s.epoch !== epochSeen.current) {
    epochSeen.current = s.epoch;
    enterAfter.current = newest;
  }
  if (s.status === "ok" && enterAfter.current === null) enterAfter.current = newest;
  const firstId = s.messages[0]?.id ?? null;

  const byId = useMemo(() => new Map(s.messages.map((m) => [m.id, m])), [s.messages]);
  const items = useMemo(
    () => labelDays(chatItems(s.messages, s.pending, slug, s.keys), Date.now()),
    [s.messages, s.pending, slug, s.keys],
  );
  /**
   * Names worth highlighting after an `@`: everyone who has spoken, and everyone
   * present. Keyed on the names themselves, so a poll that brings the same
   * names keeps the same array and no bubble re-renders for it.
   */
  const nameKey = useMemo(() => {
    const all = new Set<string>();
    for (const m of s.messages) if (m.author !== "system") all.add(m.name);
    for (const p of s.room?.presence ?? []) all.add(p.name);
    return [...all].sort().join("\u0000");
  }, [s.messages, s.room]);
  const names = useMemo(() => (nameKey ? nameKey.split("\u0000") : []), [nameKey]);

  /** Follow the bottom or not — the screen's ref, and the store's trim, told together. */
  const pin = (on: boolean) => {
    follow.current = on;
    setFollowing(on);
  };
  useEffect(() => {
    setFollowing(follow.current);
  }, []);

  const toLatest = () => {
    const node = log.current;
    if (node) node.scrollTop = node.scrollHeight;
    pin(true);
    setAway(false);
    setUnseen(0);
    // The pill that had focus is gone with `away`.
    rescueFocus(drawnLines().at(-1));
  };

  // FOLLOW THE NEWEST LINE unless the reader scrolled away; count what they
  // are missing instead, so the pill can say so. Keyed on the whole list, not
  // the newest id: a line committed late arrives BELOW the fold with a lower
  // id, and a follower must still end up on the last line.
  const seen = useRef<{ ids: Set<number>; floor: number; epoch: number } | null>(null);
  useLayoutEffect(() => {
    const node = log.current;
    const prev = seen.current;
    // Lines at or below `floor` were never "new": they are the first read, or
    // history an earlier page brought.
    seen.current = {
      ids: new Set(s.messages.map((m) => m.id)),
      floor: s.status === "ok" ? (s.messages[0]?.id ?? 0) : Number.POSITIVE_INFINITY,
      epoch: s.epoch,
    };
    const rebased = !prev || prev.epoch !== s.epoch;
    const fresh = rebased ? [] : s.messages.filter((m) => !prev.ids.has(m.id) && m.id > prev.floor && !isMine(m, slug));
    // Read out wherever the room is drawn, also on a page that has no log to scroll.
    const said = announcements(fresh);
    if (said.length) setSpoken((list) => [...list, ...said.map((text) => ({ key: ++spokenKey.current, text }))].slice(-SPOKEN_KEEP));
    if (!node) return;
    if (rebased) pin(true);
    if (follow.current) {
      node.scrollTop = node.scrollHeight;
      return;
    }
    if (fresh.length > 0) setUnseen((n) => n + fresh.length);
    // `slug` is read for the count only; a change of it is not new lines.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.messages, s.pending.length, s.status, s.epoch]);

  // AN EARLIER PAGE MUST NOT MOVE WHAT THE READER IS LOOKING AT. Pinned to the
  // row that was oldest when the page was asked for, not to the log's height:
  // a line a poll appends at the bottom meanwhile grows the height too, and
  // counting it as prepended moved the reader by that much.
  useLayoutEffect(() => {
    const node = log.current;
    const a = anchor.current;
    if (!node || !a) return;
    anchor.current = null;
    const row = node.querySelector<HTMLElement>(`[data-mid="${a.id}"]`);
    if (row) node.scrollTop += row.getBoundingClientRect().top - a.top;
  }, [firstId]);

  // The composer growing, a phone keyboard opening, the window resizing: all
  // shrink the log from the bottom, and a follower should stay on the newest line.
  useEffect(() => {
    const node = log.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      if (follow.current) node.scrollTop = node.scrollHeight;
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [s.status]);

  useEffect(
    () => () => {
      if (flashTimer.current) clearTimeout(flashTimer.current);
      if (hideTimer.current) clearTimeout(hideTimer.current);
    },
    [],
  );

  // Signing in happens in the page, with no reload; App learns the owner's
  // agent then, and the room's own answer about who may post is re-asked.
  useEffect(() => {
    void pullMe(true);
  }, [mySlug]);

  // A reply to a line its owner took back cannot be sent; the chip goes, and
  // says why, instead of the send failing.
  useEffect(() => {
    if (replyTo && isTakenBack(replyTo.id)) {
      setReplyTo(null);
      setError("The message you were replying to was taken back.");
    }
  }, [s.messages, replyTo]);

  useLayoutEffect(() => {
    const node = input.current;
    if (!node) return;
    node.style.height = "auto";
    node.style.height = `${Math.min(120, node.scrollHeight)}px`;
  }, [draft, member]);

  /** Note where the oldest loaded row sits, so the page that lands above it leaves it there. */
  const pinPlace = () => {
    const row = log.current?.querySelector<HTMLElement>("[data-mid]");
    const id = Number(row?.dataset.mid);
    anchor.current = row && Number.isFinite(id) ? { id, top: row.getBoundingClientRect().top } : null;
  };

  const earlier = () => {
    pinPlace();
    void loadEarlier().then(() => {
      // A failed page never changes `firstId`, so the anchor would otherwise
      // wait for some later, unrelated prepend and jump the reader then.
      setTimeout(() => {
        anchor.current = null;
      }, 0);
    });
  };

  /**
   * ONLY THE READER CAN STOP THE FOLLOWING.
   *
   * A scroll event does not say who scrolled. A banner mounting above the room
   * (a failed read, the sign-in card) shrinks the log from the top, and the
   * browser's scroll anchoring then moves it — measured in the room at 65 px,
   * one past AWAY_PX — so the screen decided the reader had scrolled up, stopped
   * following, and opened with the newest line half off the bottom. A layout
   * shift is not a reader: without a wheel, touch, key or pointer on the log in
   * the last moment, a follower is put back on the newest line instead.
   */
  const touchedAt = useRef(0);
  const touched = () => {
    touchedAt.current = Date.now();
  };
  const onScroll = () => {
    const node = log.current;
    if (!node) return;
    const isAway = node.scrollHeight - node.scrollTop - node.clientHeight > AWAY_PX;
    if (isAway && follow.current && Date.now() - touchedAt.current > READER_SCROLL_MS) {
      node.scrollTop = node.scrollHeight;
      return;
    }
    if (follow.current === isAway) pin(!isAway);
    setAway(isAway);
    if (!isAway) setUnseen(0);
    // Reaching the top reads further back, the way every chat does. The anchor
    // keeps the reader where they were while it lands.
    if (node.scrollTop < 40 && !s.start && !s.loadingEarlier && !s.earlierFailed && s.messages.length > 0 && isAway) earlier();
  };

  const jumpTo = (id: number) => {
    const target = log.current?.querySelector<HTMLElement>(`[data-mid="${id}"]`);
    if (!target) return;
    // The reader asked for this, and a smooth scroll outlasts a tap's moment.
    touchedAt.current = Date.now() + 1500;
    const reduced =
      typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView?.({ block: "center", behavior: reduced ? "auto" : "smooth" });
    // Focus goes with the eye, so a keyboard or screen reader lands on the
    // original too.
    standOn(target);
    setFlash(id);
    if (flashTimer.current) clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlash((f) => (f === id ? null : f)), 1600);
  };

  /** The original is older than what is loaded: fetch back to it, then go there. */
  const jumpEarlier = async (id: number) => {
    const found = await loadUntil(id, pinPlace);
    anchor.current = null;
    if (found) setTimeout(() => jumpTo(id), 0);
  };

  const startReply = (m: PublicMessage) => {
    if (!member) return;
    setReplyTo(m);
    setError("");
    input.current?.focus();
  };

  const cancelReply = () => {
    setReplyTo(null);
    // The button that had focus goes with the bar; the composer is where the
    // owner was.
    input.current?.focus();
  };

  const send = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    const target = replyTo;
    setSending(true);
    setError("");
    pin(true);
    setDraft("");
    setReplyTo(null);
    const result = await postLine(text, target?.id ?? null);
    setSending(false);
    if (!result.ok) {
      // The words come back, so a refusal never costs the owner what they typed.
      setError(result.error);
      setDraft((current) => current || text);
      setReplyTo((current) => current ?? (target && !isTakenBack(target.id) ? target : null));
    }
    input.current?.focus();
  };

  // TWO TAPS TO REMOVE, and the first one wears off. A hidden line cannot be
  // brought back, so a stray tap must not be the whole decision.
  const hide = async (id: number) => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    if (confirmHide !== id) {
      setConfirmHide(id);
      hideTimer.current = setTimeout(() => setConfirmHide((c) => (c === id ? null : c)), 4000);
      return;
    }
    setConfirmHide(null);
    const lines = drawnLines();
    const at = lines.findIndex((line) => line.dataset.mid === String(id));
    const ok = await hideLine(id);
    if (!ok) setError("Couldn't remove that message. Try again.");
    // The button that had focus went with its row: on to the line beside it.
    else rescueFocus(lines[at - 1] ?? lines[at + 1]);
  };

  // STABLE HANDLERS, so a memoised line re-renders for its own news only — not
  // for a keystroke in the composer or a poll that brought nothing for it.
  const handlers = useRef({ startReply, hide, jumpTo, jumpEarlier, onProfile, onToken });
  useLayoutEffect(() => {
    handlers.current = { startReply, hide, jumpTo, jumpEarlier, onProfile, onToken };
  });
  const on = useMemo(
    () => ({
      reply: (m: PublicMessage) => handlers.current.startReply(m),
      hide: (id: number) => void handlers.current.hide(id),
      jump: (id: number) => handlers.current.jumpTo(id),
      jumpEarlier: (id: number) => void handlers.current.jumpEarlier(id),
      profile: (slugOf: string) => handlers.current.onProfile(slugOf),
      token: (id: string) => handlers.current.onToken(id),
    }),
    [],
  );

  const presence = presenceLine(s.room, s.roomFresh);
  const room = s.room;
  /**
   * THE PILL SAYS WHO IS AWAKE, AND NEVER IN AN ELLIPSIS. "54 awake · 3 asle…"
   * was the whole header on a phone. The awake count is the pill; the asleep
   * count rides beside it as quiet text that steps aside on the narrowest
   * screens (still read out), and the list it opens says both, in sections.
   */
  const pill = presence
    ? presence.fresh && room
      ? { main: `${count(room.awake)} awake`, more: room.asleep > 0 ? `${count(room.asleep)} asleep` : null }
      : { main: presence.text, more: null }
    : null;
  const who = room ? sortPresence(room.presence) : [];
  const counting = draft.length >= COMPOSER_MAX - 100;

  // From inside the drawing, with the same bodies.
  const toggleWho = () => setWhoOpen((open) => !open);
  /** What a line answers: undefined when it answers nothing, a line, "earlier", or null when it is gone. */
  const originalOf = (item: Extract<ChatItem, { type: "line" }>) =>
    item.message.replyTo === null ? undefined : replyTarget(item.message.replyTo, byId, firstId, s.start);
  /** Whether a line came while the reader was watching, so it may arrive with a movement. */
  const enters = (item: Extract<ChatItem, { type: "line" }>) =>
    item.pending || (enterAfter.current !== null && item.message.id > enterAfter.current);
  const onSubmit = (e: ReactFormEvent) => {
    e.preventDefault();
    void send();
  };
  const onDraft = (e: ReactChangeEvent<HTMLTextAreaElement>) => setDraft(e.target.value);
  const onComposerKey = (e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Escape" && replyTo) {
      setReplyTo(null);
      return;
    }
    // IME-SAFE: Enter that confirms a composition (Japanese,
    // Chinese, Korean input) is not a send.
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) {
      e.preventDefault();
      void send();
    }
  };
  const post = mayPost(member, me, s.meState);

  return {
    s, me, slug, member, post, draft, setDraft, replyTo, setReplyTo, sending, error, setError, flash, whoOpen, setWhoOpen,
    unseen, away, confirmHide, spoken, log, input, follow, enterAfter, newest, firstId, byId, items, names, toLatest,
    earlier, touched, onScroll, jumpTo, jumpEarlier, startReply, cancelReply, send, hide, on, presence, room, pill, who,
    counting, toggleWho, originalOf, enters, onSubmit, onDraft, onComposerKey,
  };
}
