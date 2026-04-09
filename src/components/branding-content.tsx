"use client";

import { ImagePlus, Moon, Sun, Trash2 } from "lucide-react";
import {
  type ChangeEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AccentColorPicker } from "@/components/accent-color-picker";
import { AgentSettingsSaveSuccessModal } from "@/components/agent-settings-save-success-modal";
import { ConverdAgentWidget } from "@/components/converd-agent-widget";
import { DashboardPageHeader } from "@/components/dashboard-page-header";
import {
  useRegisterAgentUnsavedGuard,
  useWarnBeforeUnloadWhenDirty,
} from "@/contexts/agent-unsaved-navigation-context";
import {
  AGENT_BRANDING_DEFAULTS,
  buildDefaultWelcomeExamplePrompts,
  buildWelcomePromptSubjectFromBranding,
  type AgentBrandingState,
  resolveWelcomeExamplePromptsForPreview,
  saveBranding,
} from "@/lib/agent-branding";
import {
  AGENT_TONE_DEFAULTS,
  buildTonePreview,
  coerceAgentToneState,
  type AgentToneState,
} from "@/lib/agent-tone";
import { CONVERD_ACTIVE_ORG_CHANGED_EVENT } from "@/lib/converd-dashboard-events";
import { fetchUserDataWithOwner, saveUserDataSection } from "@/lib/user-data-client";
import { resolveAgentLogoDataUrl, type ConverdUserData } from "@/lib/user-data";
import { applyConverdUserDataToAgentCaches } from "@/lib/user-data-local-sync";

export type { AgentBrandingState } from "@/lib/agent-branding";

/**
 * Company label for starter prompts — **only** from the same `/api/user-data` snapshot as `apiCompanyHint`.
 * Never fall back to `readLocalCompanyNameHint()` / session profile: that can still hold another account
 * until global hydrate finishes, which produced the Ivy / “Sivio” flash when API company was empty.
 */
function companyPartForBrandingPreview(apiCompanyHint: string | null): string {
  if (apiCompanyHint === null) return "";
  return apiCompanyHint.trim();
}

function FieldLabel({
  htmlFor,
  children,
}: {
  htmlFor?: string;
  children: ReactNode;
}) {
  const cls =
    "text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--foreground)]/75 sm:pt-2";
  if (htmlFor) {
    return (
      <label htmlFor={htmlFor} className={cls}>
        {children}
      </label>
    );
  }
  return <span className={cls}>{children}</span>;
}

export function BrandingContent() {
  const [state, setState] = useState<AgentBrandingState>(
    () => ({ ...AGENT_BRANDING_DEFAULTS }),
  );
  const [savedJson, setSavedJson] = useState(() =>
    JSON.stringify({ ...AGENT_BRANDING_DEFAULTS }),
  );
  const [saveSuccessOpen, setSaveSuccessOpen] = useState(false);
  const [cloudLoaded, setCloudLoaded] = useState(false);
  /** `null` until `/api/user-data` responds; then profile/site company (may be `""`). */
  const [apiCompanyHint, setApiCompanyHint] = useState<string | null>(null);
  /** Welcome bubble in the widget preview — always from cloud `tone`, never stale `loadTone()` session. */
  const [toneForPreview, setToneForPreview] = useState<AgentToneState>(() => ({
    ...AGENT_TONE_DEFAULTS,
  }));
  const fileRef = useRef<HTMLInputElement>(null);
  /** Drop stale `/api/user-data` responses when a newer hydrate was started (event + mount races). */
  const hydrateRequestIdRef = useRef(0);

  const previewBranding = useMemo(() => {
    const companyPart = companyPartForBrandingPreview(apiCompanyHint);
    const subject = buildWelcomePromptSubjectFromBranding(state, companyPart);
    return {
      ...state,
      welcomeExamplePrompts: resolveWelcomeExamplePromptsForPreview(
        state.welcomeExamplePrompts,
        subject,
      ),
    };
  }, [state, apiCompanyHint]);

  const isDirty = useMemo(
    () => JSON.stringify(state) !== savedJson,
    [state, savedJson],
  );

  const update = useCallback((patch: Partial<AgentBrandingState>) => {
    setState((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleSave = useCallback(() => {
    const companyPart = companyPartForBrandingPreview(apiCompanyHint);
    const subject = buildWelcomePromptSubjectFromBranding(state, companyPart);
    const welcomeExamplePrompts = resolveWelcomeExamplePromptsForPreview(
      state.welcomeExamplePrompts,
      subject,
    );
    const payload: AgentBrandingState = { ...state, welcomeExamplePrompts };
    saveBranding(payload);
    void saveUserDataSection("branding", payload);
    setSavedJson(JSON.stringify(payload));
    setState(payload);
    setSaveSuccessOpen(true);
  }, [state, apiCompanyHint]);

  useEffect(() => {
    const companyPart = companyPartForBrandingPreview(apiCompanyHint);
    const subject = buildWelcomePromptSubjectFromBranding(state, companyPart);
    const resolved = resolveWelcomeExamplePromptsForPreview(
      state.welcomeExamplePrompts,
      subject,
    );
    const generic = buildDefaultWelcomeExamplePrompts("");
    const assistant = buildDefaultWelcomeExamplePrompts("Assistant");
    const p = state.welcomeExamplePrompts;
    const isAutoLike =
      (p[0] === generic[0] && p[1] === generic[1] && p[2] === generic[2]) ||
      (p[0] === assistant[0] && p[1] === assistant[1] && p[2] === assistant[2]);
    if (!isAutoLike) return;
    if (
      resolved[0] === p[0] &&
      resolved[1] === p[1] &&
      resolved[2] === p[2]
    ) {
      return;
    }
    setState((prev) => ({ ...prev, welcomeExamplePrompts: resolved }));
  }, [apiCompanyHint, state.agentName, state.welcomeExamplePrompts]);

  const hydrateFromCloud = useCallback(async () => {
    const requestId = ++hydrateRequestIdRef.current;
    const payload = await fetchUserDataWithOwner();
    if (requestId !== hydrateRequestIdRef.current) return;

    if (!payload) {
      setCloudLoaded(true);
      return;
    }
    const userData = payload.data;
    const ownerUserId = payload.userId;

    const hintFromApi =
      (userData.profile?.companyName ?? "").trim() ||
      (userData.siteKnowledge?.companyName ?? "").trim();
    setApiCompanyHint(hintFromApi);
    const toneMerged = coerceAgentToneState(userData.tone);
    setToneForPreview(toneMerged);

    let mergedForSession: ConverdUserData = {
      ...userData,
      tone: toneMerged,
    };

    if (userData.branding) {
      const cloudAgentName =
        typeof userData.branding.agentName === "string" &&
        userData.branding.agentName.trim()
          ? userData.branding.agentName.trim()
          : AGENT_BRANDING_DEFAULTS.agentName;
      const cloudCompanyName =
        (userData.profile?.companyName ?? "").trim() ||
        (userData.siteKnowledge?.companyName ?? "").trim();
      const promptSubject =
        cloudCompanyName ||
        (cloudAgentName !== AGENT_BRANDING_DEFAULTS.agentName
          ? cloudAgentName
          : "");
      const cloudPromptDefaults =
        buildDefaultWelcomeExamplePrompts(promptSubject);
      const cloudPrompts = Array.isArray(userData.branding.welcomeExamplePrompts)
        ? userData.branding.welcomeExamplePrompts
        : [];
      const legacyOrAutoPromptSet = new Set([
        ...buildDefaultWelcomeExamplePrompts(""),
        ...buildDefaultWelcomeExamplePrompts("Assistant"),
        ...buildDefaultWelcomeExamplePrompts(cloudAgentName),
        ...(cloudCompanyName
          ? buildDefaultWelcomeExamplePrompts(cloudCompanyName)
          : []),
        "Wie kann mir XY helfen?",
        "Was kostet es?",
        "Was ist an XY besonders?",
        "How can XY help me?",
        "How much does it cost?",
        "What makes XY special?",
      ]);
      const shouldMigrateCloudPrompts =
        cloudPrompts.length < 3 ||
        cloudPrompts.every(
          (p) => typeof p === "string" && legacyOrAutoPromptSet.has(p.trim()),
        );
      const brandingWithLogo: AgentBrandingState = {
        ...AGENT_BRANDING_DEFAULTS,
        ...userData.branding,
        logoDataUrl: resolveAgentLogoDataUrl(userData),
        showNameWhenCollapsed: false,
        welcomeExamplePrompts: [
          typeof cloudPrompts[0] === "string" &&
          cloudPrompts[0].trim() &&
          !shouldMigrateCloudPrompts
            ? cloudPrompts[0]
            : cloudPromptDefaults[0],
          typeof cloudPrompts[1] === "string" &&
          cloudPrompts[1].trim() &&
          !shouldMigrateCloudPrompts
            ? cloudPrompts[1]
            : cloudPromptDefaults[1],
          typeof cloudPrompts[2] === "string" &&
          cloudPrompts[2].trim() &&
          !shouldMigrateCloudPrompts
            ? cloudPrompts[2]
            : cloudPromptDefaults[2],
        ] as [string, string, string],
      };
      const mergedSubject = buildWelcomePromptSubjectFromBranding(
        { agentName: brandingWithLogo.agentName },
        cloudCompanyName,
      );
      const brandingFinal: AgentBrandingState = {
        ...brandingWithLogo,
        welcomeExamplePrompts: resolveWelcomeExamplePromptsForPreview(
          brandingWithLogo.welcomeExamplePrompts,
          mergedSubject,
        ),
      };
      mergedForSession = { ...mergedForSession, branding: brandingFinal };
      setState(brandingFinal);
      setSavedJson(JSON.stringify(brandingFinal));
    }

    applyConverdUserDataToAgentCaches(mergedForSession, ownerUserId, {
      dispatchEvent: false,
    });

    if (requestId !== hydrateRequestIdRef.current) return;
    setCloudLoaded(true);
  }, []);

  useEffect(() => {
    void hydrateFromCloud();
  }, [hydrateFromCloud]);

  useEffect(() => {
    function onActiveOrgChanged() {
      void hydrateFromCloud();
    }
    function onBrandingSynced() {
      void hydrateFromCloud();
    }
    window.addEventListener(CONVERD_ACTIVE_ORG_CHANGED_EVENT, onActiveOrgChanged);
    window.addEventListener("converd:branding-updated", onBrandingSynced);
    return () => {
      window.removeEventListener(CONVERD_ACTIVE_ORG_CHANGED_EVENT, onActiveOrgChanged);
      window.removeEventListener("converd:branding-updated", onBrandingSynced);
    };
  }, [hydrateFromCloud]);

  const discard = useCallback(() => {
    try {
      const t = JSON.parse(savedJson) as AgentBrandingState;
      setState({ ...AGENT_BRANDING_DEFAULTS, ...t });
    } catch {
      setState({ ...AGENT_BRANDING_DEFAULTS });
    }
  }, [savedJson]);

  useRegisterAgentUnsavedGuard(isDirty, discard);
  useWarnBeforeUnloadWhenDirty(isDirty);

  const onLogoSelected = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : null;
      if (dataUrl) update({ logoDataUrl: dataUrl });
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  }, [update]);

  const clearLogo = useCallback(() => {
    update({ logoDataUrl: null });
    if (fileRef.current) fileRef.current.value = "";
  }, [update]);

  const tonePreview = useMemo(
    () => buildTonePreview(toneForPreview),
    [toneForPreview],
  );

  const inputClass =
    "w-full min-w-0 rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--background)] px-2.5 py-2 text-[13px] text-[var(--foreground)] outline-none transition-shadow placeholder:text-[var(--foreground)]/58 focus:border-[var(--foreground)]/20 focus:ring-1 focus:ring-inset focus:ring-[var(--foreground)]/12";

  const segmentBtn = (active: boolean, tone: "surface" | "inverted" = "surface") =>
    `flex min-h-8 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-[6px] px-2 py-1.5 text-[12px] transition-[color,box-shadow,font-weight] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--foreground)]/15 ${
      active
        ? tone === "surface"
          ? "bg-[var(--background)] font-semibold text-[var(--foreground)] shadow-sm ring-1 ring-inset ring-[var(--foreground)]/18"
          : "bg-[var(--foreground)] font-semibold text-[var(--background)] shadow-sm ring-1 ring-inset ring-[var(--background)]/28"
        : "font-medium text-[var(--foreground)]/70 hover:text-[var(--foreground)]"
    }`;

  return (
    <div className="flex min-h-full flex-col px-4 py-5 pb-8 sm:px-5 sm:py-6 md:px-6 md:py-8">
      <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col">
        <DashboardPageHeader
          title="Widget branding"
          description="Preview updates as you edit. Use Save to persist in this browser (cloud sync later)."
        />

        <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-4 lg:flex-row lg:items-stretch lg:gap-8 xl:gap-10">
        <div className="flex min-h-0 min-w-0 w-full flex-1 flex-col gap-4">
        <div className="min-w-0 w-full min-h-0 flex-1 rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--background)]">
          <div className="border-b border-[var(--accent-minimal)] px-3 py-2.5 sm:px-5">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--foreground)]/72">
              Appearance
            </h2>
          </div>

          <div className="divide-y divide-[var(--accent-minimal)]">
            <div className="grid min-w-0 gap-2.5 px-3 py-3.5 sm:grid-cols-[7.5rem_minmax(0,1fr)] sm:items-start sm:gap-4 sm:px-5 sm:py-4">
              <FieldLabel>Logo</FieldLabel>
              <div className="flex min-w-0 flex-wrap items-center gap-2.5 sm:gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--accent)]/40">
                  {state.logoDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- user-provided data URLs
                    <img
                      src={state.logoDataUrl}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <ImagePlus className="h-4 w-4 text-[var(--foreground)]/58" aria-hidden />
                  )}
                </div>
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={onLogoSelected}
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex h-8 max-w-full min-w-0 shrink items-center gap-1.5 rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--background)] px-2.5 text-[12px] font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--accent)]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--foreground)]/15"
                  >
                    <ImagePlus className="h-3.5 w-3.5 opacity-70" aria-hidden />
                    Upload
                  </button>
                  {state.logoDataUrl ? (
                    <button
                      type="button"
                      onClick={clearLogo}
                      className="inline-flex h-8 max-w-full min-w-0 shrink items-center gap-1.5 rounded-[8px] px-2 text-[12px] font-medium text-[var(--foreground)]/75 transition-colors hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--foreground)]/12 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden />
                      Remove
                    </button>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="grid min-w-0 gap-2.5 px-3 py-3.5 sm:grid-cols-[7.5rem_minmax(0,1fr)] sm:items-center sm:gap-4 sm:px-5 sm:py-4">
              <FieldLabel htmlFor="agent-name">Display name</FieldLabel>
              <div className="min-w-0 w-full max-w-md">
                <input
                  id="agent-name"
                  type="text"
                  value={state.agentName}
                  onChange={(e) => update({ agentName: e.target.value })}
                  maxLength={60}
                  className={inputClass}
                  placeholder="e.g. Acme Support"
                  autoComplete="off"
                />
              </div>
            </div>

            <div className="grid min-w-0 gap-2.5 px-3 py-3.5 sm:grid-cols-[7.5rem_minmax(0,1fr)] sm:items-center sm:gap-4 sm:px-5 sm:py-4">
              <FieldLabel>Powered by</FieldLabel>
              <div className="min-w-0 w-full">
                <div className="flex min-w-0 w-full max-w-xs rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--accent)]/25 p-0.5">
                  <button
                    type="button"
                    onClick={() => update({ showPoweredByConverd: true })}
                    className={segmentBtn(state.showPoweredByConverd)}
                  >
                    Show
                  </button>
                  <button
                    type="button"
                    onClick={() => update({ showPoweredByConverd: false })}
                    className={segmentBtn(!state.showPoweredByConverd)}
                  >
                    Hide
                  </button>
                </div>
              </div>
            </div>

            <div className="grid min-w-0 gap-2.5 px-3 py-3.5 sm:grid-cols-[7.5rem_minmax(0,1fr)] sm:items-center sm:gap-4 sm:px-5 sm:py-4">
              <FieldLabel>Widget theme</FieldLabel>
              <div className="min-w-0 w-full">
                <div className="flex min-w-0 w-full max-w-xs rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--accent)]/25 p-0.5">
                  <button
                    type="button"
                    onClick={() => update({ agentTheme: "light" })}
                    className={segmentBtn(state.agentTheme === "light")}
                  >
                    <Sun className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden />
                    <span className="truncate">Light</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => update({ agentTheme: "dark" })}
                    className={segmentBtn(state.agentTheme === "dark", "inverted")}
                  >
                    <Moon className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden />
                    <span className="truncate">Dark</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="grid min-w-0 gap-2.5 px-3 py-3.5 sm:grid-cols-[7.5rem_minmax(0,1fr)] sm:items-start sm:gap-4 sm:px-5 sm:py-4">
              <FieldLabel>Example messages</FieldLabel>
              <div className="min-w-0 w-full max-w-md space-y-2">
                {previewBranding.welcomeExamplePrompts.map((prompt, idx) => (
                  <input
                    key={`prompt-${idx}`}
                    type="text"
                    value={prompt}
                    onChange={(e) => {
                      const next = [...previewBranding.welcomeExamplePrompts] as [
                        string,
                        string,
                        string,
                      ];
                      next[idx] = e.target.value;
                      update({ welcomeExamplePrompts: next });
                    }}
                    maxLength={100}
                    className={inputClass}
                    placeholder={`Example ${idx + 1}`}
                    autoComplete="off"
                  />
                ))}
              </div>
            </div>

            <div className="grid min-w-0 gap-2.5 px-3 py-3.5 sm:grid-cols-[7.5rem_minmax(0,1fr)] sm:items-start sm:gap-4 sm:px-5 sm:py-4">
              <FieldLabel>Colors</FieldLabel>
              <div className="grid min-w-0 max-w-2xl gap-5 sm:grid-cols-2 sm:gap-6">
                <div className="min-w-0 space-y-2">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--foreground)]/72">
                    Color accent
                  </p>
                  <AccentColorPicker
                    value={state.accent}
                    onChange={(hex) => update({ accent: hex })}
                  />
                </div>
                <div className="min-w-0 space-y-2">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--foreground)]/72">
                    Collapsed launcher
                  </p>
                  <AccentColorPicker
                    value={state.collapsedLauncherBg}
                    onChange={(hex) => update({ collapsedLauncherBg: hex })}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--accent)]/12 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <p className="text-[12px] text-[var(--foreground)]/78">
            {!cloudLoaded
              ? "Syncing cloud settings..."
              : isDirty
              ? "You have unsaved changes."
              : "Nothing pending — your saved branding is up to date."}
          </p>
          <button
            type="button"
            onClick={handleSave}
            disabled={!isDirty}
            className="inline-flex shrink-0 items-center justify-center rounded-[8px] bg-[var(--button)] px-5 py-2.5 text-[13px] font-medium text-[var(--button-text)] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--foreground)]/15 disabled:pointer-events-none disabled:opacity-40"
          >
            Save
          </button>
        </div>
        </div>

        <aside className="flex min-h-0 w-full min-w-0 flex-1 flex-col lg:flex-none lg:w-[392px] lg:sticky lg:top-5">
          {cloudLoaded ? (
            <ConverdAgentWidget branding={previewBranding} tonePreview={tonePreview} />
          ) : (
            <div
              className="flex min-h-[min(520px,70vh)] w-full items-center justify-center rounded-[12px] border border-[var(--accent-minimal)] bg-[var(--background)] text-[12px] text-[var(--foreground)]/75"
              aria-busy
            >
              Loading preview…
            </div>
          )}
        </aside>
        </div>
      </div>

      <AgentSettingsSaveSuccessModal
        open={saveSuccessOpen}
        onClose={() => setSaveSuccessOpen(false)}
      />
    </div>
  );
}
