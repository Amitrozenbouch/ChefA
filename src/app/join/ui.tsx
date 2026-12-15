import type { ReactNode } from "react";

/** Small building blocks of the signup form, matching the ChefSignup design. */

export const inputClass =
  "min-h-12 w-full rounded-xl border border-ink/20 bg-white px-3.5 py-3 text-base text-ink placeholder:text-ink/40 focus:border-brand focus:outline-none";

export function StepTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div>
      <h1 className="text-[26px] font-extrabold leading-tight">{title}</h1>
      {subtitle && <p className="mt-1 text-[15px] text-ink/70">{subtitle}</p>}
    </div>
  );
}

export function Hint({ children }: { children: ReactNode }) {
  return <span className="text-xs font-normal text-ink/60">{children}</span>;
}

/** A labelled text field: the label wraps the input so tapping the label focuses it. */
export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-medium">
      <span>
        {label} {hint && <Hint>{hint}</Hint>}
      </span>
      {children}
    </label>
  );
}

/** A labelled group of buttons (chips, days). */
export function Group({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-1.5 text-sm font-medium">
      <legend className="mb-1.5">
        {label} {hint && <Hint>{hint}</Hint>}
      </legend>
      {children}
    </fieldset>
  );
}

export function Chip({
  on,
  onClick,
  children,
  className = "",
  ariaLabel,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={ariaLabel}
      onClick={onClick}
      className={`min-h-11 rounded-full border px-4 text-sm font-medium transition-colors ${
        on ? "border-ink bg-ink text-white" : "border-ink/20 bg-white text-ink"
      } ${className}`}
    >
      {children}
    </button>
  );
}

export function PlusIcon({ className = "size-5" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}
