"use client";

import { type ReactNode, useEffect } from "react";

/** A panel that slides up from the bottom of the screen (filter, login). Tapping outside or Escape closes it. */
export function Sheet({
  open,
  onClose,
  label,
  tone = "dark",
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  tone?: "dark" | "light";
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/60" role="dialog" aria-modal="true" aria-label={label}>
      <button type="button" aria-label="סגירה" onClick={onClose} className="flex-1 cursor-pointer" />
      <section
        className={`mx-auto flex max-h-[85dvh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-t-[30px] px-5 pt-2.5 pb-8 ${
          tone === "dark" ? "bg-cocoa text-white" : "bg-cream text-ink"
        }`}
      >
        <span aria-hidden="true" className={`h-[5px] w-10 self-center rounded-full ${tone === "dark" ? "bg-white/25" : "bg-ink/15"}`} />
        {children}
      </section>
    </div>
  );
}
