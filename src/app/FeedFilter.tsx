"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { FilterIcon } from "@/components/icons";
import { Sheet } from "@/components/Sheet";

/**
 * The filter button in the feed's top bar and its panel: food types only, several at once (PRODUCT.md §5.6).
 * Applying it changes the address (?food=a,b), so the server loads the matching chefs.
 */
export function FeedFilter({ options, selected, type }: { options: { id: string; label: string }[]; selected: string[]; type?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string[]>(selected);

  const apply = (ids: string[]) => {
    const q = new URLSearchParams();
    if (type) q.set("type", type);
    if (ids.length) q.set("food", ids.join(","));
    router.push(q.size ? `/?${q}` : "/");
    setOpen(false);
  };
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setPicked(selected);
          setOpen(true);
        }}
        aria-label={selected.length ? `סינון לפי סוג אוכל – ${selected.length} נבחרו` : "סינון לפי סוג אוכל"}
        className="relative flex size-11 items-center justify-center rounded-full border border-white/20 bg-cocoa/60 text-white"
      >
        <FilterIcon />
        {selected.length > 0 && (
          <span className="absolute -top-0.5 -start-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1 text-[11.5px] font-extrabold text-white">
            {selected.length}
          </span>
        )}
      </button>

      <Sheet open={open} onClose={() => setOpen(false)} label="סינון לפי סוג אוכל">
        <div className="flex items-center">
          <h2 className="flex-1 text-[22px] font-extrabold">מה מתחשק לכם?</h2>
          <button type="button" onClick={() => setPicked([])} className="h-11 px-2 font-bold text-brand-light">
            ניקוי
          </button>
        </div>
        <p className="text-sm text-mist">אפשר לבחור כמה. אנחנו מסננים רק לפי סוג אוכל, כדי שכל שף יקבל במה.</p>
        <div className="flex flex-wrap gap-2">
          {options.map((o) => {
            const on = picked.includes(o.id);
            return (
              <button
                key={o.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(o.id)}
                className={`h-[42px] rounded-full border-[1.5px] px-4 text-[14.5px] font-semibold ${
                  on ? "border-white bg-white text-ink" : "border-white/30 text-white"
                }`}
              >
                {o.label}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => apply(picked)}
          className="h-14 rounded-full bg-gradient-to-br from-brand-dark to-brand text-[16.5px] font-extrabold text-white"
        >
          {picked.length ? `הצגת שפים (${picked.length} סוגים)` : "הצגת כל השפים"}
        </button>
      </Sheet>
    </>
  );
}
