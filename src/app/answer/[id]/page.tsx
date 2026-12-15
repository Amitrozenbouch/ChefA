import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "נסגרה ארוחה? – Chefa", robots: { index: false } };

type Props = { params: Promise<{ id: string }> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Question = { name: string | null; date: string | null; count: string | null; reply: string | null };

/**
 * The chef's answer to "did a meal close?", from the link in the message. The message id is the key, so no login.
 * Answering is a button (POST), never the link itself: WhatsApp opens links to build previews.
 */
export default async function AnswerPage({ params }: Props) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const supabase = await createClient();
  const { data } = await supabase.rpc("get_meal_question", { p_message_id: id });
  const q = data as Question | null;
  if (!q) notFound();

  async function answer(formData: FormData) {
    "use server";
    const value = formData.get("answer") === "yes" ? "yes" : "no";
    const client = await createClient();
    await client.rpc("record_message_reply", { p_message_id: id, p_answer: value });
    redirect(`/answer/${id}`);
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 px-6 text-center">
      <p className="text-2xl font-extrabold">
        Chef<span className="text-brand">a</span>
      </p>
      {q.reply ? (
        <>
          <h1 className="text-2xl font-extrabold">תודה{q.name ? `, ${q.name}` : ""}!</h1>
          <p className="text-ink/70">{q.reply === "yes" ? "איזה כיף, בהצלחה בארוחה." : "תודה על העדכון. בהצלחה בפניות הבאות."}</p>
          <form action={answer} className="text-sm text-ink/60">
            טעית?{" "}
            <button type="submit" name="answer" value={q.reply === "yes" ? "no" : "yes"} className="font-semibold text-brand">
              לשנות ל{q.reply === "yes" ? "״לא״" : "״כן״"}
            </button>
          </form>
        </>
      ) : (
        <>
          <h1 className="text-2xl font-extrabold">נסגרה ארוחה?</h1>
          <p className="text-ink/70">
            {q.date && q.count ? `ב-${q.date} פנו אליך ${q.count} לקוחות דרך Chefa. ` : ""}
            האם לפחות אחת מהפניות הפכה לארוחה?
          </p>
          <form action={answer} className="flex gap-3">
            <button type="submit" name="answer" value="yes" className="min-h-12 flex-1 rounded-full bg-brand font-bold text-white">
              כן
            </button>
            <button type="submit" name="answer" value="no" className="min-h-12 flex-1 rounded-full font-bold ring-1 ring-ink/20">
              לא
            </button>
          </form>
          <p className="text-xs text-ink/60">התשובה עוזרת לנו לדעת אם Chefa באמת מביאה לך עבודה.</p>
        </>
      )}
      <Link href="/me/stats" className="text-sm font-semibold text-brand">
        לנתוני החשיפה שלך
      </Link>
    </main>
  );
}
