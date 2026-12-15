/* eslint-disable @next/next/no-img-element -- storage photos are already resized on upload */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CHEF_FIELDS } from "@/lib/chefFields";
import { STATUS_LABELS } from "@/lib/options";
import { photoUrl } from "@/lib/photos";
import type { Chef, ChefPhoto, ChefReview } from "@/lib/types";
import { reviewChef, setPhotoFlag } from "../../actions";
import { requireAdmin } from "../../guard";

export const metadata: Metadata = { title: "בדיקת פרופיל – Chefa", robots: { index: false } };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> };

const ERRORS: Record<string, string> = {
  notes: "כדי להחזיר לתיקון צריך לכתוב לשף מה לתקן.",
  stale: "הפרופיל כבר לא ממתין לאישור (אולי מישהו אחר כבר טיפל בו).",
  failed: "הפעולה נכשלה. נסו שוב.",
};

const KIND_LABELS = { main: "ראשית", gallery: "גלריה", menu: "תפריט" } as const;

/** One profile for review: every field (with the proposed changes, for an edit), the photos, and the history. */
export default async function AdminChefPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { error } = await searchParams;
  const { supabase } = await requireAdmin(`/admin/chefs/${id}`);

  const { data: chef } = await supabase.from("chefs").select("*").eq("id", id).maybeSingle<Chef>();
  if (!chef) notFound();

  const [{ data: photoRows }, { data: reviewRows }, { data: owner }] = await Promise.all([
    supabase.from("chef_photos").select("*").eq("chef_id", id).order("kind").order("position"),
    supabase.from("chef_reviews").select("*").eq("chef_id", id).order("created_at", { ascending: false }),
    chef.owner_id
      ? supabase.from("profiles").select("full_name, phone").eq("id", chef.owner_id).maybeSingle<{ full_name: string | null; phone: string | null }>()
      : Promise.resolve({ data: null }),
  ]);
  const photos = (photoRows ?? []) as ChefPhoto[];
  const reviews = (reviewRows ?? []) as ChefReview[];

  const isEdit = chef.status === "approved" && chef.edit_status === "pending";
  const inReview = chef.status === "pending" || isEdit;
  const proposed = isEdit && chef.edit ? ({ ...chef, ...chef.edit } as Chef) : null;

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-8 px-6 py-8">
      <Link href="/admin" className="text-sm font-semibold text-brand">
        → חזרה לתור
      </Link>

      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-extrabold">{proposed?.display_name ?? chef.display_name ?? "ללא שם"}</h1>
        <p className="text-ink/70">
          {isEdit ? "עריכה של פרופיל מאושר (הגרסה הנוכחית באוויר עד ההחלטה)" : `סטטוס: ${STATUS_LABELS[chef.status]}`}
          {owner?.full_name ? ` · חשבון: ${owner.full_name}` : ""}
          {chef.slug ? (
            <>
              {" · קישור: "}
              <bdi dir="ltr">/chef/{chef.slug}</bdi>
            </>
          ) : null}
        </p>
        {chef.status === "approved" && (
          <Link href={`/me/stats?chef=${chef.id}`} className="text-sm font-semibold text-brand">
            לנתוני החשיפה של השף
          </Link>
        )}
      </header>

      {error && ERRORS[error] && (
        <p role="alert" className="rounded-2xl bg-brand/10 p-4 font-medium text-brand">
          {ERRORS[error]}
        </p>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">פרטים</h2>
        <table className="w-full overflow-hidden rounded-2xl bg-white ring-1 ring-ink/5">
          <thead className="bg-ink/5">
            <tr>
              <th className="w-40 p-3 text-start">שדה</th>
              <th className="p-3 text-start">{proposed ? "עכשיו באוויר" : "ערך"}</th>
              {proposed && <th className="p-3 text-start">אחרי השינוי</th>}
            </tr>
          </thead>
          <tbody>
            {CHEF_FIELDS.map((f) => {
              const now = f.format(chef);
              const next = proposed ? f.format(proposed) : "";
              const changed = proposed && now !== next;
              if (!now && !next) return null;
              return (
                <tr key={f.key} className={`border-t border-ink/5 align-top ${changed ? "bg-brand/5" : ""}`}>
                  <td className="p-3 font-medium">{f.label}</td>
                  <td className="whitespace-pre-line p-3">{now || "—"}</td>
                  {proposed && <td className={`whitespace-pre-line p-3 ${changed ? "font-semibold" : ""}`}>{next || "—"}</td>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">תמונות ({photos.length})</h2>
        {photos.length === 0 && <p className="text-ink/70">אין תמונות.</p>}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {photos.map((p) => (
            <figure key={p.id} className="flex flex-col gap-2 rounded-2xl bg-white p-2 ring-1 ring-ink/5">
              <a href={photoUrl(p.storage_path)} target="_blank" rel="noreferrer" className="block aspect-square overflow-hidden rounded-xl bg-espresso">
                <img src={photoUrl(p.storage_path)} alt="" className="size-full object-cover" />
              </a>
              <figcaption className="text-sm">
                {KIND_LABELS[p.kind]} · {p.status === "approved" ? "באוויר" : p.status === "pending" ? "חדשה" : "סומנה לתיקון"}
              </figcaption>
              {inReview && p.status === "pending" && (
                <form action={setPhotoFlag} className="flex flex-col gap-1.5">
                  <input type="hidden" name="chef_id" value={chef.id} />
                  <input type="hidden" name="photo_id" value={p.id} />
                  <input type="hidden" name="flag" value="1" />
                  <input name="notes" placeholder="מה לא בסדר בתמונה?" className="rounded-lg border border-ink/20 px-2 py-1.5 text-sm" />
                  <button type="submit" className="rounded-lg bg-ink/5 py-1.5 text-sm font-semibold">
                    סימון לתיקון
                  </button>
                </form>
              )}
              {inReview && p.status === "changes_requested" && (
                <form action={setPhotoFlag}>
                  <input type="hidden" name="chef_id" value={chef.id} />
                  <input type="hidden" name="photo_id" value={p.id} />
                  <input type="hidden" name="flag" value="0" />
                  <button type="submit" className="w-full rounded-lg bg-ink/5 py-1.5 text-sm font-semibold">
                    ביטול הסימון
                  </button>
                </form>
              )}
            </figure>
          ))}
        </div>
      </section>

      {inReview ? (
        <section className="flex flex-col gap-3 rounded-2xl bg-white p-5 ring-1 ring-ink/5">
          <h2 className="text-xl font-bold">החלטה</h2>
          <form action={reviewChef} className="flex flex-col gap-3">
            <input type="hidden" name="chef_id" value={chef.id} />
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              הערות לשף (חובה כשמחזירים לתיקון)
              <textarea name="notes" rows={4} className="rounded-xl border border-ink/20 p-3 text-base" />
            </label>
            <p className="text-sm text-ink/70">
              באישור, כל התמונות החדשות עולות לאוויר חוץ מאלה שסומנו לתיקון.
              {isEdit ? " השינויים מחליפים את הגרסה שבאוויר." : ""}
            </p>
            <div className="flex gap-3">
              <button type="submit" name="decision" value="approved" className="rounded-full bg-brand px-6 py-3 font-semibold text-white">
                אישור והעלאה לאוויר
              </button>
              <button type="submit" name="decision" value="changes_requested" className="rounded-full px-6 py-3 font-semibold ring-1 ring-ink/20">
                החזרה לתיקון
              </button>
            </div>
          </form>
        </section>
      ) : (
        <p className="rounded-2xl bg-white p-5 text-ink/70 ring-1 ring-ink/5">הפרופיל לא ממתין להחלטה כרגע.</p>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">היסטוריה</h2>
        {reviews.length === 0 ? (
          <p className="text-ink/70">עוד לא היו החלטות.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {reviews.map((r) => (
              <li key={r.id} className="rounded-xl bg-white p-3 ring-1 ring-ink/5">
                <span className="font-semibold">{r.decision === "approved" ? "אושר" : r.photo_id ? "תמונה סומנה לתיקון" : "הוחזר לתיקון"}</span>
                <span className="text-sm text-ink/60"> · {new Date(r.created_at).toLocaleString("he-IL", { dateStyle: "short", timeStyle: "short" })}</span>
                {r.notes && <p className="mt-1 whitespace-pre-line">{r.notes}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
