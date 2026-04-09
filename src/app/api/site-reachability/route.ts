import { NextResponse } from "next/server";
import {
  fetchPublicHtmlPage,
  normalizePublicSiteUrl,
} from "@/lib/public-site-fetch";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Lightweight check that a URL is reachable and returns HTML (same probe as site-scrape root).
 */
export async function POST(req: Request) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Please sign in again." },
      { status: 401 },
    );
  }

  const body = (await req.json()) as { url?: string };
  const normalized = normalizePublicSiteUrl(body.url ?? "");
  if (!normalized) {
    return NextResponse.json({
      ok: false,
      error: "Enter a valid website URL (e.g. example.com).",
    });
  }

  const result = await fetchPublicHtmlPage(normalized);
  if (!result.ok) {
    return NextResponse.json({
      ok: false,
      error: result.error,
      code: result.code,
    });
  }

  return NextResponse.json({ ok: true });
}
