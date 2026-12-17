/* eslint-disable @next/next/no-img-element -- storage photos are already resized on upload */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, type ReactNode } from "react";
import { AvailabilityCalendar, availabilityMonth, availabilityRange } from "@/components/AvailabilityCalendar";
import { chefFoods, chefMeta } from "@/components/ChefCard";
import { InstagramButton, PhoneButton, ShareButton, WhatsappButton } from "@/components/ContactButtons";
import { FavoriteButton } from "@/components/FavoriteButton";
import { ArrowDownIcon, BackIcon, CheckIcon, ChefHatIcon, InstagramIcon, MenuIcon, PeopleIcon, SparkIcon, UserIcon } from "@/components/icons";
import { PhotoStory } from "@/components/PhotoStory";
import { ProfileViewTracker } from "@/components/Tracking";
import { getCurrentUser } from "@/lib/auth";
import { PUBLIC_CHEF_COLUMNS } from "@/lib/chefFields";
import { instagramUrl, whatsappUrl } from "@/lib/contact";
import { CATEGORY_LABELS, ageFromBirthYear, optionLabel } from "@/lib/options";
import { type PhotoRef, collagePhotos, orderPhotos, photoUrl } from "@/lib/photos";
import { createClient } from "@/lib/supabase/server";
import type { Chef } from "@/lib/types";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ m?: string }> };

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

/**
 * Chef / catering profile (design L3 / L3b): photos on top like a story, then white cards, the free/busy month, and a
 * bar of round buttons at the bottom. A section the chef didn't fill is never shown (PRODUCT.md §5.5).
 */
export default async function ChefProfilePage({ params, searchParams }: Props) {
  const { slug } = await params;
  const month = availabilityMonth((await searchParams).m);
  const found = await getChef(slug);
  if (!found) notFound();
  const { chef, photos } = found;
  const { supabase, user } = await getCurrentUser();
  const { data: fav } = user
    ? await supabase.from("favorites").select("chef_id").eq("customer_id", user.id).eq("chef_id", chef.id).maybeSingle()
    : { data: null };
  const range = availabilityRange(month);
  const { data: days } = await supabase.rpc("chef_calendar_days", { p_chef_id: chef.id, p_from: range.from, p_days: range.days });
  const calendarDays = (days ?? []) as { day: string; status: string }[];

  const name = chef.display_name ?? "";
  const live = chef.status === "approved";
  const catering = chef.category === "catering";
  const age = catering ? null : ageFromBirthYear(chef.birth_year);
  const story = collagePhotos(photos).map((p) => photoUrl(p.storage_path));
  const menu = photos.find((p) => p.kind === "menu");
  const foods = chefFoods(chef);
  const wa = whatsappUrl(chef.whatsapp, name);
  const ig = instagramUrl(chef.instagram);
  const callNumber = chef.phone ?? chef.whatsapp;
  const path = `/chef/${chef.slug}`;

  return (
    <div className="mx-auto min-h-dvh max-w-md bg-sand text-ink">
      {live && <ProfileViewTracker chefId={chef.id} />}

      <div className="relative h-[min(62dvh,500px)] min-h-[380px]">
        <PhotoStory urls={story} label={`תמונות של ${name}`} className="absolute inset-0" barsClassName="top-3" priority />
        <Link
          href="/"
          aria-label="חזרה לפיד"
          className="absolute top-7 start-3.5 flex size-11 items-center justify-center rounded-full bg-espresso/60 text-white backdrop-blur"
        >
          <BackIcon className="size-[22px]" />
        </Link>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end gap-2.5 bg-gradient-to-t from-espresso/95 from-30% to-transparent px-5 pt-24 pb-5.5 text-white">
          <div className="min-w-0 flex-1">
            <h1 className="flex items-center gap-2">
              <span className="truncate text-[34px] font-extrabold tracking-tight">{name}</span>
              {age !== null && <span className="text-[28px] text-white/85">{age}</span>}
              {live && (
                <span title="אושר על ידי Chefa" className="flex size-6 shrink-0 items-center justify-center rounded-full bg-white text-brand">
                  <CheckIcon className="size-3.5" />
                  <span className="sr-only">פרופיל מאושר</span>
                </span>
              )}
            </h1>
            <p className="text-[15px] text-white/85">{chefMeta(chef)}</p>
          </div>
          <a
            href="#details"
            aria-label="לפרטים"
            className="pointer-events-auto flex size-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-dark to-brand"
          >
            <ArrowDownIcon className="size-[22px]" />
          </a>
        </div>
      </div>

      <main id="details" className="flex scroll-mt-4 flex-col gap-3 px-3.5 pt-4 pb-36">
        {!live && (
          <p className="rounded-[22px] bg-brand-light/40 p-4 text-sm font-medium">
            תצוגה מקדימה: הפרופיל עוד לא באוויר, ורק את/ה רואה אותו. לחיצות כאן לא נספרות.
          </p>
        )}

        {chef.bio && (
          <Card icon={<UserIcon className="size-[18px]" />} title={catering ? "קצת עלינו" : "קצת עליי"}>
            <p className="whitespace-pre-line text-[15.5px] leading-relaxed">{chef.bio}</p>
          </Card>
        )}

        {foods.length > 0 && (
          <Card icon={<ChefHatIcon className="size-[18px]" />} title={catering ? "מה אנחנו מבשלים" : "מה אני מבשל/ת"}>
            <Chips labels={foods} />
          </Card>
        )}

        {catering && (chef.guests_min || chef.guests_max) && (
          <Card icon={<PeopleIcon className="size-[18px]" />} title="כמה אורחים">
            <p className="text-xl font-extrabold">
              {chef.guests_min && chef.guests_max
                ? `${chef.guests_min}–${chef.guests_max} אורחים`
                : chef.guests_min
                  ? `מ-${chef.guests_min} אורחים`
                  : `עד ${chef.guests_max} אורחים`}
            </p>
          </Card>
        )}

        {chef.catering_services.length > 0 && (
          <Card icon={<CheckIcon className="size-[18px]" />} title="מה אנחנו מביאים איתנו">
            <Chips labels={chef.catering_services.map(optionLabel)} checked />
          </Card>
        )}

        {menu && (
          <Card icon={<MenuIcon className="size-[18px]" />} title="התפריט">
            <img src={photoUrl(menu.storage_path)} alt={`התפריט של ${name}`} loading="lazy" className="w-full rounded-2xl" />
          </Card>
        )}

        {chef.work_history.length > 0 && (
          <Card icon={<SparkIcon className="size-[18px]" />} title="איפה עבדתי">
            <ul className="flex flex-col gap-3">
              {chef.work_history.map((w, i) => (
                <li key={i} className="flex items-center gap-3">
                  <span className="flex size-[42px] shrink-0 items-center justify-center rounded-[14px] bg-sand">
                    <ChefHatIcon className="size-5" />
                  </span>
                  <span>
                    <b className="block text-[15.5px]">{w.place}</b>
                    {w.role && <span className="text-[13px] text-ink/65">{w.role}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {calendarDays.length > 0 && (
          <section id="availability" aria-label="יומן זמינות" className="scroll-mt-4">
            <AvailabilityCalendar days={calendarDays} month={month} basePath={path} />
          </section>
        )}

        {ig && (
          <a
            href={ig}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 rounded-[22px] bg-white p-4 text-[15px] font-bold"
          >
            <InstagramIcon />
            עוד עבודות באינסטגרם · <bdi dir="ltr">@{chef.instagram}</bdi>
          </a>
        )}
      </main>

      <div className="fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-md items-center justify-center gap-3.5 bg-gradient-to-t from-sand from-55% to-transparent pt-10 pb-6">
        <ShareButton chefId={chef.id} name={name} path={path} counted={live} />
        {callNumber && <PhoneButton chefId={chef.id} number={callNumber} counted={live} />}
        {live && <FavoriteButton chefId={chef.id} chefName={name} initialSaved={!!fav} loggedIn={!!user} whatsappUrl={wa} tone="light" />}
        {wa && <WhatsappButton chefId={chef.id} name={name} url={wa} counted={live} />}
        {ig && <InstagramButton chefId={chef.id} url={ig} counted={live} />}
      </div>
    </div>
  );
}

function Card({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-[22px] bg-white p-4.5">
      <h2 className="flex items-center gap-2 text-[13.5px] font-bold text-ink/65">
        {icon}
        {title}
      </h2>
      {children}
    </section>
  );
}

function Chips({ labels, checked = false }: { labels: string[]; checked?: boolean }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {labels.map((label) => (
        <li key={label} className="inline-flex h-[34px] items-center gap-1.5 rounded-full border-[1.5px] border-sand px-3.5 text-[13.5px] font-semibold">
          {checked && <CheckIcon className="size-3.5 text-brand" />}
          {label}
        </li>
      ))}
    </ul>
  );
}
