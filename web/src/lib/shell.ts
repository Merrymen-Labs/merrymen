/**
 * OUR PHONE APPS. The page stands in a thin native shell there, which does what a page cannot. What the two say to each
 * other is agreed in phone/README.md. The mark in the user agent only decides what is offered; it proves nothing.
 */
import { isAndroidAuthWebView } from "./android-auth";

export type Shell = "android" | "ios";
export const shellOf = (userAgent: string): Shell | null => (/(?:^|\s)MerrymenShell\/1 \((android|ios);/.exec(userAgent)?.[1] as Shell | undefined) ?? null;
/** One of the shells, or the older Android app. */
export const inOurApp = (userAgent: string): boolean => shellOf(userAgent) !== null || isAndroidAuthWebView(userAgent);

export type Question =
  | { ask: "face"; /** At most 120 letters, in the owner's language. */ why: string }
  | { ask: "buzz"; kind: "tap" | "good" | "bad" }
  | { ask: "share"; title?: string; text?: string; url?: string; picture?: string }
  | { ask: "ready" };
export type Answer = { ok: true } | { ok: false; why: string };

type Heard = (e: { data: unknown }) => void;
interface Android { postMessage(text: string): void; addEventListener(name: "message", f: Heard): void; removeEventListener(name: "message", f: Heard): void }
interface Phone { postMessage(text: string): Promise<unknown> }
type Port = { android: Android } | { phone: Phone };

function port(): Port | null {
  const w = globalThis.window as unknown as { merrymenShell?: Android; webkit?: { messageHandlers?: { merrymenShell?: Phone } } } | undefined, shell = shellOf(globalThis.navigator?.userAgent ?? "");
  if (shell === "android") return w?.merrymenShell ? { android: w.merrymenShell } : null;
  const phone = shell === "ios" ? w?.webkit?.messageHandlers?.merrymenShell : null; return phone ? { phone } : null;
}

const no = (why: string): Answer => ({ ok: false, why });
/** Null: this is no answer to that question. */
function answerIn(text: unknown, id: number): Answer | null {
  try { const a = JSON.parse(String(text)) as { id?: unknown; ok?: unknown; why?: unknown } | null; return a?.id !== id ? null : a.ok === true ? { ok: true } : no(typeof a.why === "string" ? a.why : "no"); } catch { return null; }
}

let last = 0;
/** Always answers: in a browser at once with "none", and "no" where the shell is silent for too long or cannot be understood. */
export function ask(q: Question): Promise<Answer> {
  const to = port(); if (!to) return Promise.resolve(no("none")); const id = ++last;
  return new Promise((done) => {
    const hear: Heard = (e) => { const a = answerIn(e.data, id); if (a) end(a); };
    const end = (a: Answer) => { clearTimeout(late); if ("android" in to) to.android.removeEventListener("message", hear); done(a); }, late = setTimeout(() => end(no("no")), q.ask === "face" ? 120_000 : 5_000);
    try {
      const text = JSON.stringify({ id, ...q }); if ("android" in to) { to.android.addEventListener("message", hear); to.android.postMessage(text); return; }
      to.phone.postMessage(text).then((got) => end(answerIn(got, id) ?? no("no")), () => end(no("no")));
    } catch { end(no("no")); }
  });
}

/** Felt in the hand, in our own app alone. */
export const feel = (kind: "tap" | "good" | "bad") => void ask({ ask: "buzz", kind });

/** Does the phone know its owner? Null in a browser, where nobody is asked. A phone without a lock has nobody to ask either, so that is a yes. */
export const knowsOwner = (why: string): Promise<boolean> | null => (port() ? ask({ ask: "face", why }).then((a) => a.ok || a.why === "none") : null);

// ── handing something on ─────────────────────────────────────────────────────────────────────────
const PICTURE_MOST = 3 * 1024 * 1024;
/** Is there a sheet to share with, also for this picture? */
export function canShare(picture?: File): boolean {
  if (port()) return !picture || (picture.type === "image/png" && picture.size <= PICTURE_MOST);
  const n = globalThis.navigator; if (typeof n?.share !== "function") return false; if (!picture) return true;
  try { return typeof n.canShare === "function" && n.canShare({ files: [picture] }); } catch { return false; }
}
const written = (f: File) => new Promise<string>((ok, bad) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => bad(r.error); r.readAsDataURL(f); });
/** The shell's sheet inside it, else the browser's own `navigator.share`, and it fails as that does. In a browser it has to be called inside the press. */
export async function shareOut({ files, ...d }: Pick<ShareData, "title" | "text" | "url" | "files">): Promise<void> {
  if (!port()) return navigator.share(files ? { files, ...d } : d);
  const a = await ask({ ask: "share", ...d, ...(files?.[0] ? { picture: await written(files[0]) } : {}) }); if (!a.ok) throw new Error("The phone opened no sheet.");
}
