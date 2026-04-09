import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const headers = {
    "Cache-Control": "private, no-store, max-age=0, must-revalidate",
  };
  if (!user) {
    return NextResponse.json({ user: null }, { headers });
  }
  return NextResponse.json(
    {
      user: { id: user.id, email: user.email ?? "" },
    },
    { headers },
  );
}
