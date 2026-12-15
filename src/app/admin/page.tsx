import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { CATEGORY_LABELS, STATUS_LABELS } from "@/lib/options";
import type { ChefCategory, ListingStatus } from "@/lib/types";

export const metadata: Metadata = { title: "אדמין – Chefa", robots: { index: false } };

type QueueRow = {
  id: string;
  display_name: string | null;
  category: ChefCategory;
  status: ListingStatus;
  submitted_at: string | null;
};

/** Admin – skeleton (desktop first). Approve / send notes arrives in phase 3. */
export default async function AdminPage() {
  const { supabase, user, profile } = await getCurrentUser();
  if (!user) redirect("/login?next=/admin");
  if (profile?.role !== "admin") redirect("/");

  const { data } = await supabase
    .from("chefs")
    .select("id, display_name, category, status, submitted_at")
    .eq("status", "pending")
    .order("submitted_at", { ascending: true });

  const queue = (data ?? []) as QueueRow[];

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-6 px-6 py-8">
      <h1 className="text-3xl font-extrabold">תור אישורים</h1>
      {queue.length === 0 ? (
        <p className="rounded-2xl bg-white p-6 text-ink/70 ring-1 ring-ink/5">אין פרופילים שממתינים לאישור.</p>
      ) : (
        <table className="w-full overflow-hidden rounded-2xl bg-white text-start ring-1 ring-ink/5">
          <thead className="bg-ink/5">
            <tr>
              <th className="p-3 text-start">שם</th>
              <th className="p-3 text-start">סוג</th>
              <th className="p-3 text-start">סטטוס</th>
              <th className="p-3 text-start">נשלח</th>
            </tr>
          </thead>
          <tbody>
            {queue.map((row) => (
              <tr key={row.id} className="border-t border-ink/5">
                <td className="p-3">{row.display_name}</td>
                <td className="p-3">{CATEGORY_LABELS[row.category]}</td>
                <td className="p-3">{STATUS_LABELS[row.status]}</td>
                <td className="p-3">
                  {row.submitted_at ? new Date(row.submitted_at).toLocaleDateString("he-IL") : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
