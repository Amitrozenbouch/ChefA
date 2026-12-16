/* eslint-disable @next/next/no-img-element -- storage photos are already resized on upload */
import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { cache, type ReactNode } from "react";
import { AppHeader } from "@/components/AppHeader";
import { AVAILABILITY_DAYS, AvailabilityCalendar, availabilityStart } from "@/components/AvailabilityCalendar";
import { ContactButtons, ShareButton } from "@/components/ContactButtons";
import { FavoriteButton } from "@/components/FavoriteButton";
import { getCurrentUser } from "@/lib/auth";
import { PhotoCollage } from "@/components/PhotoCollage";
import { ProfileViewTracker } from "@/components/Tracking";
import type { DayStatus } from "@/lib/calendar";
import { PUBLIC_CHEF_COLUMNS } from "@/lib/chefFields";
import { CATEGORY_LABELS, KOSHER_LABELS, ageFromBirthDate, optionLabel } from "@/lib/options";
import { type PhotoRef, collagePhotos, orderPhotos, photoUrl } from "@/lib/photos";
import { createClient } from "@/lib/supabase/server";
import type { Chef } from "@/lib/types";

type Props = { params: Promise<{ slug: string }> };

const DAY_NAMES = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];
const FLEX_LABELS = ["", "תפריט קבוע", "מעט שינויים", "פתוח לשינויים", "גמיש מאוד", "גמיש לגמרי"];

/**
 * Loads the chef and their photos. Guests get approved chefs only (RLS); the owner may preview their own
 * profile before approval. On an approved profile only approved photos show, even to the owner.
 */
const getChef = cache(async (slug: string) => {
  const supabase = await createClient();
  const { data: chef } = await supabase.from("chefs").select(PUBLIC_CHEF_COLUMNS).eq("slug", slug).maybeSingle<Chef>();
  if (!chef) return null;

  let photosQuery = supabase.from("chef_photos").select("storage_path, kind, position").eq("chef_id", chef.id);
  if (chef.status === "approved") photosQuery = photosQuery.eq("status", "approved");
  const { data: photos } = await photosQuery;
  return { chef, photos: orderPhotos((photos ?? []) as PhotoRef[]) };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const found = await getChef(slug);
  if (!found) return { title: "Chefa" };
  const { chef, photos } = found;

  const title = `${chef.display_name} – ${CATEGORY_LABELS[chef.category]} ב-Chefa`;
  const description =
    chef.bio?.slice(0, 160) ??
    [CATEGORY_LABELS[chef.category], optionLabel(chef.region), ...chef.food_tags.slice(0, 3).map(optionLabel)].filter(Boolean).join(" · ");
  const image = photos[0] ? photoUrl(photos[0].storage_path) : undefined;

  // WhatsApp, Facebook and others read these tags to show the name and main photo when the link is shared.
  return {
    title,
    description,
    alternates: { canonical: `/chef/${chef.slug}` },
    openGraph: {
      type: "profile",
      locale: "he_IL",
      siteName: "Chefa",
      title,
      description,
      url: `/chef/${chef.slug}`,
      images: image ? [{ url: image, width: 1200, height: 900, alt: chef.display_name ?? "" }] : undefined,
    },
    twitter: { card: image ? "summary_large_image" : "summary", title, description, images: image ? [image] : undefined },
    robots: chef.status === "approved" ? undefined : { index: false },
  };
}

/** Chef / catering profile. A section the chef didn't fill is never shown (PRODUCT.md §5.5). */
export default async function ChefProfilePage({ params }: Props) {
  const { slug } = await params;
  const found = await getChef(slug);
  if (!found) notFound();
  const { chef, photos } = found;
  const { supabase, user } = await getCurrentUser();
  const { data: fav } = user
    ? await supabase.from("favorites").select("chef_id").eq("customer_id", user.id).eq("chef_id", chef.id).maybeSingle()
    : { data: null };
  const { data: days } = await supabase.rpc("chef_calendar_days", {
    p_chef_id: chef.id,
    p_from: availabilityStart(),
    p_days: AVAILABILITY_DAYS,
  });
  const calendarDays = (days ?? []) as { day: string; status: DayStatus }[];

  const live = chef.status === "approved";
  const catering = chef.category === "catering";
  const age = ageFromBirthDate(chef.birth_date);
  const line = [CATEGORY_LABELS[chef.category], optionLabel(chef.region)].filter(Boolean).join(" · ");
  const collage = collagePhotos(photos).map((p) => photoUrl(p.storage_path));
  const meals = chef.food_tags;
  const guests =
    chef.guests_min && chef.guests_max
      ? `${chef.guests_min}–${chef.guests_max} אורחים`
      : chef.guests_min
        ? `מ-${chef.guests_min} אורחים`
        : chef.guests_max
          ? `עד ${chef.guests_max} אורחים`
          : null;

  return (
    <>
      <AppHeader />
      {live && <ProfileViewTracker chefId={chef.id} />}
      <main className="mx-auto flex max-w-md flex-col gap-6 px-4 py-5">
        {!live && (
          <p className="rounded-2xl bg-brand/10 p-3 text-sm font-medium text-ink">
            תצוגה מקדימה: הפרופיל עוד לא באוויר, ורק את/ה רואה אותו. לחיצות כאן לא נספרות.
          </p>
        )}

        <PhotoCollage
          layout={chef.collage_layout}
          urls={collage}
          label={`תמונות של ${chef.display_name}`}
          className="aspect-[4/3] overflow-hidden rounded-3xl"
        />

        <section>
          <h1 className="text-3xl font-extrabold">
            {chef.display_name}
            {age !== null && <span className="ms-2 text-xl font-normal text-ink/60">{age}</span>}
          </h1>
          {line && <p className="mt-1 text-ink/70">{line}</p>}
          {chef.kosher && (
            <span className="mt-3 inline-block rounded-full bg-white px-3 py-1 text-sm ring-1 ring-ink/10">
              {KOSHER_LABELS[chef.kosher]}
            </span>
          )}
        </section>

        <ContactButtons
          chefId={chef.id}
          name={chef.display_name ?? ""}
          whatsapp={chef.whatsapp}
          phone={chef.phone}
          instagram={chef.instagram}
          counted={live}
        />

        {chef.bio && (
          <Section title={catering ? "קצת עלינו" : "קצת עליי"}>
            <p className="whitespace-pre-line leading-relaxed">{chef.bio}</p>
          </Section>
        )}

        {meals.length > 0 && (
          <Section title={catering ? "מה אנחנו מבשלים" : "מה אני מבשל/ת"}>
            <Tags ids={meals} />
          </Section>
        )}

        {chef.occasions.length > 0 && (
          <Section title="מתאים במיוחד ל">
            <Tags ids={chef.occasions} />
          </Section>
        )}

        {guests && (
          <Section title="מספר אורחים">
            <p>{guests}</p>
          </Section>
        )}

        {chef.catering_services.length > 0 && (
          <Section title="מה אנחנו מביאים איתנו">
            <Tags ids={chef.catering_services} />
          </Section>
        )}

        {chef.menu_flexibility && (
          <Section title="שינויים בתפריט">
            <p>
              {FLEX_LABELS[chef.menu_flexibility]} ({chef.menu_flexibility} מתוך 5)
            </p>
          </Section>
        )}

        {chef.work_history.length > 0 && (
          <Section title="איפה עבדתי">
            <ul className="flex flex-col gap-2">
              {chef.work_history.map((w, i) => (
                <li key={i}>
                  <span className="font-semibold">{w.place}</span>
                  {w.role && <span className="text-ink/70"> · {w.role}</span>}
                </li>
              ))}
            </ul>
          </Section>
        )}

        {calendarDays.some((d) => d.status !== "off") && (
          <Section title="זמינות בשבועות הקרובים">
            <AvailabilityCalendar days={calendarDays} />
          </Section>
        )}

        {chef.usual_days.length > 0 && (
          <Section title="פנוי/ה בדרך כלל בימים">
            <Tags labels={[...chef.usual_days].sort().map((d) => DAY_NAMES[d])} />
          </Section>
        )}

        {photos.length > 0 && (
          <Section title="תמונות">
            <ul className="grid grid-cols-2 gap-2">
              {photos.map((p) => (
                <li key={p.storage_path} className="overflow-hidden rounded-2xl bg-espresso">
                  {p.kind === "menu" ? (
                    <img src={photoUrl(p.storage_path)} alt="התפריט" loading="lazy" className="w-full object-contain" />
                  ) : (
                    <div className="relative aspect-square">
                      <Image
                        src={photoUrl(p.storage_path)}
                        alt={`תמונה של ${chef.display_name}`}
                        fill
                        sizes="(max-width: 640px) 50vw, 360px"
                        className="object-cover"
                      />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </Section>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2">
          {live && (
            <FavoriteButton chefId={chef.id} initialSaved={!!fav} loggedIn={!!user} returnTo={`/chef/${chef.slug}`} variant="inline" />
          )}
          <ShareButton chefId={chef.id} name={chef.display_name ?? ""} counted={live} />
        </div>
      </main>
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}

function Tags({ ids, labels }: { ids?: string[]; labels?: string[] }) {
  const items = labels ?? (ids ?? []).map(optionLabel);
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((label) => (
        <li key={label} className="rounded-full bg-white px-3 py-1 text-sm ring-1 ring-ink/10">
          {label}
        </li>
      ))}
    </ul>
  );
}
