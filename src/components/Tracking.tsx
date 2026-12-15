"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { markOwnDevice, trackOnce } from "@/lib/track";

/** Counts a feed card as seen once at least half of it has been on screen for a second. */
export function CardViewTracker({ chefId, children }: { chefId: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          timer = setTimeout(() => {
            trackOnce(chefId, "card_view");
            observer.disconnect();
          }, 1000);
        } else if (timer) {
          clearTimeout(timer);
        }
      },
      { threshold: 0.5 },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      if (timer) clearTimeout(timer);
    };
  }, [chefId]);

  return <div ref={ref}>{children}</div>;
}

/** Counts a profile visit once per browser session. */
export function ProfileViewTracker({ chefId }: { chefId: string }) {
  useEffect(() => {
    trackOnce(chefId, "profile_view");
  }, [chefId]);
  return null;
}

/** Rendered in the chef's personal area: from now on this browser doesn't count toward their own numbers. */
export function OwnDeviceMarker({ chefId }: { chefId: string }) {
  useEffect(() => {
    markOwnDevice(chefId);
  }, [chefId]);
  return null;
}
