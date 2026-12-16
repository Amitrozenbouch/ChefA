import Link from "next/link";
import { PhotoCollage } from "@/components/PhotoCollage";
import { FavoriteButton } from "@/components/FavoriteButton";
import { CardViewTracker } from "@/components/Tracking";
import { CATEGORY_LABELS, ageFromBirthYear, optionLabel } from "@/lib/options";
import { type PhotoRef, collagePhotos, photoUrl } from "@/lib/photos";
import type { Chef } from "@/lib/types";

/** A chef as the feed loads it: public columns only (no pending edit), with the approved photos. */
export type FeedChef = Omit<Chef, "edit" | "edit_status" | "edit_submitted_at"> & { chef_photos: PhotoRef[] };

/**
 * Feed card: the chef's collage (approved photos, in the layout they picked), name, age, category, region and food.
 * No price and no guest range on the card (PRODUCT.md §4.1). Each card counts a "card view" once seen.
 * The swipe gallery and the peek at the next chef come with the design pass.
 */
type Props = { chef: FeedChef; saved: boolean; loggedIn: boolean; returnTo: string };

export function ChefCard({ chef, saved, loggedIn, returnTo }: Props) {
  const age = chef.category === "catering" ? null : ageFromBirthYear(chef.birth_year);
  const tags = [...new Set([...chef.food_tags.map(optionLabel), ...(chef.custom_meals ?? []), ...(chef.custom_cuisines ?? [])])].slice(0, 3);
  const line = [CATEGORY_LABELS[chef.category], optionLabel(chef.region)].filter(Boolean).join(" · ");
  const urls = collagePhotos(chef.chef_photos ?? []).map((p) => photoUrl(p.storage_path));

  return (
    <CardViewTracker chefId={chef.id}>
      <article className="relative overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-ink/5">
        <div className="absolute end-3 top-3 z-10">
          <FavoriteButton chefId={chef.id} initialSaved={saved} loggedIn={loggedIn} returnTo={returnTo} />
        </div>
        <Link href={`/chef/${chef.slug}`} className="block">
          <PhotoCollage layout={chef.collage_layout} urls={urls} className="aspect-[4/3]" />
          <div className="flex flex-col gap-1 p-4">
            <h2 className="truncate text-lg font-bold">
              {chef.display_name}
              {age !== null && <span className="ms-2 font-normal text-ink/60">{age}</span>}
            </h2>
            {line && <p className="truncate text-sm text-ink/70">{line}</p>}
          </div>
          {tags.length > 0 && (
            <ul className="flex flex-wrap gap-2 px-4 pb-4">
              {tags.map((tag) => (
                <li key={tag} className="rounded-full bg-cream px-3 py-1 text-sm text-ink/80">
                  {tag}
                </li>
              ))}
            </ul>
          )}
        </Link>
      </article>
    </CardViewTracker>
  );
}
