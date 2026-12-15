"use client";
/* eslint-disable @next/next/no-img-element -- storage photos are already resized on upload */

import { type ChangeEvent, type ReactNode, useRef, useState } from "react";
import { MAX_GALLERY_PHOTOS } from "@/lib/photos";
import type { PhotoKind } from "@/lib/types";
import { Hint, PlusIcon, StepTitle } from "./ui";

export interface WizardPhoto {
  id: string;
  storage_path: string;
  kind: PhotoKind;
  position: number;
  url: string;
  uploading?: boolean;
  /** The admin flagged this photo; the chef should replace or remove it. */
  flagged?: boolean;
  /** Already approved and shown on the live profile. */
  live?: boolean;
}

type Props = {
  photos: WizardPhoto[];
  catering: boolean;
  onFiles: (kind: PhotoKind, files: File[]) => void;
  onRemove: (photo: WizardPhoto) => void;
};

/* ── Step 2: photos ───────────────────────────────────────── */
export function PhotosStep({ photos, catering, onFiles, onRemove }: Props) {
  const [sheetFor, setSheetFor] = useState<PhotoKind | null>(null);
  const libraryInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);

  const main = photos.find((p) => p.kind === "main");
  const menu = photos.find((p) => p.kind === "menu");
  const gallery = photos.filter((p) => p.kind === "gallery").sort((a, b) => a.position - b.position);

  const choose = (source: "library" | "camera") => {
    (source === "library" ? libraryInput : cameraInput).current?.click();
  };

  const picked = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (sheetFor && files.length > 0) onFiles(sheetFor, files);
    setSheetFor(null);
  };

  return (
    <div className="flex flex-col gap-[18px]">
      <StepTitle title="התמונות שלך" subtitle="התמונה הראשית היא מה שהלקוח רואה ראשון בפיד. כדאי לבחור את הכי טובה." />

      {main ? (
        <div className="relative h-72 overflow-hidden rounded-[20px] bg-espresso">
          {main.url && <img src={main.url} alt="התמונה הראשית" className="size-full object-cover" />}
          {main.flagged && (
            <span className="absolute inset-x-0 top-0 bg-brand py-1 text-center text-sm font-bold text-white">
              הצוות ביקש להחליף את התמונה הזו
            </span>
          )}
          {main.uploading && <Uploading />}
          {!main.uploading && (
            <div className="absolute inset-x-0 bottom-0 flex justify-end gap-2 bg-linear-to-t from-ink/70 to-ink/0 p-3 pt-8">
              <button
                type="button"
                onClick={() => setSheetFor("main")}
                className="min-h-11 rounded-full bg-white px-4 text-sm font-bold text-ink"
              >
                החלפה
              </button>
            </div>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setSheetFor("main")}
          className="flex h-72 flex-col items-center justify-center gap-2 rounded-[20px] border-2 border-dashed border-ink/30 bg-cream/60 text-base font-bold"
        >
          <PlusIcon className="size-8" />
          העלאת תמונה ראשית
          <span className="text-sm font-normal text-ink/70">מהגלריה בטלפון או בצילום עכשיו</span>
        </button>
      )}

      <div className="flex flex-col gap-1.5">
        <p className="text-sm font-medium">
          גלריה <Hint>עד {MAX_GALLERY_PHOTOS} תמונות של מנות ואירועים</Hint>
        </p>
        <div className="grid grid-cols-4 gap-2">
          {gallery.map((p) => (
            <Thumb key={p.id} photo={p} label="תמונה מהגלריה" onRemove={() => onRemove(p)} />
          ))}
          {gallery.length < MAX_GALLERY_PHOTOS && (
            <button
              type="button"
              aria-label="הוספת תמונות לגלריה"
              onClick={() => setSheetFor("gallery")}
              className="flex aspect-square items-center justify-center rounded-xl border-[1.5px] border-dashed border-ink/30 bg-cream/60 text-ink/70"
            >
              <PlusIcon />
            </button>
          )}
        </div>
      </div>

      {catering && (
        <div className="flex flex-col gap-2 rounded-2xl bg-cream p-3.5">
          <p className="text-sm font-medium">
            תמונת התפריט <Hint>תופיע לצד שאר התמונות בפרופיל</Hint>
          </p>
          {menu ? (
            <div className="w-28">
              <Thumb photo={menu} label="תמונת התפריט" onRemove={() => onRemove(menu)} />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setSheetFor("menu")}
              className="flex min-h-18 items-center justify-center gap-2.5 rounded-xl border-[1.5px] border-dashed border-ink/30 bg-white text-[15px] font-bold"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[22px]" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                <rect x="5" y="3" width="14" height="18" rx="2" />
                <path d="M9 8h6M9 12h6M9 16h4" />
              </svg>
              העלאת תמונת התפריט
            </button>
          )}
        </div>
      )}

      <p className="text-[13px] leading-normal text-ink/70">
        אפשר להעלות רק תמונות מהטלפון שלך, מהגלריה או מהמצלמה. כל תמונה עוברת אישור לפני שהיא עולה לפרופיל.
      </p>

      <input
        ref={libraryInput}
        type="file"
        accept="image/*,.heic,.heif"
        multiple={sheetFor === "gallery"}
        className="hidden"
        onChange={picked}
      />
      <input ref={cameraInput} type="file" accept="image/*" capture="environment" className="hidden" onChange={picked} />

      {sheetFor && (
        <div
          className="fixed inset-0 z-30 flex flex-col justify-end bg-ink/50"
          onClick={(e) => e.target === e.currentTarget && setSheetFor(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="בחירת תמונה"
            className="mx-auto flex w-full max-w-md flex-col gap-2 rounded-t-3xl bg-white px-4 pt-3 pb-[max(2rem,env(safe-area-inset-bottom))]"
          >
            <div aria-hidden="true" className="mb-2 h-1 w-10 self-center rounded-full bg-ink/20" />
            <SheetButton onClick={() => choose("library")}>
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[22px]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="16" rx="3" />
                <path d="M3 16l5-5 4 4 3-3 6 6" />
              </svg>
              בחירה מהגלריה
            </SheetButton>
            <SheetButton onClick={() => choose("camera")}>
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[22px]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round">
                <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
                <circle cx="12" cy="13" r="3.5" />
              </svg>
              צילום עכשיו
            </SheetButton>
            <button type="button" onClick={() => setSheetFor(null)} className="min-h-13 text-base font-bold text-ink/70">
              ביטול
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function SheetButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-14 items-center gap-3 rounded-2xl bg-cream px-4 text-base font-medium text-ink"
    >
      {children}
    </button>
  );
}

function Thumb({ photo, label, onRemove }: { photo: WizardPhoto; label: string; onRemove: () => void }) {
  return (
    <div className="relative aspect-square overflow-hidden rounded-xl bg-espresso">
      {photo.url && <img src={photo.url} alt={label} className="size-full object-cover" />}
      {photo.flagged && (
        <span className="absolute inset-x-0 bottom-0 bg-brand py-0.5 text-center text-xs font-bold text-white">לתיקון</span>
      )}
      {photo.uploading ? (
        <Uploading />
      ) : (
        <button
          type="button"
          aria-label={`הסרת ${label}`}
          onClick={onRemove}
          className="absolute end-1 top-1 flex size-8 items-center justify-center rounded-full bg-ink/70 text-white"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      )}
    </div>
  );
}

function Uploading() {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-ink/50" role="status" aria-label="מעלה תמונה">
      <div className="size-7 animate-spin rounded-full border-[3px] border-white/40 border-t-white" />
    </div>
  );
}
