import Image from "next/image";
import Link from "next/link";
import { ForwardIcon } from "@/components/icons";

/**
 * Opening screen, shown once on the first visit (design L1): a tilted wall of the chefs' food, the promise, and a choice –
 * private chef, catering, or just look at everyone. No login, no sign-up.
 */
export function Intro({ photos }: { photos: string[] }) {
  // Three tilted columns of four tiles; real photos where there are, dark tiles otherwise.
  const tiles = Array.from({ length: 12 }, (_, i) => photos.length ? photos[i % photos.length] : null);
  const columns = [tiles.slice(0, 4), tiles.slice(4, 8), tiles.slice(8, 12)];

  return (
    <main data-dark-page className="mx-auto flex min-h-dvh max-w-md flex-col overflow-hidden bg-espresso text-white">
      <div aria-hidden="true" className="relative h-[56dvh] max-h-[470px] shrink-0 overflow-hidden">
        <div className="absolute -inset-x-8 -inset-y-10 flex -rotate-[8deg] gap-2.5">
          {columns.map((col, c) => (
            <div key={c} className={`flex flex-1 flex-col gap-2.5 ${c === 1 ? "-mt-14" : c === 2 ? "-mt-5" : ""}`}>
              {col.map((url, i) => (
                <div key={i} className={`relative h-[150px] shrink-0 overflow-hidden rounded-[22px] ${(i + c) % 2 ? "bg-cocoa" : "bg-white/5"}`}>
                  {url && <Image src={url} alt="" fill sizes="140px" className="object-cover" />}
                </div>
              ))}
            </div>
          ))}
        </div>
        <div className="absolute inset-0 bg-gradient-to-b from-transparent from-45% to-espresso to-95%" />
        <div className="absolute inset-x-0 top-11 flex justify-center">
          <span className="rounded-full bg-espresso/80 px-4 py-1.5 text-[28px] font-extrabold tracking-tight">
            Chef<span className="text-brand-light">a</span>
          </span>
        </div>
      </div>

      <section className="relative -mt-10 flex flex-1 flex-col gap-3.5 px-6 pb-8">
        <h1 className="text-[36px] leading-[1.12] font-extrabold tracking-tight">
          השף הבא שלכם,
          <br />
          במרחק גלילה.
        </h1>
        <p className="text-[15.5px] leading-relaxed text-mist">שפים פרטיים וחברות קייטרינג, עם תמונות אמיתיות ופנייה ישירה. בלי הרשמה.</p>
        <div className="flex flex-col gap-2.5 pt-2">
          <Link
            href="/start?type=private_chef"
            className="flex min-h-[58px] items-center justify-between rounded-full bg-gradient-to-br from-brand-dark to-brand px-5.5 text-[16.5px] font-extrabold"
          >
            שף פרטי לארוחה בבית
            <ForwardIcon className="size-5" />
          </Link>
          <Link
            href="/start?type=catering"
            className="flex min-h-[58px] items-center justify-between rounded-full border-[1.5px] border-white/30 bg-white/8 px-5.5 text-[16.5px] font-extrabold"
          >
            קייטרינג לאירוע
            <ForwardIcon className="size-5" />
          </Link>
        </div>
        <div className="flex justify-between pt-1.5 text-sm font-bold">
          <Link href="/start" className="underline underline-offset-4">
            רק להציץ בכולם
          </Link>
          <Link href="/join" className="text-brand-light underline underline-offset-4">
            שף? מצטרפים בחינם
          </Link>
        </div>
        <LegalLinks />
      </section>
    </main>
  );
}

/** Privacy and terms, for the dark pages (the global footer is hidden there). */
export function LegalLinks() {
  return (
    <p className="mt-auto flex justify-center gap-4 pt-6 text-xs text-white/50">
      <Link href="/privacy">מדיניות פרטיות</Link>
      <span aria-hidden="true">·</span>
      <Link href="/terms">תנאי שימוש</Link>
    </p>
  );
}
