"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { toggleFavorite } from "@/app/me/favoriteActions";
import { GoogleLoginButton } from "@/app/login/GoogleLoginButton";
import { HeartIcon, WhatsappIcon } from "@/components/icons";
import { Sheet } from "@/components/Sheet";
import { track } from "@/lib/track";

type Props = {
  chefId: string;
  chefName: string;
  initialSaved: boolean;
  loggedIn: boolean;
  /** WhatsApp link for the "saved" screen, if the chef has WhatsApp. */
  whatsappUrl?: string | null;
  /** Count clicks (off on a profile preview). */
  counted?: boolean;
  /** "dark" sits on a photo (feed); "light" on the profile's bottom bar. */
  tone?: "dark" | "light";
};

/**
 * The heart. A guest who taps it gets a login panel (the login screen never pops up by itself) and comes back
 * with the chef saved: the address carries ?fav=<chef> through Google and this button finishes the save.
 * A new save shows "טעים לכם!" with a shortcut to WhatsApp.
 */
export function FavoriteButton({ chefId, chefName, initialSaved, loggedIn, whatsappUrl, counted = true, tone = "dark" }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [saved, setSaved] = useState(initialSaved);
  const [loginOpen, setLoginOpen] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const [pending, startTransition] = useTransition();
  const resumed = useRef(false);

  const save = (next: boolean) => {
    setSaved(next);
    startTransition(async () => {
      const result = await toggleFavorite(chefId, next);
      if (!result.ok) {
        setSaved(!next);
        if (result.login) setLoginOpen(true);
      } else if (next) {
        setCelebrate(true);
      }
    });
  };

  // Back from logging in with ?fav=<this chef>: finish the save, then clean the address.
  useEffect(() => {
    if (resumed.current || params.get("fav") !== chefId) return;
    resumed.current = true;
    const rest = new URLSearchParams(params);
    rest.delete("fav");
    router.replace(rest.size ? `${pathname}?${rest}` : pathname, { scroll: false });
    if (loggedIn && !initialSaved) save(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
  }, []);

  const click = () => (loggedIn ? save(!saved) : setLoginOpen(true));
  const back = (() => {
    const q = new URLSearchParams(params);
    q.set("fav", chefId);
    return `${pathname}?${q}`;
  })();

  const big = "size-16";
  const look =
    tone === "dark"
      ? saved
        ? "bg-white text-brand"
        : "border border-white/25 bg-espresso/70 text-white"
      : saved
        ? "bg-brand text-white"
        : "bg-white text-brand";

  return (
    <>
      <button
        type="button"
        onClick={click}
        disabled={pending}
        aria-pressed={saved}
        aria-label={saved ? `הסרת ${chefName} מהמועדפים` : `שמירת ${chefName} במועדפים`}
        className={`flex ${big} shrink-0 items-center justify-center rounded-full shadow-lg ${look}`}
      >
        <HeartIcon className="size-7" filled={saved} />
      </button>

      <Sheet open={loginOpen} onClose={() => setLoginOpen(false)} label="כניסה לשמירת מועדפים" tone="light">
        <span className="mt-1.5 flex size-16 items-center justify-center self-center rounded-full bg-gradient-to-br from-brand-dark to-brand text-white">
          <HeartIcon className="size-7" filled />
        </span>
        <h2 className="text-center text-2xl font-extrabold tracking-tight">שומרים לכם את השפים שאהבתם</h2>
        <p className="text-center leading-relaxed text-ink/70">כניסה של שנייה, והמועדפים מחכים לכם בכל מכשיר.</p>
        <GoogleLoginButton next={back} />
        <button type="button" onClick={() => setLoginOpen(false)} className="h-11 text-ink/70">
          אולי אחר כך
        </button>
      </Sheet>

      {celebrate && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-espresso/95 p-8 text-center text-white"
          role="dialog"
          aria-modal="true"
          aria-label="נשמר במועדפים"
        >
          <span className="flex size-[72px] items-center justify-center rounded-full border-4 border-ink bg-gradient-to-br from-brand-dark to-brand">
            <HeartIcon className="size-8" filled />
          </span>
          <p className="text-4xl font-extrabold tracking-tight text-brand-light">טעים לכם!</p>
          <p className="text-lg leading-relaxed text-white/85">
            {chefName} נשמר/ה במועדפים שלכם.
            {whatsappUrl && (
              <>
                <br />
                רוצים לבדוק תאריך?
              </>
            )}
          </p>
          <div className="flex w-full max-w-sm flex-col gap-3 pt-2">
            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => counted && track(chefId, "whatsapp")}
                className="flex h-14 items-center justify-center gap-2 rounded-full bg-gradient-to-br from-brand-dark to-brand text-base font-extrabold text-white"
              >
                <WhatsappIcon />
                הודעה בוואטסאפ
              </a>
            )}
            <button
              type="button"
              onClick={() => setCelebrate(false)}
              className="h-13 min-h-12 rounded-full border-[1.5px] border-white/35 font-bold"
            >
              להמשיך לגלול
            </button>
          </div>
        </div>
      )}
    </>
  );
}
