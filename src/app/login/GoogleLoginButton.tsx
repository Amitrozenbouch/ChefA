"use client";

import { useState } from "react";
import { GoogleIcon } from "@/components/icons";
import { createClient } from "@/lib/supabase/client";

/** "Continue with Google". After Google, the visitor comes back to `next`. */
export function GoogleLoginButton({ next, label = "המשך עם Google" }: { next: string; label?: string }) {
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  async function signIn() {
    setLoading(true);
    setFailed(false);
    const supabase = createClient();
    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
    const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo } });
    if (error) {
      setFailed(true);
      setLoading(false);
    }
    // On success the browser is redirected to Google.
  }

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={signIn}
        disabled={loading}
        className="flex h-14 items-center justify-center gap-2.5 rounded-full border-[1.5px] border-ink bg-white text-base font-bold text-ink disabled:opacity-60"
      >
        <GoogleIcon />
        {loading ? "מעבירים לגוגל…" : label}
      </button>
      {failed && (
        <p role="alert" className="text-center text-sm font-semibold text-brand">
          הכניסה עם גוגל עוד לא זמינה. נסו שוב מאוחר יותר.
        </p>
      )}
    </div>
  );
}
