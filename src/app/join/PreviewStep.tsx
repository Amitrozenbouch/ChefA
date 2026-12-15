"use client";
/* eslint-disable @next/next/no-img-element -- storage photos are already resized on upload */

import { useState } from "react";
import { COLLAGE_LABELS, COLLAGE_SIZE, PhotoCollage } from "@/components/PhotoCollage";
import { CATEGORY_LABELS, ageFromBirthDate, optionLabel } from "@/lib/options";
import type { CollageLayout } from "@/lib/types";
import type { ChefDraft } from "./draft";
import type { WizardPhoto } from "./PhotosStep";
import type { StepProps } from "./steps";
import { Group, Hint, StepTitle } from "./ui";

type Props = StepProps & {
  /** Main photo first, then the gallery in order. */
  photos: WizardPhoto[];
  onMove: (index: number, delta: -1 | 1) => void;
  onEdit: (step: number) => void;
};

type Section = {
  name: string;
  step: number;
  /** Optional sections can be removed here; removing clears them, since an empty section is never shown. */
  clear?: Partial<ChefDraft>;
  filled: boolean;
};

/* ── Step 7: preview ──────────────────────────────────────── */
export function PreviewStep({ draft, set, photos, onMove, onEdit }: Props) {
  const [removed, setRemoved] = useState<Record<string, Partial<ChefDraft>>>({});
  const catering = draft.category === "catering";
  const age = catering ? null : ageFromBirthDate(draft.birth_date || null);
  const urls = photos.map((p) => p.url);
  const inCollage = COLLAGE_SIZE[draft.collage_layout];

  const sections: Section[] = [
    { name: "פרטים בסיסיים", step: 1, filled: true },
    { name: "תמונות", step: 2, filled: photos.length > 0 },
    { name: "סוגי ארוחות", step: 3, filled: draft.food_tags.length > 0 },
    { name: "מתאים במיוחד ל", step: 3, clear: { occasions: [] }, filled: draft.occasions.length > 0 },
    { name: "פתיחות לשינויים", step: 3, clear: { menu_flexibility: null }, filled: draft.menu_flexibility !== null },
    ...(catering
      ? [
          {
            name: "מספר אורחים",
            step: 3,
            clear: { guests_min: null, guests_max: null },
            filled: draft.guests_min !== null || draft.guests_max !== null,
          },
          {
            name: "מה אנחנו מביאים",
            step: 3,
            clear: { catering_services: [] },
            filled: draft.catering_services.length > 0,
          },
        ]
      : []),
    { name: catering ? "קצת עלינו" : "קצת עליי", step: 4, clear: { bio: "" }, filled: draft.bio.trim() !== "" },
    {
      name: "איפה עבדתי",
      step: 4,
      clear: { work_history: [] },
      filled: draft.work_history.some((w) => w.place.trim()),
    },
    { name: "פרטי קשר", step: 5, filled: true },
    { name: "יומן זמינות", step: 6, clear: { usual_days: [] }, filled: draft.usual_days.length > 0 },
  ];

  const toggle = (s: Section) => {
    if (!s.clear) return;
    const snapshot = removed[s.name];
    if (snapshot) {
      set(snapshot);
      setRemoved(({ [s.name]: _, ...rest }) => rest);
    } else {
      const keep = Object.fromEntries(Object.keys(s.clear).map((k) => [k, draft[k as keyof ChefDraft]]));
      setRemoved((r) => ({ ...r, [s.name]: keep as Partial<ChefDraft> }));
      set(s.clear);
    }
  };

  const mealTags = draft.food_tags.slice(0, 3).map(optionLabel);

  return (
    <div className="flex flex-col gap-[22px]">
      <StepTitle title="ככה הפרופיל שלך ייראה" subtitle="אפשר לשנות את סדר התמונות, לערוך ולהוריד סעיפים לפני השליחה." />

      <Group label="הכרטיס שלך בפיד">
        <div className="relative h-[260px] overflow-hidden rounded-[20px] bg-espresso text-white">
          <PhotoCollage layout={draft.collage_layout} urls={urls} className="absolute inset-0" />
          <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-ink/90 to-ink/0 px-4 pt-10 pb-3.5">
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-extrabold">{draft.display_name}</span>
              {age !== null && <span className="text-xl">{age}</span>}
            </div>
            <div className="text-[13px] text-white/85">
              {[CATEGORY_LABELS[draft.category], optionLabel(draft.region)].filter(Boolean).join(" · ")}
            </div>
            {mealTags.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {mealTags.map((t) => (
                  <span key={t} className="rounded-full bg-white/15 px-2.5 py-1 text-xs font-medium">
                    {t}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </Group>

      <Group label="עיצוב הקולאז׳ בפיד">
        <div className="flex gap-2.5">
          {(Object.keys(COLLAGE_LABELS) as CollageLayout[]).map((layout) => (
            <button
              key={layout}
              type="button"
              aria-pressed={draft.collage_layout === layout}
              onClick={() => set({ collage_layout: layout })}
              className={`flex flex-1 flex-col items-center gap-1.5 rounded-xl bg-white p-1.5 ${
                draft.collage_layout === layout ? "border-2 border-brand" : "border border-ink/20"
              }`}
            >
              <PhotoCollage layout={layout} urls={urls} className="h-18 w-full overflow-hidden rounded-lg" />
              <span className="text-xs font-medium">{COLLAGE_LABELS[layout]}</span>
            </button>
          ))}
        </div>
      </Group>

      <Group label="סדר התמונות" hint="התמונות הראשונות נכנסות לקולאז׳">
        {photos.length < inCollage && (
          <p className="text-sm font-normal text-ink/70">
            כדאי להעלות לפחות {inCollage} תמונות כדי שהקולאז׳ יהיה מלא.{" "}
            <button type="button" className="font-bold text-brand" onClick={() => onEdit(2)}>
              להוספת תמונות
            </button>
          </p>
        )}
        <ol className="flex flex-col gap-2">
          {photos.map((p, i) => (
            <li key={p.id} className="flex items-center gap-2.5 rounded-2xl border border-ink/10 p-2">
              <div
                className={`relative size-13 shrink-0 overflow-hidden rounded-[10px] bg-espresso ${
                  i < inCollage ? "outline-3 outline-offset-2 outline-brand" : ""
                }`}
              >
                {p.url && <img src={p.url} alt="" className="size-full object-cover" />}
                <span className="absolute inset-0 flex items-center justify-center bg-ink/30 font-bold text-white">{i + 1}</span>
              </div>
              <div className="grow text-sm font-medium">
                {i === 0 ? "תמונה ראשית" : ""}
                {i === 0 && i < inCollage ? " · " : ""}
                {i < inCollage ? "בקולאז׳ בפיד" : ""}
              </div>
              <MoveButton label="להזיז למעלה" disabled={i === 0} onClick={() => onMove(i, -1)} path="M6 15l6-6 6 6" />
              <MoveButton label="להזיז למטה" disabled={i === photos.length - 1} onClick={() => onMove(i, 1)} path="M6 9l6 6 6-6" />
            </li>
          ))}
        </ol>
      </Group>

      <Group label="מה יופיע בפרופיל">
        <ul className="flex flex-col">
          {sections.map((s) => {
            const off = !!removed[s.name];
            return (
              <li key={s.name} className="flex items-center gap-2 border-b border-ink/5 py-1.5">
                <div className={`grow text-[15px] font-medium ${off ? "text-ink/50 line-through" : ""}`}>
                  {s.name}
                  {off ? " (הוסר)" : !s.filled ? <Hint> · לא מולא, לא יוצג</Hint> : null}
                </div>
                <button type="button" onClick={() => onEdit(s.step)} className="min-h-11 px-3 text-sm font-bold text-brand">
                  עריכה
                </button>
                {s.clear && (s.filled || off) && (
                  <button type="button" onClick={() => toggle(s)} className="min-h-11 px-3 text-sm font-medium text-ink/70">
                    {off ? "החזרה" : "הסרה"}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </Group>
    </div>
  );
}

function MoveButton({ label, disabled, onClick, path }: { label: string; disabled: boolean; onClick: () => void; path: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-11 shrink-0 items-center justify-center rounded-[10px] border border-ink/10 bg-white disabled:opacity-30"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <path d={path} />
      </svg>
    </button>
  );
}
