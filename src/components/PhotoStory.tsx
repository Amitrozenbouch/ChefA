"use client";

import Image from "next/image";
import { useRef, useState } from "react";

/**
 * Photos one at a time, like a story: thin bars on top show where you are; a tap or a swipe moves on.
 * Used by the feed card and the profile's top. With no photos it is a plain dark panel. Give it a position in className.
 */
export function PhotoStory({
  urls,
  label,
  sizes = "(max-width: 640px) 100vw, 448px",
  className = "",
  barsClassName = "top-2.5",
  priority = false,
}: {
  urls: string[];
  /** Text for screen readers, e.g. "תמונות של נועה". */
  label: string;
  sizes?: string;
  className?: string;
  /** Where the bars sit (they move down when a button bar covers the top). */
  barsClassName?: string;
  priority?: boolean;
}) {
  const [index, setIndex] = useState(0);
  const startX = useRef<number | null>(null);
  const swiped = useRef(false);
  const count = urls.length;

  const go = (step: number) => count > 1 && setIndex((i) => (i + step + count) % count);

  return (
    <div className={`overflow-hidden bg-cocoa ${className}`}>
      {urls.map((url, i) => (
        <div key={url} className={`absolute inset-0 transition-opacity duration-200 ${i === index ? "opacity-100" : "opacity-0"}`} aria-hidden={i !== index}>
          <Image src={url} alt="" fill sizes={sizes} priority={priority && i === 0} className="object-cover" />
        </div>
      ))}
      <button
        type="button"
        aria-label={count > 1 ? `${label} – לתמונה הבאה (${index + 1} מתוך ${count})` : label}
        onClick={() => {
          if (swiped.current) swiped.current = false;
          else go(1);
        }}
        onPointerDown={(e) => (startX.current = e.clientX)}
        onPointerUp={(e) => {
          const from = startX.current;
          startX.current = null;
          if (from === null) return;
          const dx = e.clientX - from;
          // A swipe moves like the page in RTL: finger to the left → next photo.
          if (Math.abs(dx) > 40) {
            swiped.current = true;
            go(dx < 0 ? 1 : -1);
          }
        }}
        className="absolute inset-0 cursor-pointer bg-gradient-to-br from-white/5 to-black/20"
      />
      {count > 1 && (
        <div className={`pointer-events-none absolute inset-x-3.5 flex gap-1 ${barsClassName}`} aria-hidden="true">
          {urls.map((url, i) => (
            <span key={url} className={`h-[3.5px] flex-1 rounded-full ${i === index ? "bg-white" : "bg-white/35"}`} />
          ))}
        </div>
      )}
    </div>
  );
}
