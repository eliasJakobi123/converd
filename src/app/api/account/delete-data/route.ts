import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [{ error: settingsError }, { error: conversationsError }] = await Promise.all([
    supabase.from("user_settings").delete().eq("user_id", user.id),
    supabase.from("conversations").delete().eq("owner_id", user.id),
  ]);

  if (settingsError || conversationsError) {
    return NextResponse.json({ error: "Failed to delete user data" }, { status: 500 });
  }

  const { error: signOutError } = await supabase.auth.signOut();
  if (signOutError) {
    return NextResponse.json({ error: "Failed to sign out" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
