/**
 * READY TO WRITE. Somebody touched the quill on another page: the talk opens, and its line has the caret in it.
 *
 * A phone opens its keyboard only inside the touch itself, and the page with the line comes a moment later. So a field
 * nobody sees takes the caret at once and hands it on as soon as the real line is there.
 */
export const LINE = "talk-line";
let wanted = false, lent: HTMLInputElement | null = null, gone: ReturnType<typeof setTimeout> | null = null;
const ears = new Set<() => void>();
const finger = () => { try { return globalThis.window?.matchMedia?.("(pointer: coarse)").matches ?? false; } catch { return false; } };

function giveBack() { if (gone) clearTimeout(gone); gone = null; lent?.remove(); lent = null; }

/** From a press, and only from one. */
export function readyToWrite(): void {
  wanted = true; giveBack();
  if (finger() && !document.getElementById(LINE)) {
    const f = document.createElement("input"); f.setAttribute("aria-hidden", "true"); f.tabIndex = -1; f.style.cssText = "position:fixed;left:0;top:40%;width:1px;height:1px;opacity:0;border:0;padding:0;font-size:16px;pointer-events:none";
    document.body.append(f); lent = f; f.focus({ preventScroll: true }); gone = setTimeout(() => { wanted = false; giveBack(); }, 4000);
  }
  for (const f of [...ears]) f();
}

/** The caret goes into the line, behind what stands there. False: there is no line yet. */
export function focusLine(): boolean {
  const el = document.getElementById(LINE) as HTMLTextAreaElement | null; if (!el) return false;
  el.focus({ preventScroll: true }); try { el.setSelectionRange(el.value.length, el.value.length); } catch { /* no caret here */ } giveBack(); return true;
}

/** For the talk page: called now if somebody is waiting to write, and whenever somebody wants to. */
export function onWriting(): () => void {
  const take = () => { if (wanted && focusLine()) wanted = false; }; ears.add(take); take(); return () => { ears.delete(take); };
}
