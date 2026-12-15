import Link from "next/link";
import type { Chef } from "@/lib/types";
import { CATEGORY_LABELS, ageFromBirthDate, optionLabel } from "@/lib/options";

/**
 * Feed card – skeleton version for phase 1.
 * Phase 4 replaces the colored blocks with the real photo collage and the swipe gallery.
 */
export function ChefCard({ chef }: { chef: Chef }) {
  const age = ageFromBirthDate(chef.birth_date);
  const line = [CATEGORY_LABELS[chef.category], optionLabel(chef.region)].filter(Boolean).join(" · ");
  const href = chef.slug ? `/chef/${chef.slug}` : "#";

  return (
    <article className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-ink/5">
      <Link href={href} className="block">
        <Collage layout={chef.collage_layout} />
        <div className="flex items-center gap-3 p-4">
          <div aria-hidden="true" className="size-11 shrink-0 rounded-full bg-cocoa" />
          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold">
              {chef.display_name}
              {age !== null && <span className="ms-2 font-normal text-ink/60">{age}</span>}
            </h2>
            {line && <p className="truncate text-sm text-ink/70">{line}</p>}
          </div>
        </div>
        {chef.food_tags.length > 0 && (
          <ul className="flex flex-wrap gap-2 px-4 pb-4">
            {chef.food_tags.slice(0, 3).map((tag) => (
              <li key={tag} className="rounded-full bg-cream px-3 py-1 text-sm text-ink/80">
                {optionLabel(tag)}
              </li>
            ))}
          </ul>
        )}
      </Link>
    </article>
  );
}

function Collage({ layout }: { layout: Chef["collage_layout"] }) {
  const tile = "bg-cocoa";
  if (layout === "big3") {
    return (
      <div aria-hidden="true" className="grid aspect-[4/3] grid-cols-3 grid-rows-2 gap-0.5">
        <div className="col-span-2 row-span-2 bg-espresso" />
        <div className={tile} />
        <div className={`${tile} opacity-80`} />
      </div>
    );
  }
  if (layout === "tall3") {
    return (
      <div aria-hidden="true" className="grid aspect-[4/3] grid-cols-3 gap-0.5">
        <div className="bg-espresso" />
        <div className={tile} />
        <div className={`${tile} opacity-80`} />
      </div>
    );
  }
  return (
    <div aria-hidden="true" className="grid aspect-[4/3] grid-cols-2 grid-rows-2 gap-0.5">
      <div className="bg-espresso" />
      <div className={tile} />
      <div className={`${tile} opacity-80`} />
      <div className="bg-espresso opacity-90" />
    </div>
  );
}
