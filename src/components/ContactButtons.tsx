"use client";

import { useState } from "react";
import { InstagramIcon, PhoneIcon, ShareIcon, WhatsappIcon } from "@/components/icons";
import { track } from "@/lib/track";

/**
 * Round action buttons from the design. Every contact click is counted (PRODUCT.md §5.7) before the link opens;
 * `counted` is off when the chef previews their own profile before it is approved.
 */
type Tone = "dark" | "light";

const small = (tone: Tone) =>
  `flex size-[50px] shrink-0 items-center justify-center rounded-full shadow-md ${
    tone === "dark" ? "border border-white/20 bg-espresso/75 text-white" : "bg-white text-ink"
  }`;

/** The big green WhatsApp button. */
export function WhatsappButton({ chefId, name, url, counted }: { chefId: string; name: string; url: string; counted: boolean }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => counted && track(chefId, "whatsapp")}
      aria-label={`וואטסאפ ל${name}`}
      className="flex size-16 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-dark to-brand text-white shadow-lg shadow-brand/40"
    >
      <WhatsappIcon className="size-7" />
    </a>
  );
}

export function PhoneButton({ chefId, number, counted, tone = "light" }: { chefId: string; number: string; counted: boolean; tone?: Tone }) {
  return (
    <a href={`tel:${number}`} onClick={() => counted && track(chefId, "phone")} aria-label={`שיחה למספר ${number}`} className={small(tone)}>
      <PhoneIcon />
    </a>
  );
}

export function InstagramButton({ chefId, url, counted, tone = "light" }: { chefId: string; url: string; counted: boolean; tone?: Tone }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => counted && track(chefId, "instagram")}
      aria-label="אינסטגרם"
      className={small(tone)}
    >
      <InstagramIcon />
    </a>
  );
}

/** Share the profile link (native share sheet on phones, copy on desktop). Counted as a "share". */
export function ShareButton({ chefId, name, path, counted, tone = "light" }: { chefId: string; name: string; path: string; counted: boolean; tone?: Tone }) {
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const url = new URL(path, window.location.origin).href;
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
    <button type="button" onClick={share} aria-label={copied ? "הקישור הועתק" : `שיתוף ${name}`} className={`relative ${small(tone)}`}>
      <ShareIcon />
      {copied && (
        <span role="status" className="absolute -top-9 whitespace-nowrap rounded-full bg-ink px-3 py-1 text-xs font-semibold text-white">
          הקישור הועתק
        </span>
      )}
    </button>
  );
}
