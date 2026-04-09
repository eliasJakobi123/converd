import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  const { email, password } = (await req.json()) as {
    email?: string;
    password?: string;
  };

  if (!email || !password) {
    return NextResponse.json(
      { error: "Email and password are required." },
      { status: 400 },
    );
  }

  if (password.length < 8) {
    return NextResponse.json(
      { error: "Password must be at least 8 characters long." },
      { status: 400 },
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  if (data.session) {
    return NextResponse.json({ ok: true, redirectTo: "/dashboard/onboarding" });
  }

  const { error: loginError } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (!loginError) {
    return NextResponse.json({ ok: true, redirectTo: "/dashboard/onboarding" });
  }

  return NextResponse.json({
    ok: true,
    requiresEmailConfirmation: true,
    message:
      "Account created. Please confirm your email before signing in.",
  });
}
