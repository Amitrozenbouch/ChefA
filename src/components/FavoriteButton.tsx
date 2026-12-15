"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toggleFavorite } from "@/app/me/favoriteActions";

type Props = {
  chefId: string;
  initialSaved: boolean;
  loggedIn: boolean;
  /** Where to come back after logging in. */
  returnTo: string;
  /** "overlay" sits on a photo (feed card); "inline" is a regular button (profile). */
  variant?: "overlay" | "inline";
};

/**
 * Save a chef to favorites. A guest is sent to log in only when they tap it (the login screen never pops up by itself).
 */
export function FavoriteButton({ chefId, initialSaved, loggedIn, returnTo, variant = "overlay" }: Props) {
  const router = useRouter();
  const [saved, setSaved] = useState(initialSaved);
  const [pending, startTransition] = useTransition();

  const click = () => {
    if (!loggedIn) {
      router.push(`/login?next=${encodeURIComponent(returnTo)}`);
      return;
    }
    const next = !saved;
    setSaved(next);
    startTransition(async () => {
      const result = await toggleFavorite(chefId, next);
      if (!result.ok) {
        setSaved(!next);
        if (result.login) router.push(`/login?next=${encodeURIComponent(returnTo)}`);
      }
    });
  };

  const label = saved ? "הסרה מהמועדפים" : "שמירה במועדפים";
  const heart = (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth={2} strokeLinejoin="round">
      <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
    </svg>
  );

  if (variant === "inline") {
    return (
      <button
        type="button"
        onClick={click}
        disabled={pending}
        aria-pressed={saved}
        className={`flex min-h-11 items-center justify-center gap-2 rounded-full px-5 font-semibold ring-1 ring-ink/15 ${saved ? "text-brand" : ""}`}
      >
        {heart}
        {saved ? "נשמר במועדפים" : "שמירה במועדפים"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={click}
      disabled={pending}
      aria-pressed={saved}
      aria-label={label}
      className={`flex size-11 items-center justify-center rounded-full bg-ink/40 backdrop-blur ${saved ? "text-brand-light" : "text-white"}`}
    >
      {heart}
    </button>
  );
}
