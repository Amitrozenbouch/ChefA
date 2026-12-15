/* eslint-disable @next/next/no-img-element -- local previews (blob: URLs) can't go through next/image */
import Image from "next/image";
import type { CollageLayout } from "@/lib/types";

/** How many photos each collage layout shows. The first photos of the chef's list fill it, in order. */
export const COLLAGE_SIZE: Record<CollageLayout, number> = { grid4: 4, big3: 3, tall3: 3 };

export const COLLAGE_LABELS: Record<CollageLayout, string> = {
  grid4: "ארבע תמונות",
  big3: "אחת גדולה",
  tall3: "שלוש לאורך",
};

const GRID: Record<CollageLayout, string> = {
  grid4: "grid-cols-2 grid-rows-2",
  big3: "grid-cols-3 grid-rows-2",
  tall3: "grid-cols-3 grid-rows-1",
};

/** The feed card's main image: a collage in the layout the chef picked. Empty cells stay dark. */
export function PhotoCollage({
  layout,
  urls,
  className = "",
  label,
}: {
  layout: CollageLayout;
  urls: string[];
  className?: string;
  /** Text for screen readers, e.g. "תמונות של נועה". Without it the collage is treated as decoration. */
  label?: string;
}) {
  const cells = Array.from({ length: COLLAGE_SIZE[layout] }, (_, i) => urls[i] ?? null);
  return (
    <div
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      className={`grid gap-0.5 ${GRID[layout]} ${className}`}
    >
      {cells.map((url, i) => {
        const big = layout === "big3" && i === 0;
        return (
        <div
          key={i}
          className={`min-h-0 overflow-hidden ${i % 2 ? "bg-cocoa" : "bg-espresso"} ${
            layout === "big3" && i === 0 ? "col-span-2 row-span-2" : ""
          }`}
        >
          {url &&
            (url.startsWith("https://") ? (
              // Stored photos: resized by Next.js to the size the phone actually shows.
              <div className="relative size-full">
                <Image src={url} alt="" fill sizes={big ? "(max-width: 640px) 70vw, 420px" : "(max-width: 640px) 50vw, 300px"} className="object-cover" />
              </div>
            ) : (
              <img src={url} alt="" className="size-full object-cover" />
            ))}
        </div>
        );
      })}
    </div>
  );
}
