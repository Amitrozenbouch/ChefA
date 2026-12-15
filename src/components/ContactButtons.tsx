"use client";

import { useState } from "react";
import { track } from "@/lib/track";

type Props = {
  chefId: string;
  name: string;
  whatsapp: string | null;
  phone: string | null;
  instagram: string | null;
  /** Count the clicks. Off when the chef previews their own profile before it is approved. */
  counted: boolean;
};

/** Israeli local number (0501234567) → international digits for wa.me (972501234567). */
function international(local: string) {
  return local.startsWith("0") ? `972${local.slice(1)}` : local;
}

/** Contact buttons. Every click is counted (PRODUCT.md §5.7) before the link opens. */
export function ContactButtons({ chefId, name, whatsapp, phone, instagram, counted }: Props) {
  const message = `היי ${name}, הגעתי אליך דרך Chefa ואשמח לשמוע פרטים.`;
  const callNumber = phone ?? whatsapp;
  const click = (event: "whatsapp" | "phone" | "instagram") => counted && track(chefId, event);

  return (
    <div className="flex gap-2">
      {whatsapp && (
        <a
          href={`https://wa.me/${international(whatsapp)}?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => click("whatsapp")}
          className="flex min-h-11 flex-1 items-center justify-center rounded-full bg-brand px-3 text-sm font-bold text-white"
        >
          וואטסאפ
        </a>
      )}
      {callNumber && (
        <a
          href={`tel:${callNumber}`}
          onClick={() => click("phone")}
          aria-label={`שיחה למספר ${callNumber}`}
          className="flex min-h-11 flex-1 items-center justify-center rounded-full bg-white px-3 text-sm font-bold ring-1 ring-ink/15"
        >
          שיחה
        </a>
      )}
      {instagram && (
        <a
          href={`https://instagram.com/${instagram}`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => click("instagram")}
          className="flex min-h-11 flex-1 items-center justify-center rounded-full bg-white px-3 text-sm font-bold ring-1 ring-ink/15"
        >
          אינסטגרם
        </a>
      )}
    </div>
  );
}

/** Share the profile link (native share sheet on phones, copy on desktop). Counted as a "share". */
export function ShareButton({ chefId, name, counted }: { chefId: string; name: string; counted: boolean }) {
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const url = window.location.href.split("?")[0];
    try {
      if (navigator.share) {
        await navigator.share({ title: `${name} – Chefa`, url });
      } else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }
      if (counted) track(chefId, "share");
    } catch {
      // the user closed the share sheet
    }
  };

  return (
    <button type="button" onClick={share} className="rounded-full px-6 py-3 font-semibold text-brand">
      {copied ? "הקישור הועתק" : "שיתוף הפרופיל"}
    </button>
  );
}
