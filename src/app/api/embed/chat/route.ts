import { NextResponse } from "next/server";
import { runWidgetChat, type WidgetChatTurn } from "@/lib/ai/widget-chat";
import type { ImageAttachment } from "@/lib/ai/openai";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import {
  CONVERD_ORGANIZATION_ID_RE,
  resolveUserDataForEmbed,
  type ConverdUserData,
} from "@/lib/user-data";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}

export async function POST(req: Request) {
  const admin = createSupabaseServiceClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Chat is not configured on this deployment." },
      { status: 503, headers: corsHeaders },
    );
  }

  let body: {
    siteId?: string;
    /** Which company/site bundle to use (must belong to this account). */
    organizationId?: string;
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
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400, headers: corsHeaders });
  }

  const siteId = body.siteId?.trim() ?? "";
  if (!siteId || !UUID_RE.test(siteId)) {
    return NextResponse.json({ error: "Invalid site id" }, { status: 400, headers: corsHeaders });
  }

  const orgParam = body.organizationId?.trim() ?? "";
  if (orgParam && !CONVERD_ORGANIZATION_ID_RE.test(orgParam)) {
    return NextResponse.json(
      { error: "Invalid organization id" },
      { status: 400, headers: corsHeaders },
    );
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
      { status: 400, headers: corsHeaders },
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

  const { data: row, error: loadError } = await admin
    .from("user_settings")
    .select("data")
    .eq("user_id", siteId)
    .maybeSingle();

  if (loadError || !row?.data) {
    return NextResponse.json({ error: "Site not found" }, { status: 404, headers: corsHeaders });
  }

  const resolved = resolveUserDataForEmbed(
    row.data as Partial<ConverdUserData> | undefined,
    orgParam || null,
  );
  if (!resolved) {
    return NextResponse.json(
      { error: "Organization not found" },
      { status: 404, headers: corsHeaders },
    );
  }
  const userData: ConverdUserData = resolved;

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

      const { data: existing } = await admin
        .from("conversations")
        .select("question_categories,objection_categories")
        .eq("owner_id", siteId)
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

      await admin.from("conversations").upsert(
        {
          owner_id: siteId,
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

    return NextResponse.json({ message: result.message }, { headers: corsHeaders });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Chat failed";
    return NextResponse.json({ error: msg }, { status: 502, headers: corsHeaders });
  }
}
