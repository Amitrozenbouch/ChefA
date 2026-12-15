"use client";

import { CATEGORY_LABELS, KOSHER_LABELS, OPTION_GROUPS, optionLabel } from "@/lib/options";
import type { ChefCategory, KosherLevel } from "@/lib/types";
import { type ChefDraft, MIN_CHEF_AGE, isCuisine, isMeal } from "./draft";
import { Chip, Field, Group, StepTitle, inputClass } from "./ui";

export type StepProps = { draft: ChefDraft; set: (patch: Partial<ChefDraft>) => void };

function toggle<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

function isoDateYearsAgo(years: number) {
  const d = new Date();
  d.setFullYear(d.getFullYear() - years);
  return d.toISOString().slice(0, 10);
}

/* ── Step 1: let's meet ───────────────────────────────────── */
export function StepBasics({ draft, set }: StepProps) {
  const catering = draft.category === "catering";
  return (
    <div className="flex flex-col gap-[18px]">
      <StepTitle title="בוא נכיר" subtitle="הפרטים שיופיעו בכרטיס שלך בפיד." />

      <Group label="אני">
        <div className="flex gap-2">
          {(Object.keys(CATEGORY_LABELS) as ChefCategory[]).map((c) => (
            <Chip key={c} on={draft.category === c} onClick={() => set({ category: c })}>
              {CATEGORY_LABELS[c]}
            </Chip>
          ))}
        </div>
      </Group>

      <Field label={catering ? "שם העסק (כפי שיופיע בכרטיס)" : "שם (כפי שיופיע בכרטיס)"}>
        <input
          className={inputClass}
          value={draft.display_name}
          maxLength={60}
          autoComplete={catering ? "organization" : "given-name"}
          placeholder={catering ? "לדוגמה: קייטרינג הגליל" : "לדוגמה: עמית"}
          onChange={(e) => set({ display_name: e.target.value })}
        />
      </Field>

      {!catering && (
        <Field label="תאריך לידה" hint="בכרטיס יוצג רק הגיל">
          <input
            type="date"
            className={inputClass}
            value={draft.birth_date}
            min="1925-01-01"
            max={isoDateYearsAgo(MIN_CHEF_AGE)}
            onChange={(e) => set({ birth_date: e.target.value })}
          />
        </Field>
      )}

      <Group label="אזור פעילות">
        <div className="flex flex-wrap gap-2">
          {OPTION_GROUPS.region.map((id) => (
            <Chip key={id} on={draft.region === id} onClick={() => set({ region: id })}>
              {optionLabel(id)}
            </Chip>
          ))}
        </div>
      </Group>

      <Group label="כשרות" hint="רשות">
        <div className="flex flex-wrap gap-2">
          {(Object.keys(KOSHER_LABELS) as KosherLevel[]).map((k) => (
            <Chip key={k} on={draft.kosher === k} onClick={() => set({ kosher: draft.kosher === k ? "" : k })}>
              {KOSHER_LABELS[k]}
            </Chip>
          ))}
        </div>
      </Group>
    </div>
  );
}

/* ── Step 3: what do you cook ─────────────────────────────── */
export function StepFood({ draft, set }: StepProps) {
  const catering = draft.category === "catering";
  const meals = draft.food_tags.filter(isMeal);
  const cuisines = draft.food_tags.filter(isCuisine);
  const flex = draft.menu_flexibility ?? 0;

  const guests = (key: "guests_min" | "guests_max", value: string) => {
    const n = parseInt(value.replace(/\D/g, ""), 10);
    const v = Number.isFinite(n) && n > 0 ? Math.min(n, 100000) : null;
    set(key === "guests_min" ? { guests_min: v } : { guests_max: v });
  };

  return (
    <div className="flex flex-col gap-5">
      <StepTitle title="מה אתה מבשל?" subtitle="אפשר לבחור כמה שרוצים." />

      <Group label="סוגי ארוחות">
        <div className="flex flex-wrap gap-2">
          {OPTION_GROUPS.meal.map((id) => (
            <Chip key={id} on={meals.includes(id)} onClick={() => set({ food_tags: toggle(draft.food_tags, id) })}>
              {optionLabel(id)}
            </Chip>
          ))}
        </div>
      </Group>

      <Group label="סוג מטבח" hint="רשות">
        <div className="flex flex-wrap gap-2">
          {OPTION_GROUPS.cuisine.map((id) => (
            <Chip key={id} on={cuisines.includes(id)} onClick={() => set({ food_tags: toggle(draft.food_tags, id) })}>
              {optionLabel(id)}
            </Chip>
          ))}
        </div>
      </Group>

      <Group label="מתאים במיוחד ל" hint="רשות">
        <div className="flex flex-wrap gap-2">
          {OPTION_GROUPS.occasion.map((id) => (
            <Chip key={id} on={draft.occasions.includes(id)} onClick={() => set({ occasions: toggle(draft.occasions, id) })}>
              {optionLabel(id)}
            </Chip>
          ))}
        </div>
      </Group>

      <Group label="כמה אתה פתוח לשינויים בתפריט?" hint="רשות">
        <div className="flex gap-1.5">
          {[1, 2, 3, 4, 5].map((n) => (
            <Chip
              key={n}
              on={flex >= n}
              ariaLabel={`${n} מתוך 5`}
              className="flex-1 px-0"
              onClick={() => set({ menu_flexibility: draft.menu_flexibility === n ? null : n })}
            >
              {n}
            </Chip>
          ))}
        </div>
        <div className="flex justify-between text-xs font-normal text-ink/60">
          <span>תפריט קבוע</span>
          <span>גמיש לגמרי</span>
        </div>
      </Group>

      {catering && (
        <div className="flex flex-col gap-4 rounded-2xl bg-cream p-3.5">
          <Group label="כמה אורחים אתם מקבלים?" hint="רשות">
            <div className="flex items-center gap-2">
              <input
                className={inputClass}
                inputMode="numeric"
                aria-label="מינימום אורחים"
                placeholder="מינימום"
                value={draft.guests_min ?? ""}
                onChange={(e) => guests("guests_min", e.target.value)}
              />
              <span aria-hidden="true">–</span>
              <input
                className={inputClass}
                inputMode="numeric"
                aria-label="מקסימום אורחים"
                placeholder="מקסימום"
                value={draft.guests_max ?? ""}
                onChange={(e) => guests("guests_max", e.target.value)}
              />
            </div>
          </Group>
          <Group label="מה אתם מביאים איתכם?" hint="רשות">
            <div className="flex flex-wrap gap-2">
              {OPTION_GROUPS.catering_service.map((id) => (
                <Chip
                  key={id}
                  on={draft.catering_services.includes(id)}
                  onClick={() => set({ catering_services: toggle(draft.catering_services, id) })}
                >
                  {optionLabel(id)}
                </Chip>
              ))}
            </div>
          </Group>
        </div>
      )}
    </div>
  );
}

/* ── Step 4: about you (all optional) ─────────────────────── */
export function StepAbout({ draft, set }: StepProps) {
  const rows = draft.work_history.length > 0 ? draft.work_history : [{ place: "", role: "" }];
  const update = (i: number, patch: { place?: string; role?: string }) =>
    set({ work_history: rows.map((w, j) => (j === i ? { ...w, ...patch } : w)) });

  return (
    <div className="flex flex-col gap-[18px]">
      <StepTitle title="קצת עליך" subtitle="כל השלב הזה רשות. מה שלא תמלא פשוט לא יוצג בפרופיל." />

      <Field label="כמה מילים עליך" hint={draft.bio ? `${draft.bio.length}/2000` : undefined}>
        <textarea
          className={`${inputClass} resize-none`}
          rows={5}
          maxLength={2000}
          value={draft.bio}
          placeholder="מאיפה הגעת, מה אתה אוהב לבשל, מה הסגנון שלך"
          onChange={(e) => set({ bio: e.target.value })}
        />
      </Field>

      <Group label="איפה עבדת">
        <div className="flex flex-col gap-2">
          {rows.map((w, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                className={inputClass}
                placeholder="מקום"
                aria-label="מקום עבודה"
                maxLength={80}
                value={w.place}
                onChange={(e) => update(i, { place: e.target.value })}
              />
              <input
                className={inputClass}
                placeholder="תפקיד"
                aria-label="תפקיד"
                maxLength={60}
                value={w.role ?? ""}
                onChange={(e) => update(i, { role: e.target.value })}
              />
              {rows.length > 1 && (
                <button
                  type="button"
                  aria-label="הסרת מקום העבודה"
                  className="flex size-11 shrink-0 items-center justify-center rounded-xl text-ink/60 hover:bg-ink/5"
                  onClick={() => set({ work_history: rows.filter((_, j) => j !== i) })}
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              )}
            </div>
          ))}
        </div>
        {rows.length < 10 && (
          <button
            type="button"
            className="self-start py-2.5 text-sm font-bold text-brand"
            onClick={() => set({ work_history: [...rows, { place: "", role: "" }] })}
          >
            + הוספת מקום עבודה
          </button>
        )}
      </Group>
    </div>
  );
}

/* ── Step 5: contact ──────────────────────────────────────── */
export function StepContact({ draft, set }: StepProps) {
  return (
    <div className="flex flex-col gap-[18px]">
      <StepTitle title="איך יוצרים איתך קשר?" subtitle="לקוחות יפנו אליך ישירות. צריך לפחות דרך אחת." />
      <Field label="וואטסאפ">
        <input
          className={`${inputClass} text-end`}
          dir="ltr"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="050-0000000"
          value={draft.whatsapp}
          onChange={(e) => set({ whatsapp: e.target.value })}
        />
      </Field>
      <Field label="טלפון לשיחות" hint="אם שונה מהוואטסאפ">
        <input
          className={`${inputClass} text-end`}
          dir="ltr"
          type="tel"
          inputMode="tel"
          placeholder="050-0000000"
          value={draft.phone}
          onChange={(e) => set({ phone: e.target.value })}
        />
      </Field>
      <Field label="אינסטגרם" hint="רשות">
        <input
          className={`${inputClass} text-end`}
          dir="ltr"
          autoCapitalize="none"
          autoCorrect="off"
          placeholder="@username"
          value={draft.instagram}
          onChange={(e) => set({ instagram: e.target.value })}
        />
      </Field>
      <label className="flex items-start gap-3 rounded-2xl bg-cream p-3.5 text-sm">
        <input
          type="checkbox"
          checked={draft.messaging_consent}
          onChange={(e) => set({ messaging_consent: e.target.checked })}
          className="mt-0.5 size-5 shrink-0 accent-brand"
        />
        <span>
          אני מסכים/ה לקבל מ-Chefa הודעות מערכת בוואטסאפ או ב-SMS: אישור הפרופיל, הערות לתיקון, ושאלה קצרה אם פנייה הפכה
          לארוחה. בלי פרסומות. אפשר לבטל בכל רגע באזור האישי.
        </span>
      </label>
    </div>
  );
}

/* ── Step 6: usual availability ───────────────────────────── */
const DAYS = [
  ["א׳", "ראשון"],
  ["ב׳", "שני"],
  ["ג׳", "שלישי"],
  ["ד׳", "רביעי"],
  ["ה׳", "חמישי"],
  ["ו׳", "שישי"],
  ["ש׳", "שבת"],
];

export function StepDays({ draft, set }: StepProps) {
  return (
    <div className="flex flex-col gap-[18px]">
      <StepTitle
        title="מתי אתה בדרך כלל פנוי?"
        subtitle="זה יוצג כלוח זמינות בפרופיל. אחר כך אפשר לסמן ימים תפוסים ביומן."
      />
      <Group label="ימים פנויים">
        <div className="grid grid-cols-7 gap-1.5">
          {DAYS.map(([short, full], i) => (
            <Chip
              key={i}
              on={draft.usual_days.includes(i)}
              ariaLabel={`יום ${full}`}
              className="h-13 px-0"
              onClick={() => set({ usual_days: toggle(draft.usual_days, i) })}
            >
              {short}
            </Chip>
          ))}
        </div>
      </Group>
      <p className="rounded-2xl bg-cream p-3.5 text-sm leading-relaxed text-ink/80">
        אחרי השליחה, הפרופיל עובר אישור של צוות Chefa ורק אז עולה לפיד.
      </p>
    </div>
  );
}
