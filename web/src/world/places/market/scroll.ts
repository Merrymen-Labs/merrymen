/** Brings something on the hill into its free part, by the hill's own scrolling: a browser that does it by itself moves the whole house. */
export function bring(el: HTMLElement, calm = false) {
  const h = el.closest<HTMLElement>(".fhill"); if (!h) return; const r = el.getBoundingClientRect(), top = 150, foot = window.innerHeight - 116, by = r.top < top ? r.top - top : r.bottom > foot ? Math.min(r.bottom - foot, r.top - top) : 0;
  if (by) h.scrollBy({ top: by, behavior: calm ? "auto" : "smooth" });
}
