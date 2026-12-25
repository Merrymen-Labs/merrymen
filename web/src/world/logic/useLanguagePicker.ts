"use client";

/**
 * CHOOSING A LANGUAGE, WITHOUT ITS DRAWING.
 *
 * Moved word for word out of the old picker. The choice is a cookie of this
 * browser and nothing else: no sign-in, no settings save, because the reader
 * who needs it cannot read the sign-in yet. Why the control is an icon and
 * every language is written in its own name is told in terminal/LanguagePicker.tsx.
 */
import { useEffect, useRef, useState } from "react";

import { SUPPORTED, currentLocale, setLocale, type LocaleTag } from "@/lib/locale";
import { useT } from "@/lib/i18n";

export type LanguagePickerState = ReturnType<typeof useLanguagePicker>;

export function useLanguagePicker() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [tag, setTag] = useState<LocaleTag>("en");
  const box = useRef<HTMLDivElement | null>(null);

  // Read after mount: the boot script in the layout has already corrected
  // `html[lang]` by now, and reading it during render would disagree with what
  // the server sent.
  useEffect(() => setTag(currentLocale()), []);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const choose = (next: LocaleTag) => {
    setLocale(next);
    setTag(next);
    setOpen(false);
  };

  const current = SUPPORTED.find((l) => l.tag === tag) ?? SUPPORTED[0];

  // From inside the drawing, with the same body.
  const toggle = () => setOpen((o) => !o);

  return { t, open, setOpen, tag, setTag, box, choose, current, toggle };
}
