import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * GET /api/health — confirms the site is up and can reach Supabase.
 * Uses only the public URL and publishable key; returns no secrets.
 */
export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    return NextResponse.json({ ok: false, supabase: "missing env vars" }, { status: 500 });
  }

  try {
    const res = await fetch(`${url}/auth/v1/health`, {
      headers: { apikey: key },
      cache: "no-store",
    });
    return NextResponse.json(
      { ok: res.ok, supabase: res.ok ? "connected" : `error ${res.status}` },
      { status: res.ok ? 200 : 502 },
    );
  } catch {
    return NextResponse.json({ ok: false, supabase: "unreachable" }, { status: 502 });
  }
}
