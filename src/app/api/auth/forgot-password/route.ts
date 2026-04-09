import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getRequestSiteUrl } from "@/lib/site-url";

export async function POST(req: Request) {
  const { email } = (await req.json()) as { email?: string };

  if (!email?.trim()) {
    return NextResponse.json({ error: "Email is required." }, { status: 400 });
  }

  const siteUrl = getRequestSiteUrl(req);
  const redirectTo = `${siteUrl}/auth/callback?next=${encodeURIComponent("/login/update-password")}`;

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({
    ok: true,
    message: "Check your email for a link to reset your password.",
  });
}
