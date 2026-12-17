import Link from "next/link";
import { HeartIcon, HomeIcon, UserIcon } from "@/components/icons";

type Tab = "feed" | "favorites" | "me";

/**
 * The floating pill at the bottom of the customer screens: feed, favorites, personal area.
 * A guest who taps favorites or the personal area lands on the login page – it never opens by itself.
 */
export function BottomNav({ active, loggedIn, tone = "dark" }: { active: Tab; loggedIn: boolean; tone?: "dark" | "light" }) {
  const items: { tab: Tab; href: string; label: string; icon: React.ReactNode }[] = [
    { tab: "feed", href: "/", label: "פיד", icon: <HomeIcon className="size-[21px]" /> },
    { tab: "favorites", href: loggedIn ? "/me/favorites" : "/login?next=/me/favorites", label: "מועדפים", icon: <HeartIcon className="size-[21px]" /> },
    { tab: "me", href: loggedIn ? "/me" : "/login?next=/me", label: "האזור שלי", icon: <UserIcon className="size-[21px]" /> },
  ];
  const dark = tone === "dark";

  return (
    <nav
      aria-label="ניווט ראשי"
      className={`fixed inset-x-5 bottom-5 z-40 mx-auto flex h-[62px] max-w-[408px] gap-1 rounded-full p-1.5 shadow-xl ${
        dark ? "border border-white/10 bg-espresso/90 backdrop-blur" : "bg-white/95 ring-1 ring-ink/10 backdrop-blur"
      }`}
    >
      {items.map((it) => {
        const on = it.tab === active;
        return (
          <Link
            key={it.tab}
            href={it.href}
            aria-label={it.label}
            aria-current={on ? "page" : undefined}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-full text-[13px] font-bold ${
              on ? (dark ? "bg-white/12 text-white" : "bg-sand text-ink") : dark ? "text-white/55" : "text-ink/55"
            }`}
          >
            {it.icon}
            {on && <span>{it.label}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
