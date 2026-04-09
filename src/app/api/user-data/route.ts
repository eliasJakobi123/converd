import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  USER_DATA_SECTION_KEYS,
  applyBundleToUserData,
  bundleFromUserData,
  createOrganizationId,
  emptyOrganizationAgentBundle,
  normalizeOrganizationDomain,
  normalizeStoredUserData,
  resolveAgentLogoDataUrl,
  syncActiveOrganizationAgent,
  type ConverdUserData,
  type UserDataSection,
} from "@/lib/user-data";

async function getAuthedClient() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

function isUserDataSection(s: string): s is UserDataSection {
  return (USER_DATA_SECTION_KEYS as readonly string[]).includes(s);
}

function syncActiveOrganizationDomainFromCandidate(
  data: ConverdUserData,
  domainCandidate: string | null,
): ConverdUserData {
  const activeId = data.activeOrganizationId;
  const domain = normalizeOrganizationDomain(domainCandidate ?? "");
  if (!activeId || !domain) return data;
  return {
    ...data,
    organizations: data.organizations.map((o) =>
      o.id === activeId ? { ...o, domain } : o,
    ),
  };
}

export async function GET() {
  const { supabase, user } = await getAuthedClient();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("user_settings")
    .select("user_id,data")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: "Failed to load data" }, { status: 500 });
  }

  const merged = normalizeStoredUserData(
    (data?.data as Partial<ConverdUserData> | undefined) ?? {},
  );

  return NextResponse.json(
    { data: merged, userId: user.id },
    {
      headers: {
        "Cache-Control": "private, no-store, max-age=0, must-revalidate",
      },
    },
  );
}

export async function PUT(req: Request) {
  const { supabase, user } = await getAuthedClient();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json()) as {
    section?: string;
    data?: unknown;
    switchOrganizationId?: string;
    addOrganization?: { domain?: string };
  };

  const { data: existingRow, error: loadError } = await supabase
    .from("user_settings")
    .select("data")
    .eq("user_id", user.id)
    .maybeSingle();

  if (loadError) {
    return NextResponse.json({ error: "Failed to load current state" }, { status: 500 });
  }

  const base = normalizeStoredUserData(
    (existingRow?.data as Partial<ConverdUserData> | undefined) ?? {},
  );

  let next: ConverdUserData;

  if (typeof body.switchOrganizationId === "string" && body.switchOrganizationId.trim()) {
    const switchId = body.switchOrganizationId.trim();
    let current = syncActiveOrganizationAgent(base);
    const target = current.organizations.find((o) => o.id === switchId);
    if (!target) {
      return NextResponse.json({ error: "Organization not found" }, { status: 404 });
    }
    next = applyBundleToUserData(
      { ...current, activeOrganizationId: switchId },
      target.agent,
    );
    next = syncActiveOrganizationAgent(next);
  } else if (body.addOrganization && typeof body.addOrganization.domain === "string") {
    const domain = normalizeOrganizationDomain(body.addOrganization.domain);
    if (!domain) {
      return NextResponse.json({ error: "Invalid domain" }, { status: 400 });
    }
    let current = syncActiveOrganizationAgent(base);
    if (current.organizations.some((o) => o.domain === domain)) {
      return NextResponse.json(
        { error: "An organization with this site already exists" },
        { status: 409 },
      );
    }
    const newId = createOrganizationId();
    next = {
      ...current,
      organizations: [
        ...current.organizations,
        { id: newId, domain, agent: emptyOrganizationAgentBundle() },
      ],
      activeOrganizationId: newId,
    };
    next = applyBundleToUserData(next, emptyOrganizationAgentBundle());
    next = syncActiveOrganizationAgent(next);
  } else if (body.section !== undefined && body.data !== undefined) {
    const section = body.section;
    if (!isUserDataSection(section)) {
      return NextResponse.json({ error: "Invalid section" }, { status: 400 });
    }

    next = {
      ...base,
      [section]: body.data as ConverdUserData[typeof section],
    };

    /** Custom upload: mirror into site bundle so crawl + branding stay aligned. */
    if (
      section === "branding" &&
      next.siteKnowledge &&
      next.branding.logoDataUrl != null
    ) {
      next = {
        ...next,
        siteKnowledge: {
          ...next.siteKnowledge,
          logoDataUrl: next.branding.logoDataUrl,
        },
      };
    }

    /** Any source change invalidates the old brief; force fresh regeneration. */
    if (section === "siteKnowledge" || section === "resourceFiles") {
      next = {
        ...next,
        aiKnowledge: null,
      };
    }

    /** New crawl: sync logo onto branding from latest site data. */
    if (section === "siteKnowledge") {
      next = {
        ...next,
        branding: {
          ...next.branding,
          logoDataUrl: resolveAgentLogoDataUrl(next),
        },
      };
    }

    if (section === "onboarding") {
      const sourceUrl =
        typeof next.onboarding?.sourceUrl === "string"
          ? next.onboarding.sourceUrl
          : null;
      next = syncActiveOrganizationDomainFromCandidate(next, sourceUrl);
    }

    if (section === "profile") {
      const companyWebsite =
        typeof next.profile?.companyWebsite === "string"
          ? next.profile.companyWebsite
          : null;
      next = syncActiveOrganizationDomainFromCandidate(next, companyWebsite);
    }

    if (section !== "profile") {
      next = syncActiveOrganizationAgent(next);
    }
  } else {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const { error: upsertError } = await supabase.from("user_settings").upsert(
    { user_id: user.id, data: next, updated_at: new Date().toISOString() },
    { onConflict: "user_id" },
  );

  if (upsertError) {
    return NextResponse.json({ error: "Failed to save data" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
