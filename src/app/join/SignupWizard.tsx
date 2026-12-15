"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { MAX_GALLERY_PHOTOS, PHOTO_BUCKET } from "@/lib/photos";
import type { PhotoKind } from "@/lib/types";
import { saveChefDraft, submitChefForReview } from "./actions";
import { type ChefDraft, validateStep } from "./draft";
import { PhotosStep, type WizardPhoto } from "./PhotosStep";
import { ImageError, prepareImage } from "./prepareImage";
import { PreviewStep } from "./PreviewStep";
import { StepAbout, StepBasics, StepContact, StepDays, StepFood } from "./steps";

const LAST_STEP = 7;

type Props = {
  userId: string;
  initialDraft: ChefDraft;
  initialChefId: string | null;
  initialPhotos: WizardPhoto[];
  initialStep: number;
  /** new = first signup · resubmit = the admin asked for changes · edit = changing an approved, live profile */
  mode: "new" | "resubmit" | "edit";
  /** The admin's notes from the last review, when changes were requested. */
  notes: string[];
};

/** The chef signup flow: 6 steps, a preview, and a "sent" screen. Saves a draft on every "continue". */
export function SignupWizard({ userId, initialDraft, initialChefId, initialPhotos, initialStep, mode, notes }: Props) {
  const supabase = useMemo(() => createClient(), []);
  const [step, setStep] = useState(initialStep);
  const [draft, setDraft] = useState(initialDraft);
  const [chefId, setChefId] = useState(initialChefId);
  const [photos, setPhotos] = useState(initialPhotos);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const firstRender = useRef(true);

  const set = (patch: Partial<ChefDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setError(null);
  };

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    window.scrollTo({ top: 0 });
  }, [step, done]);

  const hasMainPhoto = photos.some((p) => p.kind === "main" && !p.uploading);
  const uploading = photos.some((p) => p.uploading);
  const ordered = [
    ...photos.filter((p) => p.kind === "main"),
    ...photos.filter((p) => p.kind === "gallery").sort((a, b) => a.position - b.position),
  ];

  /* ── navigation ── */
  const goTo = (n: number) => {
    setError(null);
    setStep(n);
  };

  const next = async () => {
    if (busy) return;
    if (uploading) return setError("רגע, התמונות עוד עולות.");
    const problem = validateStep(step, draft, hasMainPhoto);
    if (problem) return setError(problem);

    setBusy(true);
    setError(null);
    try {
      if (step === LAST_STEP) {
        const result = await submitChefForReview(draft);
        if (!result.ok) return setError(result.error);
        setDone(true);
        return;
      }
      const result = await saveChefDraft(draft);
      if (!result.ok) return setError(result.error);
      setChefId(result.chefId);
      setStep(step + 1);
    } catch {
      setError("אין חיבור כרגע. בדקו את האינטרנט ונסו שוב.");
    } finally {
      setBusy(false);
    }
  };

  /* ── photos ── */
  const uploadOne = async (kind: PhotoKind, file: File, position: number, tempId: string) => {
    if (!chefId) throw new ImageError("צריך לשמור קודם את השלב הראשון.");
    const blob = await prepareImage(file);
    const preview = URL.createObjectURL(blob);
    setPhotos((ps) => ps.map((p) => (p.id === tempId ? { ...p, url: preview } : p)));

    const path = `${userId}/${crypto.randomUUID()}.jpg`;
    const { error: uploadError } = await supabase.storage
      .from(PHOTO_BUCKET)
      .upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
    if (uploadError) throw new ImageError("ההעלאה נכשלה. נסו שוב.");

    const { data, error: rowError } = await supabase
      .from("chef_photos")
      .insert({ chef_id: chefId, storage_path: path, kind, position })
      .select("id, storage_path, kind, position")
      .single<Omit<WizardPhoto, "url">>();
    if (rowError || !data) {
      await supabase.storage.from(PHOTO_BUCKET).remove([path]);
      throw new ImageError("ההעלאה נכשלה. נסו שוב.");
    }
    setPhotos((ps) => ps.map((p) => (p.id === tempId ? { ...data, url: preview } : p)));
  };

  const removePhoto = async (photo: WizardPhoto) => {
    setPhotos((ps) => ps.filter((p) => p.id !== photo.id));
    const { error: deleteError } = await supabase.from("chef_photos").delete().eq("id", photo.id);
    if (deleteError) {
      setPhotos((ps) => [...ps, photo]);
      setError("לא הצלחנו להסיר את התמונה. נסו שוב.");
      return;
    }
    await supabase.storage.from(PHOTO_BUCKET).remove([photo.storage_path]);
  };

  const addFiles = async (kind: PhotoKind, files: File[]) => {
    setError(null);
    const galleryCount = photos.filter((p) => p.kind === "gallery").length;
    const room = kind === "gallery" ? MAX_GALLERY_PHOTOS - galleryCount : 1;
    const chosen = files.slice(0, Math.max(0, room));
    if (files.length > chosen.length) setError(`אפשר עד ${MAX_GALLERY_PHOTOS} תמונות בגלריה.`);
    if (chosen.length === 0) return;

    const replaced = kind === "gallery" ? undefined : photos.find((p) => p.kind === kind);
    const maxPosition = Math.max(-1, ...photos.filter((p) => p.kind === "gallery").map((p) => p.position));
    const jobs = chosen.map((file, i) => ({
      file,
      position: kind === "gallery" ? maxPosition + 1 + i : 0,
      tempId: `uploading-${crypto.randomUUID()}`,
    }));

    setPhotos((ps) => [
      ...(replaced ? ps.filter((p) => p.id !== replaced.id) : ps),
      ...jobs.map((j) => ({ id: j.tempId, storage_path: "", kind, position: j.position, url: "", uploading: true })),
    ]);

    let replacedOk = false;
    for (const job of jobs) {
      try {
        await uploadOne(kind, job.file, job.position, job.tempId);
        replacedOk = true;
      } catch (e) {
        setPhotos((ps) => ps.filter((p) => p.id !== job.tempId));
        setError(e instanceof ImageError ? e.message : "ההעלאה נכשלה. נסו שוב.");
      }
    }

    if (replaced) {
      if (!replacedOk) {
        setPhotos((ps) => [...ps, replaced]);
      } else if (mode === "edit" && replaced.live && kind === "main") {
        // The live profile keeps showing the old main photo until the new one is approved: move it into the gallery.
        const demoted = { ...replaced, kind: "gallery" as PhotoKind, position: -1 };
        setPhotos((ps) => [...ps, demoted]);
        const { error: demoteError } = await supabase
          .from("chef_photos")
          .update({ kind: "gallery", position: -1 })
          .eq("id", replaced.id);
        if (demoteError) setError("לא הצלחנו לשמור את התמונה הקודמת בגלריה.");
      } else {
        await removePhoto(replaced);
      }
    }
  };

  /** Moves a photo in the preview list. The first photo is always the main one. */
  const movePhoto = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= ordered.length) return;
    const list = [...ordered];
    [list[index], list[target]] = [list[target], list[index]];
    const updated = list.map((p, i) => ({ ...p, kind: (i === 0 ? "main" : "gallery") as PhotoKind, position: i }));
    const changed = updated.filter((p, i) => p.id !== ordered[i].id || p.kind !== ordered[i].kind || p.position !== ordered[i].position);

    setPhotos((ps) => [...updated, ...ps.filter((p) => p.kind === "menu")]);
    const results = await Promise.all(
      changed.map((p) => supabase.from("chef_photos").update({ kind: p.kind, position: p.position }).eq("id", p.id)),
    );
    if (results.some((r) => r.error)) setError("לא הצלחנו לשמור את הסדר החדש. נסו שוב.");
  };

  /* ── screens ── */
  if (done) return <SentScreen edit={mode === "edit"} />;

  const catering = draft.category === "catering";
  const stepProps = { draft, set };
  const nextLabel = busy
    ? step === LAST_STEP
      ? "שולח…"
      : "שומר…"
    : step === LAST_STEP
      ? mode === "edit"
        ? "שליחת השינויים לאישור"
        : mode === "resubmit"
          ? "שליחה מחדש לאישור"
          : "שליחה לאישור"
      : step === 6
        ? "לתצוגה מקדימה"
        : "המשך";

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-white">
      <header className="sticky top-0 z-20 flex flex-col gap-3 bg-white px-5 pt-5 pb-4">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-ink/70">{step === LAST_STEP ? "תצוגה מקדימה" : `שלב ${step} מתוך 6`}</span>
          <Link href="/me" className="text-base font-extrabold" aria-label="יציאה לאזור האישי. מה שנשמר יחכה לך כאן">
            Chef<span className="text-brand">a</span>
          </Link>
        </div>
        <div
          className="h-1 rounded-full bg-ink/10"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={LAST_STEP}
          aria-valuenow={step}
          aria-label="התקדמות בהרשמה"
        >
          <div className="h-1 rounded-full bg-brand transition-[width]" style={{ width: `${Math.round((step / LAST_STEP) * 100)}%` }} />
        </div>
        {(step === 1 || step === LAST_STEP) && (notes.length > 0 || mode !== "new") && (
          <div className="flex flex-col gap-1.5 rounded-xl bg-brand/10 p-3 text-sm text-ink">
            {mode === "edit" && (
              <p>השינויים יעלו לאוויר רק אחרי אישור של הצוות. עד אז הפרופיל הנוכחי נשאר כמו שהוא.</p>
            )}
            {notes.length > 0 && (
              <>
                <p className="font-bold">הצוות ביקש לתקן:</p>
                <ul className="list-disc ps-5">
                  {notes.map((n, i) => (
                    <li key={i}>{n}</li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </header>

      <main className="grow px-5 pt-2 pb-6">
        {step === 1 && <StepBasics {...stepProps} />}
        {step === 2 && <PhotosStep photos={photos} catering={catering} onFiles={addFiles} onRemove={removePhoto} />}
        {step === 3 && <StepFood {...stepProps} />}
        {step === 4 && <StepAbout {...stepProps} />}
        {step === 5 && <StepContact {...stepProps} />}
        {step === 6 && <StepDays {...stepProps} />}
        {step === 7 && <PreviewStep {...stepProps} photos={ordered} onMove={movePhoto} onEdit={goTo} />}
      </main>

      <footer className="sticky bottom-0 z-20 flex flex-col gap-2 border-t border-ink/10 bg-white px-5 pt-3 pb-[max(2rem,env(safe-area-inset-bottom))]">
        {error && (
          <p role="alert" className="rounded-xl bg-brand/10 px-3 py-2 text-sm font-medium text-brand">
            {error}
          </p>
        )}
        {step === LAST_STEP && (
          <p className="text-center text-xs text-ink/60">
            בשליחה את/ה מאשר/ת את{" "}
            <Link href="/terms" target="_blank" className="underline">
              תנאי השימוש
            </Link>{" "}
            ואת{" "}
            <Link href="/privacy" target="_blank" className="underline">
              מדיניות הפרטיות
            </Link>
            .
          </p>
        )}
        <div className="flex gap-2.5">
          {step > 1 && (
            <button
              type="button"
              onClick={() => goTo(step - 1)}
              disabled={busy}
              className="min-h-13 rounded-[14px] border border-ink/20 bg-white px-5 text-base font-bold"
            >
              חזרה
            </button>
          )}
          <button
            type="button"
            onClick={next}
            disabled={busy}
            className="min-h-13 grow rounded-[14px] bg-brand text-base font-bold text-white disabled:opacity-70"
          >
            {nextLabel}
          </button>
        </div>
      </footer>
    </div>
  );
}

export function SentScreen({ edit = false }: { edit?: boolean }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center gap-4 bg-white px-6 text-center">
      <div className="flex size-18 items-center justify-center rounded-full bg-brand/10">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-9 text-brand" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12l5 5 9-10" />
        </svg>
      </div>
      <h1 className="text-[26px] font-extrabold">{edit ? "השינויים נשלחו לאישור" : "הפרופיל נשלח לאישור"}</h1>
      <p className="max-w-[300px] text-[15px] leading-relaxed text-ink/70">
        {edit
          ? "הצוות שלנו יעבור על השינויים. עד שיאושרו, הפרופיל הנוכחי נשאר באוויר כמו שהוא."
          : "הצוות שלנו יעבור על הפרטים והתמונות. אם משהו צריך תיקון, תקבל הערות מה לשנות. ברגע שהפרופיל יאושר, הוא יעלה לפיד."}
      </p>
      <Link href="/me" className="mt-2 py-3 text-[15px] font-bold text-brand">
        לאזור האישי
      </Link>
    </div>
  );
}
