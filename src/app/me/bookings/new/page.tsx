import type { Metadata } from "next";
import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { BookingForm } from "../BookingForm";
import { loadChef, NOTES } from "../load";

export const metadata: Metadata = { title: "הזמנה חדשה – Chefa", robots: { index: false } };

export default async function NewBookingPage({ searchParams }: { searchParams: Promise<{ client?: string; note?: string }> }) {
  const { client, note } = await searchParams;
  const { clients } = await loadChef("/me/bookings/new");

  return (
    <>
      <AppHeader />
      <main className="mx-auto flex max-w-md flex-col gap-5 px-4 py-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-extrabold">הזמנה חדשה</h1>
          <Link href="/me/bookings" className="text-sm font-semibold text-brand">
            לכל ההזמנות
          </Link>
        </div>
        {note && NOTES[note] && <p role="alert" className="text-sm font-medium text-brand">{NOTES[note]}</p>}
        <BookingForm clients={clients} clientId={clients.some((c) => c.id === client) ? client : undefined} />
      </main>
    </>
  );
}
