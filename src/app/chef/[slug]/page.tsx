import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { createClient } from "@/lib/supabase/server";
import { CATEGORY_LABELS, KOSHER_LABELS, ageFromBirthDate, optionLabel } from "@/lib/options";
import { PUBLIC_CHEF_COLUMNS } from "@/lib/chefFields";
import type { Chef } from "@/lib/types";

type Props = { params: Promise<{ slug: string }> };

async function getChef(slug: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("chefs").select(PUBLIC_CHEF_COLUMNS).eq("slug", slug).maybeSingle<Chef>();
  return data;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const chef = await getChef(slug);
  if (!chef) return { title: "Chefa" };
  return {
    title: `${chef.display_name} – Chefa`,
    description: chef.bio ?? `${CATEGORY_LABELS[chef.category]} ב-Chefa`,
  };
}

/** Chef profile – skeleton for phase 1. Empty sections are never shown (PRODUCT.md §5.5). Full design in phase 4. */
export default async function ChefProfilePage({ params }: Props) {
  const { slug } = await params;
  const chef = await getChef(slug);
  if (!chef) notFound();

  const age = ageFromBirthDate(chef.birth_date);
  const line = [CATEGORY_LABELS[chef.category], optionLabel(chef.region)].filter(Boolean).join(" · ");

  return (
    <>
      <AppHeader />
      <main className="mx-auto flex max-w-md flex-col gap-6 px-4 py-5">
        <div aria-hidden="true" className="aspect-[4/3] rounded-3xl bg-cocoa" />

        <section>
          <h1 className="text-3xl font-extrabold">
            {chef.display_name}
            {age !== null && <span className="ms-2 text-xl font-normal text-ink/60">{age}</span>}
          </h1>
          <p className="mt-1 text-ink/70">{line}</p>
          {chef.kosher && (
            <span className="mt-3 inline-block rounded-full bg-white px-3 py-1 text-sm ring-1 ring-ink/10">
              {KOSHER_LABELS[chef.kosher]}
            </span>
          )}
        </section>

        {chef.bio && (
          <Section title={chef.category === "catering" ? "קצת עלינו" : "קצת עליי"}>
            <p className="leading-relaxed">{chef.bio}</p>
          </Section>
        )}

        {chef.guests_min !== null && chef.guests_max !== null && (
          <Section title="מתאים לאירועים של">
            <p>
              {chef.guests_min}–{chef.guests_max} אורחים
            </p>
          </Section>
        )}

        {chef.food_tags.length > 0 && (
          <Section title="סוגי ארוחות">
            <Tags ids={chef.food_tags} />
          </Section>
        )}

        {chef.occasions.length > 0 && (
          <Section title="מתאים במיוחד ל">
            <Tags ids={chef.occasions} />
          </Section>
        )}

        {chef.catering_services.length > 0 && (
          <Section title="מה אנחנו מביאים איתנו">
            <Tags ids={chef.catering_services} />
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

        <p className="rounded-2xl bg-white p-4 text-center text-sm text-ink/70 ring-1 ring-ink/5">
          כפתורי יצירת קשר, גלריה ויומן זמינות יתווספו בשלב 4.
        </p>
      </main>
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}

function Tags({ ids }: { ids: string[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {ids.map((id) => (
        <li key={id} className="rounded-full bg-white px-3 py-1 text-sm ring-1 ring-ink/10">
          {optionLabel(id)}
        </li>
      ))}
    </ul>
  );
}
