import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { suggestTriggers } from "@/lib/ai/trigger-suggestions";
import type { SiteKnowledgeState } from "@/lib/agent-site-knowledge";

export async function POST(req: Request) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json()) as { knowledge?: SiteKnowledgeState };
  if (!body.knowledge) {
    return NextResponse.json({ error: "Missing knowledge payload" }, { status: 400 });
  }

  const out = await suggestTriggers(user.id, body.knowledge);
  return NextResponse.json(out);
}
