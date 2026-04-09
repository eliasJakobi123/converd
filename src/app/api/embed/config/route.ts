import { NextResponse } from "next/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import {
  AGENT_TRIGGERS_DEFAULTS,
  CONVERD_ORGANIZATION_ID_RE,
  resolveUserDataForEmbed,
  type ConverdUserData,
} from "@/lib/user-data";
import { AGENT_BRANDING_DEFAULTS } from "@/lib/agent-branding";
import { AGENT_TONE_DEFAULTS, previewWelcomeMessage } from "@/lib/agent-tone";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}

export async function GET(req: Request) {
  const admin = createSupabaseServiceClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Not configured" },
      { status: 503, headers: corsHeaders },
    );
  }

  const { searchParams } = new URL(req.url);
  const siteId = searchParams.get("id")?.trim() ?? "";
  if (!siteId || !UUID_RE.test(siteId)) {
    return NextResponse.json(
      { error: "Invalid site id" },
      { status: 400, headers: corsHeaders },
    );
  }

  const orgParam = searchParams.get("org")?.trim() ?? "";
  if (orgParam && !CONVERD_ORGANIZATION_ID_RE.test(orgParam)) {
    return NextResponse.json(
      { error: "Invalid organization id" },
      { status: 400, headers: corsHeaders },
    );
  }

  const { data: row, error } = await admin
    .from("user_settings")
    .select("data")
    .eq("user_id", siteId)
    .maybeSingle();

  if (error || !row?.data) {
    return NextResponse.json(
      { error: "Site not found" },
      { status: 404, headers: corsHeaders },
    );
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
  const ud = resolved;

  const branding = { ...AGENT_BRANDING_DEFAULTS, ...ud.branding };

  const tone = { ...AGENT_TONE_DEFAULTS, ...ud.tone };
  const triggers = { ...AGENT_TRIGGERS_DEFAULTS, ...ud.triggers };

  const welcomeMessage = previewWelcomeMessage(tone);

  return NextResponse.json(
    {
      branding: {
        agentName: branding.agentName,
        agentTheme: branding.agentTheme,
        accent: branding.accent,
        collapsedLauncherBg: branding.collapsedLauncherBg,
        logoDataUrl: branding.logoDataUrl,
        showNameWhenCollapsed: branding.showNameWhenCollapsed,
        showPoweredByConverd: branding.showPoweredByConverd,
      },
      welcomeMessage,
      triggers: {
        pageRules: (triggers.pageRules ?? []).map((r) => ({
          id: r.id,
          path: r.path,
          seconds: r.seconds,
          firstMessage: r.firstMessage,
          scrollDepthEnabled: r.scrollDepthEnabled,
          scrollDepthPercent: r.scrollDepthPercent,
        })),
        exitIntentEnabled: triggers.exitIntentEnabled,
        exitIntentMessage: triggers.exitIntentMessage,
        oncePerSession: triggers.oncePerSession,
        dontOpenOnMobile: triggers.dontOpenOnMobile,
      },
    },
    { headers: corsHeaders },
  );
}
