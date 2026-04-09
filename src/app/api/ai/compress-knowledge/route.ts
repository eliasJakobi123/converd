import { NextResponse } from "next/server";
import { compressKnowledgeCorpus } from "@/lib/ai/knowledge-corpus";
import { buildRawKnowledgeCorpus } from "@/lib/ai/knowledge-precompress";

/** Compression can be slow on large crawls. */
export const maxDuration = 300;
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  normalizeStoredUserData,
  syncActiveOrganizationAgent,
  type ConverdUserData,
} from "@/lib/user-data";

export async function POST() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: row, error: loadError } = await supabase
    .from("user_settings")
    .select("data")
    .eq("user_id", user.id)
    .maybeSingle();

  if (loadError) {
    return NextResponse.json({ error: "Failed to load settings" }, { status: 500 });
  }

  const current: ConverdUserData = normalizeStoredUserData(
    row?.data as Partial<ConverdUserData> | undefined,
  );

  const raw = buildRawKnowledgeCorpus(current.siteKnowledge, current.resourceFiles);
  if (raw.length < 40) {
    const hasFileMeta = (current.resourceFiles?.length ?? 0) > 0;
    return NextResponse.json(
      {
        error: hasFileMeta
          ? "Uploaded files have no text we could use (e.g. scanned PDFs). Add a text-based PDF or run site analysis."
          : "No crawled page text or uploaded documents yet. Run site analysis or add PDFs with extractable text.",
      },
      { status: 400 },
    );
  }

  try {
    const compressed = await compressKnowledgeCorpus(raw);

    let next: ConverdUserData = {
      ...current,
      aiKnowledge: {
        compressed,
        updatedAt: new Date().toISOString(),
      },
    };
    next = syncActiveOrganizationAgent(next);

    const { error: upsertError } = await supabase.from("user_settings").upsert(
      { user_id: user.id, data: next, updated_at: new Date().toISOString() },
      { onConflict: "user_id" },
    );

    if (upsertError) {
      return NextResponse.json({ error: "Failed to save knowledge" }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      updatedAt: next.aiKnowledge?.updatedAt,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Compression failed";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
