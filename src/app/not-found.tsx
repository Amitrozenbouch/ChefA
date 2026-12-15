import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-2xl font-bold">הדף לא נמצא</h1>
      <p className="text-ink/70">ייתכן שהקישור שגוי, או שהפרופיל עוד לא אושר.</p>
      <Link href="/" className="rounded-full bg-brand px-6 py-3 font-semibold text-white">
        חזרה לפיד
      </Link>
    </main>
  );
}
