import { NextResponse } from "next/server";
import { runWidgetChat, type WidgetChatTurn } from "@/lib/ai/widget-chat";
import type { ImageAttachment } from "@/lib/ai/openai";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { normalizeStoredUserData, type ConverdUserData } from "@/lib/user-data";

export async function POST(req: Request) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: {
    sessionId?: string;
    messages?: WidgetChatTurn[];
    imageAttachments?: ImageAttachment[];
    pageUrl?: string;
    timeOnPage?: string;
    pagesVisited?: string;
    language?: string;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const history = (body.messages ?? []).filter(
    (m) =>
      (m.role === "user" || m.role === "assistant") &&
      typeof m.content === "string" &&
      m.content.trim().length > 0,
  ) as WidgetChatTurn[];

  if (!history.length || history[history.length - 1].role !== "user") {
    return NextResponse.json(
      { error: "Expected non-empty messages ending with a user message." },
      { status: 400 },
    );
  }

  const imageAttachments = (body.imageAttachments ?? []).filter(
    (a) =>
      Boolean(a) &&
      typeof a.name === "string" &&
      typeof a.contentType === "string" &&
      typeof a.sizeBytes === "number" &&
      typeof a.dataUrl === "string" &&
      a.contentType.startsWith("image/") &&
      a.sizeBytes > 0 &&
      a.sizeBytes <= 5 * 1024 * 1024 &&
      a.dataUrl.startsWith("data:image/"),
  );

  const { data: row, error: loadError } = await supabase
    .from("user_settings")
    .select("data")
    .eq("user_id", user.id)
    .maybeSingle();

  if (loadError) {
    return NextResponse.json({ error: "Failed to load settings" }, { status: 500 });
  }

  const userData: ConverdUserData = normalizeStoredUserData(
    row?.data as Partial<ConverdUserData> | undefined,
  );

  try {
    const result = await runWidgetChat({
      userData,
      history: history.slice(-24),
      imageAttachments,
      pageUrl: body.pageUrl ?? "",
      timeOnPageLabel: body.timeOnPage ?? "unknown",
      pagesVisitedLabel: body.pagesVisited ?? "unknown",
      detectedLanguage: body.language ?? "English",
    });

    const sessionId = body.sessionId?.trim();
    if (sessionId) {
      const userMsgCount = history.filter((m) => m.role === "user").length;
      const now = new Date().toISOString();

      const { data: existing } = await supabase
        .from("conversations")
        .select("question_categories,objection_categories")
        .eq("owner_id", user.id)
        .eq("session_id", sessionId)
        .maybeSingle();

      const prevQ = Array.isArray(existing?.question_categories)
        ? (existing.question_categories as string[])
        : [];
      const prevO = Array.isArray(existing?.objection_categories)
        ? (existing.objection_categories as string[])
        : [];

      const nextQ = result.classification.questionCategory
        ? [...new Set([...prevQ, result.classification.questionCategory])]
        : prevQ;
      const nextO = result.classification.objectionCategory
        ? [...new Set([...prevO, result.classification.objectionCategory])]
        : prevO;

      await supabase.from("conversations").upsert(
        {
          owner_id: user.id,
          session_id: sessionId,
          page_url: body.pageUrl ?? null,
          message_count: userMsgCount + 1,
          question_categories: nextQ,
          objection_categories: nextO,
          started_at: now,
          last_message_at: now,
        },
        { onConflict: "owner_id,session_id", ignoreDuplicates: false },
      );
    }

    return NextResponse.json({ message: result.message });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Chat failed";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
