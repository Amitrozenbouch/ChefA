import Link from "next/link";
import { ShareButton, WhatsappButton } from "@/components/ContactButtons";
import { FavoriteButton } from "@/components/FavoriteButton";
import { ArrowUpIcon, CheckIcon, PinIcon } from "@/components/icons";
import { PhotoStory } from "@/components/PhotoStory";
import { CardViewTracker } from "@/components/Tracking";
import { whatsappUrl } from "@/lib/contact";
import { CATEGORY_LABELS, ageFromBirthYear, optionLabel } from "@/lib/options";
import { type PhotoRef, collagePhotos, photoUrl } from "@/lib/photos";
import type { Chef } from "@/lib/types";

/** A chef as the feed loads it: public columns only (no pending edit), with the approved photos. */
export type FeedChef = Omit<Chef, "edit" | "edit_status" | "edit_submitted_at"> & { chef_photos: PhotoRef[] };

/** "קייטרינג · צפון · 40–300 אורחים" / "שף פרטי · מרכז". */
export function chefMeta(chef: Pick<Chef, "category" | "region" | "guests_min" | "guests_max">) {
  const guests =
    chef.category === "catering" && (chef.guests_min || chef.guests_max)
      ? chef.guests_min && chef.guests_max
        ? `${chef.guests_min}–${chef.guests_max} אורחים`
        : chef.guests_min
          ? `מ-${chef.guests_min} אורחים`
          : `עד ${chef.guests_max} אורחים`
      : null;
  return [chef.category === "catering" ? "קייטרינג" : CATEGORY_LABELS[chef.category], optionLabel(chef.region), guests].filter(Boolean).join(" · ");
}

/** Every food label of the chef: the fixed lists, then what they wrote themselves. */
export function chefFoods(chef: Pick<Chef, "food_tags" | "custom_meals" | "custom_cuisines">) {
  return [...new Set([...chef.food_tags.map(optionLabel), ...(chef.custom_meals ?? []), ...(chef.custom_cuisines ?? [])])];
}

/**
 * Feed card, Tinder style: the chef's photos one at a time, name and age, where, what they cook, and four round
 * buttons – share, save, WhatsApp, full profile. No price and no guest range for private chefs (PRODUCT.md §4.1).
 * Each card counts a "card view" once seen.
 */
export function ChefCard({ chef, saved, loggedIn, priority = false }: { chef: FeedChef; saved: boolean; loggedIn: boolean; priority?: boolean }) {
  const name = chef.display_name ?? "";
  const age = chef.category === "catering" ? null : ageFromBirthYear(chef.birth_year);
  const foods = chefFoods(chef).slice(0, 3);
  const urls = collagePhotos(chef.chef_photos ?? []).map((p) => photoUrl(p.storage_path));
  const wa = whatsappUrl(chef.whatsapp, name);
  const href = `/chef/${chef.slug}`;

  return (
    <CardViewTracker chefId={chef.id}>
      <article className="relative mx-2.5 h-[min(72dvh,600px)] min-h-[480px] overflow-hidden rounded-[30px] bg-cocoa shadow-2xl shadow-black/50">
        <PhotoStory urls={urls} label={`תמונות של ${name}`} className="absolute inset-0" priority={priority} />

        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-2.5 bg-gradient-to-t from-espresso from-45% to-transparent px-4.5 pt-24 pb-4">
          <Link href={href} className="pointer-events-auto">
            <h2 className="flex items-baseline gap-2">
              <span className="truncate text-3xl font-extrabold tracking-tight text-white">{name}</span>
              {age !== null && <span className="text-2xl font-medium text-white/85">{age}</span>}
            </h2>
            <p className="flex items-center gap-1.5 text-[15px] text-white/85">
              <PinIcon className="size-4 shrink-0" />
              <span className="truncate">{chefMeta(chef)}</span>
            </p>
          </Link>
          {foods.length > 0 && (
            <ul className="flex flex-wrap gap-1.5">
              {foods.map((f) => (
                <li key={f} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white/15 px-3 text-[13px] font-semibold text-white">
                  <CheckIcon className="size-3.5 text-brand-light" />
                  {f}
                </li>
              ))}
            </ul>
          )}
          <div className="pointer-events-auto flex items-center justify-center gap-4 pt-2">
            <ShareButton chefId={chef.id} name={name} path={href} counted tone="dark" />
            <FavoriteButton chefId={chef.id} chefName={name} initialSaved={saved} loggedIn={loggedIn} whatsappUrl={wa} tone="dark" />
            {wa && <WhatsappButton chefId={chef.id} name={name} url={wa} counted />}
            <Link
              href={href}
              aria-label={`לפרופיל המלא של ${name}`}
              className="flex size-[50px] items-center justify-center rounded-full border border-white/20 bg-espresso/75 text-white shadow-md"
            >
              <ArrowUpIcon className="size-[22px]" />
            </Link>
          </div>
        </div>
      </article>
    </CardViewTracker>
  );
}
