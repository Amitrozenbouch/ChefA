"use client";

import { useState } from "react";

/** Copies a value to the clipboard and says so for two seconds. */
export function CopyButton({ value, label = "העתקה" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          // The input next to the button can still be selected and copied by hand.
        }
      }}
      className="min-h-11 shrink-0 rounded-xl bg-brand px-4 font-semibold text-white"
    >
      <span aria-live="polite">{copied ? "הועתק" : label}</span>
    </button>
  );
}
