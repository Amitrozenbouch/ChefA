"use client";

import { useId, useState } from "react";
import { OPTION_GROUPS, optionLabel } from "@/lib/options";
import {
  type ChefDraft,
  MAX_CUSTOM_MEALS,
  MAX_CUSTOM_MEAL_LENGTH,
  MIN_BIO_LENGTH,
  birthYearOptions,
  isCuisine,
  isMeal,
} from "./draft";
import { Field, Group, Hint, StepTitle, inputClass } from "./ui";

export type StepProps = { draft: ChefDraft; set: (patch: Partial<ChefDraft>) => void };

function toggle<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

const selectClass = `${inputClass} cursor-pointer`;

function CheckMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12l5 5 9-10" />
    </svg>
  );
}

function Box({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`flex size-5 shrink-0 items-center justify-center rounded-[5px] text-white ${
        on ? "border border-brand bg-brand" : "border-[1.5px] border-ink/40 bg-white"
      }`}
    >
      {on && <CheckMark />}
    </span>
  );
}

/* ── Step 1: who you are ──────────────────────────────────── */
export function StepBasics({ draft, set }: StepProps) {
  const catering = draft.category === "catering";
  const [samePhone, setSamePhone] = useState(!draft.phone);
  const years = birthYearOptions();

  const cards: { id: ChefDraft["category"]; title: string; sub: string }[] = [
    { id: "private_chef", title: "שף פרטי", sub: "מבשל אצל הלקוח" },
    { id: "catering", title: "קייטרינג", sub: "אירועים ומגשי אוכל" },
  ];

  return (
    <div className="flex flex-col gap-[18px]">
      <StepTitle title="בוא נכיר" subtitle="3 שלבים קצרים, בערך 3 דקות. אפשר לעצור ולחזור." />

      <Group label="אני">
        <div className="grid grid-cols-2 gap-2.5">
          {cards.map((c) => {
            const on = draft.category === c.id;
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={on}
                onClick={() => set({ category: c.id })}
                className={`flex min-h-23 flex-col items-start justify-center gap-1 rounded-2xl p-3.5 text-start ${
                  on ? "border-2 border-brand bg-brand/10" : "border border-ink/20 bg-white"
                }`}
              >
                <span className="text-[17px] font-bold">{c.title}</span>
                <span className="text-xs font-normal text-ink/70">{c.sub}</span>
              </button>
            );
          })}
        </div>
      </Group>

      <Field label={catering ? "שם העסק (כפי שיופיע בכרטיס)" : "השם שלך (כפי שיופיע בכרטיס)"}>
        <input
          className={inputClass}
          value={draft.display_name}
          maxLength={60}
          autoComplete={catering ? "organization" : "given-name"}
          placeholder={catering ? "לדוגמה: קייטרינג הגליל" : "לדוגמה: עמית"}
          onChange={(e) => set({ display_name: e.target.value })}
        />
      </Field>

      <div className="flex gap-2.5">
        {!catering && (
          <div className="flex-1">
            <Field label="שנת לידה" hint="בכרטיס יוצג הגיל">
              <select
                className={selectClass}
                value={draft.birth_year ?? ""}
                onChange={(e) => set({ birth_year: e.target.value ? Number(e.target.value) : null })}
              >
                <option value="">בחר שנה</option>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        )}
        <div className="flex-1">
          <Field label="אזור">
            <select className={selectClass} value={draft.region} onChange={(e) => set({ region: e.target.value })}>
              <option value="">בחר אזור</option>
              {OPTION_GROUPS.region.map((id) => (
                <option key={id} value={id}>
                  {optionLabel(id)}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </div>

      <Field label="וואטסאפ" hint="ככה לקוחות יפנו אליך">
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

      <label className="-mt-2 flex min-h-11 items-center gap-2.5 text-[15px] font-medium">
        <input
          type="checkbox"
          checked={samePhone}
          onChange={(e) => {
            setSamePhone(e.target.checked);
            if (e.target.checked) set({ phone: "" });
          }}
          className="size-5 shrink-0 accent-brand"
        />
        זה גם המספר לשיחות טלפון
      </label>
      {!samePhone && (
        <Field label="טלפון לשיחות">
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
      )}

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

/* ── A dropdown with checkboxes; the picked items show below it as removable tags ── */
function MultiSelect({
  label,
  hint,
  placeholder,
  options,
  selected,
  onToggle,
  open,
  onOpenChange,
  custom,
}: {
  label: string;
  hint?: string;
  placeholder: string;
  options: { id: string; label: string }[];
  selected: string[];
  onToggle: (id: string) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Lets the chef type an option of their own. */
  custom?: { values: string[]; onChange: (values: string[]) => void };
}) {
  const listId = useId();
  const [text, setText] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const picked = options.filter((o) => selected.includes(o.id));
  const total = picked.length + (custom?.values.length ?? 0);

  const addCustom = () => {
    if (!custom) return;
    const value = text.replace(/\s+/g, " ").trim().slice(0, MAX_CUSTOM_MEAL_LENGTH);
    if (value.length < 2) return setNote("כתבו לפחות 2 אותיות");
    if (custom.values.length >= MAX_CUSTOM_MEALS) return setNote(`אפשר להוסיף עד ${MAX_CUSTOM_MEALS}`);
    const listed = options.find((o) => o.label === value);
    if (listed) {
      if (!selected.includes(listed.id)) onToggle(listed.id);
    } else if (!custom.values.includes(value)) {
      custom.onChange([...custom.values, value]);
    }
    setText("");
    setNote(null);
  };

  return (
    <div className="flex flex-col gap-1.5 text-sm font-medium">
      <span>
        {label} {hint && <Hint>{hint}</Hint>}
      </span>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => onOpenChange(!open)}
        className={`flex min-h-12 w-full items-center justify-between rounded-xl bg-white px-3.5 text-base font-normal ${
          open ? "border-2 border-brand" : "border border-ink/20"
        }`}
      >
        <span className={total ? "text-ink" : "text-ink/50"}>{total ? `נבחרו ${total}` : placeholder}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className={`size-[18px] text-ink/60 transition-transform ${open ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div id={listId} className="rounded-xl border border-ink/20 bg-white py-1">
          {options.map((o) => {
            const on = selected.includes(o.id);
            return (
              <button
                key={o.id}
                type="button"
                role="checkbox"
                aria-checked={on}
                onClick={() => onToggle(o.id)}
                className="flex min-h-11 w-full items-center gap-2.5 px-3.5 text-start text-[15px] font-normal"
              >
                <Box on={on} />
                {o.label}
              </button>
            );
          })}
          {custom?.values.map((v) => (
            <button
              key={`custom-${v}`}
              type="button"
              role="checkbox"
              aria-checked
              onClick={() => custom.onChange(custom.values.filter((x) => x !== v))}
              className="flex min-h-11 w-full items-center gap-2.5 px-3.5 text-start text-[15px] font-normal"
            >
              <Box on />
              {v}
            </button>
          ))}
          {custom && (
            <div className="mt-1 flex flex-col gap-1 border-t border-ink/5 px-2.5 pt-2 pb-1.5">
              <div className="flex gap-2">
                <input
                  className={`${inputClass} min-h-11 py-2 text-[15px]`}
                  value={text}
                  maxLength={MAX_CUSTOM_MEAL_LENGTH}
                  placeholder="משהו אחר? כתבו כאן"
                  aria-label={`${label}: הוספה בכתיבה חופשית`}
                  onChange={(e) => {
                    setText(e.target.value);
                    setNote(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addCustom();
                    }
                  }}
                />
                <button type="button" onClick={addCustom} className="min-h-11 shrink-0 rounded-xl bg-ink px-3.5 text-sm font-bold text-white">
                  הוספה
                </button>
              </div>
              {note && <span className="text-xs font-normal text-brand">{note}</span>}
            </div>
          )}
        </div>
      )}

      {total > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {picked.map((o) => (
            <Tag key={o.id} label={o.label} onRemove={() => onToggle(o.id)} />
          ))}
          {custom?.values.map((v) => (
            <Tag key={`custom-${v}`} label={v} onRemove={() => custom.onChange(custom.values.filter((x) => x !== v))} />
          ))}
        </ul>
      )}
    </div>
  );
}

function Tag({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`הסרת ${label}`}
        className="flex min-h-8 items-center gap-1 rounded-full bg-brand/10 px-2.5 text-[13px] font-medium text-brand"
      >
        {label}
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-3" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </li>
  );
}

/* ── Step 3: what do you cook ─────────────────────────────── */
export function StepFood({ draft, set }: StepProps) {
  const catering = draft.category === "catering";
  const [open, setOpen] = useState<"meal" | "cuisine" | null>(null);
  const meals = draft.food_tags.filter(isMeal);
  const cuisines = draft.food_tags.filter(isCuisine);
  const asOptions = (ids: string[]) => ids.map((id) => ({ id, label: optionLabel(id) }));
  const flip = (id: string) => set({ food_tags: toggle(draft.food_tags, id) });

  const guests = (key: "guests_min" | "guests_max", value: string) => {
    const n = parseInt(value.replace(/\D/g, ""), 10);
    const v = Number.isFinite(n) && n > 0 ? Math.min(n, 100000) : null;
    set(key === "guests_min" ? { guests_min: v } : { guests_max: v });
  };

  return (
    <div className="flex flex-col gap-5">
      <StepTitle title={catering ? "מה אתם מבשלים?" : "מה אתה מבשל?"} subtitle="אפשר לבחור כמה שרוצים בכל רשימה." />

      <MultiSelect
        label="סוגי ארוחות"
        placeholder="בחרו סוגי ארוחות"
        options={asOptions(OPTION_GROUPS.meal)}
        selected={meals}
        onToggle={flip}
        open={open === "meal"}
        onOpenChange={(o) => setOpen(o ? "meal" : null)}
        custom={{ values: draft.custom_meals, onChange: (custom_meals) => set({ custom_meals }) }}
      />

      <MultiSelect
        label="סוג מטבח"
        hint="רשות"
        placeholder="בחרו סוג מטבח"
        options={asOptions(OPTION_GROUPS.cuisine)}
        selected={cuisines}
        onToggle={flip}
        open={open === "cuisine"}
        onOpenChange={(o) => setOpen(o ? "cuisine" : null)}
        custom={{ values: draft.custom_cuisines, onChange: (custom_cuisines) => set({ custom_cuisines }) }}
      />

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
            <div className="flex flex-col">
              {OPTION_GROUPS.catering_service.map((id) => (
                <label key={id} className="flex min-h-10 items-center gap-2.5 text-[15px] font-normal">
                  <input
                    type="checkbox"
                    checked={draft.catering_services.includes(id)}
                    onChange={() => set({ catering_services: toggle(draft.catering_services, id) })}
                    className="size-5 shrink-0 accent-brand"
                  />
                  {optionLabel(id)}
                </label>
              ))}
            </div>
          </Group>
        </div>
      )}
    </div>
  );
}

/* ── About you and Instagram (required), work places (optional): shown in the last step ── */
export function ProfileExtras({ draft, set }: StepProps) {
  const catering = draft.category === "catering";
  const [workOpen, setWorkOpen] = useState(draft.work_history.some((w) => w.place.trim()));
  const bioLength = draft.bio.trim().length;

  const rows = draft.work_history.length > 0 ? draft.work_history : [{ place: "", role: "" }];
  const update = (i: number, patch: { place?: string; role?: string }) =>
    set({ work_history: rows.map((w, j) => (j === i ? { ...w, ...patch } : w)) });

  return (
    <div className="flex flex-col gap-[18px]">
      <div className="flex flex-col gap-1.5">
        <Field label={catering ? "כמה מילים עליכם" : "כמה מילים עליך"} hint={`${bioLength}/2000`}>
          <textarea
            className={`${inputClass} resize-none`}
            rows={5}
            maxLength={2000}
            value={draft.bio}
            placeholder={
              catering
                ? "מי אתם, איך התחלתם, במה אתם הכי טובים ומה מיוחד אצלכם"
                : "מאיפה הגעת, איך התחלת לבשל, מה הסגנון שלך ומה המנה שהכי מזוהה איתך"
            }
            onChange={(e) => set({ bio: e.target.value })}
          />
        </Field>
        <p className="rounded-xl bg-cream px-3 py-2.5 text-[13px] leading-relaxed text-ink/80">
          {bioLength < MIN_BIO_LENGTH
            ? `שווה להשקיע כאן: זה הדבר הראשון שלקוחות קוראים, ופרופיל עם סיפור אישי מקבל יותר פניות. לפחות ${MIN_BIO_LENGTH} תווים.`
            : "מעולה. עוד משפט על מה שמייחד אותך יכול לעשות את ההבדל."}
        </p>
      </div>

      <Field label="אינסטגרם" hint="מומלץ מאוד · לקוחות רוצים לראות עוד מהעבודות שלך">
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

      <div className="flex flex-col gap-2.5">
        {workOpen ? (
          <Group label="איפה עבדת" hint="רשות">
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
        ) : (
          <AddCard title="איפה עבדתי" sub="רשות · מסעדות ומטבחים שבישלת בהם" onClick={() => setWorkOpen(true)} />
        )}
      </div>
    </div>
  );
}

function AddCard({ title, sub, onClick }: { title: string; sub: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-16 items-center gap-3 rounded-2xl border border-dashed border-ink/30 bg-white px-3.5 text-start"
    >
      <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand">
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </span>
      <span className="flex flex-col">
        <span className="text-[15px] font-bold">{title}</span>
        <span className="text-xs font-normal text-ink/70">{sub}</span>
      </span>
    </button>
  );
}
