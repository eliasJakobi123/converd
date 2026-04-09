"use client";

import { Check, ChevronDown } from "lucide-react";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AgentSettingsSaveSuccessModal } from "@/components/agent-settings-save-success-modal";
import { ConverdAgentWidget } from "@/components/converd-agent-widget";
import { DashboardPageHeader } from "@/components/dashboard-page-header";
import {
  useRegisterAgentUnsavedGuard,
  useWarnBeforeUnloadWhenDirty,
} from "@/contexts/agent-unsaved-navigation-context";
import { AGENT_BRANDING_DEFAULTS } from "@/lib/agent-branding";
import {
  AGENT_TONE_DEFAULTS,
  MAX_CUSTOM_SYSTEM_PROMPT_LENGTH,
  buildTonePreview,
  loadTone,
  previewWelcomeMessage,
  saveTone,
  toneEqualsDefaults,
  type AgentToneState,
  type SalesIntensity,
  type TonePreset,
} from "@/lib/agent-tone";
import { CONVERD_ACTIVE_ORG_CHANGED_EVENT } from "@/lib/converd-dashboard-events";
import { widgetBrandingFromUserData } from "@/lib/dashboard-widget-preview";
import {
  fetchUserDataWithOwner,
  saveUserDataSection,
} from "@/lib/user-data-client";
import { applyConverdUserDataToAgentCaches } from "@/lib/user-data-local-sync";

function FieldLabel({ htmlFor, children }: { htmlFor?: string; children: ReactNode }) {
  const cls =
    "text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--foreground)]/75 sm:pt-2";
  if (htmlFor) return <label htmlFor={htmlFor} className={cls}>{children}</label>;
  return <span className={cls}>{children}</span>;
}

function ChoiceCard({
  selected,
  onSelect,
  title,
  description,
  badge,
}: {
  selected: boolean;
  onSelect: () => void;
  title: string;
  description: string;
  badge?: string;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`flex w-full min-w-0 flex-col items-start gap-1 rounded-[8px] border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--foreground)]/15 ${
        selected
          ? "border-[var(--foreground)]/45 bg-[var(--accent)]/50"
          : "border-[var(--accent-minimal)] bg-[var(--background)] hover:bg-[var(--accent)]/35"
      }`}
    >
      <span className="flex w-full min-w-0 items-center gap-2">
        <span
          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border text-[10px] ${
            selected
              ? "border-[var(--foreground)]/60 bg-[var(--foreground)]/10 text-[var(--foreground)]"
              : "border-[var(--accent-minimal)] text-transparent"
          }`}
          aria-hidden
        >
          <Check className="h-2.5 w-2.5" strokeWidth={3} />
        </span>
        <span className="min-w-0 text-[13px] font-medium text-[var(--foreground)]">{title}</span>
        {badge ? (
          <span className="ml-auto shrink-0 rounded-[8px] bg-[var(--accent)]/80 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-[var(--foreground)]/82">
            {badge}
          </span>
        ) : null}
      </span>
      <span className="pl-6 text-[12px] leading-snug text-[var(--foreground)]/82">
        {description}
      </span>
    </button>
  );
}

function CollapsibleSection({
  id,
  title,
  collapsedSummary,
  open,
  onToggle,
  children,
}: {
  id: string;
  title: string;
  collapsedSummary: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const triggerId = `tone-section-${id}-trigger`;
  const panelId = `tone-section-${id}-panel`;
  const collapsed = !open;
  return (
    <div className="rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--background)]">
      <button
        type="button"
        id={triggerId}
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={panelId}
        className={`flex w-full items-start gap-3 text-left transition-colors hover:bg-[var(--accent)]/30 ${
          collapsed
            ? "px-4 py-4 sm:gap-4 sm:px-6 sm:py-5"
            : "border-b border-[var(--accent-minimal)] px-3 py-2.5 sm:px-5"
        }`}
      >
        <div className="min-w-0 flex-1">
          <h2 className={`font-semibold uppercase tracking-wider text-[var(--foreground)]/72 ${collapsed ? "text-[12px] sm:text-[13px]" : "text-[11px]"}`}>
            {title}
          </h2>
          {collapsed ? (
            <p className="mt-2 text-[13px] leading-snug text-[var(--foreground)]/82 sm:text-[14px]">
              {collapsedSummary}
            </p>
          ) : null}
        </div>
        <ChevronDown
          className={`shrink-0 text-[var(--foreground)]/72 transition-transform duration-200 ease-out ${
            collapsed ? "mt-1 h-5 w-5 sm:h-[1.35rem] sm:w-[1.35rem]" : "mt-0.5 h-4 w-4"
          } ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
      {open ? (
        <div id={panelId} role="region" aria-labelledby={triggerId}>
          {children}
        </div>
      ) : null}
    </div>
  );
}

const TONE_OPTIONS: { id: TonePreset; title: string; description: string }[] = [
  { id: "friendly", title: "Friendly", description: "Approachable, helpful, conversational." },
  { id: "professional", title: "Professional", description: "Clear, respectful, business-appropriate." },
  { id: "concise", title: "Direct", description: "Short answers, no fluff, gets to the point." },
  { id: "warm", title: "Warm", description: "Empathetic, reassuring, human." },
];

const SALES_OPTIONS: { id: SalesIntensity; title: string; description: string; recommended?: boolean }[] = [
  { id: "auto", title: "Auto", description: "Sells naturally when it fits. Not too passive, not too pushy.", recommended: true },
  { id: "light", title: "Light", description: "Helpful first. Sales only with clear intent." },
  { id: "moderate", title: "Moderate", description: "Balanced. Proactive next step when context is good." },
  { id: "pushy", title: "Pushy", description: "More assertive. Moves earlier toward conversion." },
];

type ToneSectionKey = "voice" | "sales" | "style";

export function ToneContentV2() {
  const [state, setState] = useState<AgentToneState>(() => ({
    ...AGENT_TONE_DEFAULTS,
  }));
  const [savedJson, setSavedJson] = useState(() =>
    JSON.stringify(AGENT_TONE_DEFAULTS),
  );
  const [saveSuccessOpen, setSaveSuccessOpen] = useState(false);
  const [cloudLoaded, setCloudLoaded] = useState(false);
  /** Always from latest `/api/user-data` — never `loadBranding()` (avoids pre-hydration flash). */
  const [brandingForPreview, setBrandingForPreview] = useState(() => ({
    ...AGENT_BRANDING_DEFAULTS,
  }));
  const [standardVariantOn, setStandardVariantOn] = useState(true);
  const toneHydrateGenRef = useRef(0);
  const brandingRefreshGenRef = useRef(0);
  const [sectionsOpen, setSectionsOpen] = useState<Record<ToneSectionKey, boolean>>({
    voice: false,
    sales: false,
    style: false,
  });

  const isDirty = useMemo(() => JSON.stringify(state) !== savedJson, [state, savedJson]);
  const update = useCallback((patch: Partial<AgentToneState>) => {
    setStandardVariantOn(false);
    setState((prev) => ({ ...prev, ...patch }));
  }, []);

  useEffect(() => {
    const generation = ++toneHydrateGenRef.current;
    let cancelled = false;
    async function hydrateFromCloud() {
      const payload = await fetchUserDataWithOwner();
      if (cancelled || generation !== toneHydrateGenRef.current) return;
      if (payload) {
        const userData = payload.data;
        setBrandingForPreview(widgetBrandingFromUserData(userData));
        if (userData.tone) {
          setState(userData.tone);
          setSavedJson(JSON.stringify(userData.tone));
          setStandardVariantOn(toneEqualsDefaults(userData.tone));
        }
        applyConverdUserDataToAgentCaches(userData, payload.userId, {
          dispatchEvent: false,
        });
      }
      if (generation !== toneHydrateGenRef.current) return;
      setCloudLoaded(true);
    }
    void hydrateFromCloud();
    return () => {
      cancelled = true;
    };
  }, []);

  const discard = useCallback(() => {
    const t = loadTone();
    setState(t);
    setSavedJson(JSON.stringify(t));
    setStandardVariantOn(toneEqualsDefaults(t));
  }, []);
  useRegisterAgentUnsavedGuard(isDirty, discard);
  useWarnBeforeUnloadWhenDirty(isDirty);

  const tonePreview = useMemo(() => buildTonePreview(state), [state]);
  const welcomePlaceholder = useMemo(
    () => previewWelcomeMessage({ ...state, welcomeMessage: "" }),
    [state.tonePreset, state.salesIntensity],
  );

  const refreshBrandingPreview = useCallback(() => {
    const id = ++brandingRefreshGenRef.current;
    void fetchUserDataWithOwner().then((p) => {
      if (id !== brandingRefreshGenRef.current) return;
      if (p) setBrandingForPreview(widgetBrandingFromUserData(p.data));
    });
  }, []);

  useEffect(() => {
    function onActiveOrgChanged() {
      refreshBrandingPreview();
    }
    function onBrandingSynced() {
      refreshBrandingPreview();
    }
    window.addEventListener(CONVERD_ACTIVE_ORG_CHANGED_EVENT, onActiveOrgChanged);
    window.addEventListener("converd:branding-updated", onBrandingSynced);
    return () => {
      window.removeEventListener(CONVERD_ACTIVE_ORG_CHANGED_EVENT, onActiveOrgChanged);
      window.removeEventListener("converd:branding-updated", onBrandingSynced);
    };
  }, [refreshBrandingPreview]);

  const inputClass =
    "w-full min-w-0 rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--background)] px-2.5 py-2 text-[13px] text-[var(--foreground)] outline-none transition-shadow placeholder:text-[var(--foreground)]/58 focus:border-[var(--foreground)]/20 focus:ring-1 focus:ring-inset focus:ring-[var(--foreground)]/12";
  const standardVariantSegmentBtn = (active: boolean) =>
    `flex min-h-8 min-w-0 flex-1 items-center justify-center rounded-md px-2 py-1.5 text-[12px] transition-[color,background-color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/35 ${
      active
        ? "bg-[var(--button-text)] font-semibold text-[var(--button)] shadow-sm"
        : "font-medium text-[var(--button-text)]/95 hover:bg-white/10 hover:text-[var(--button-text)]"
    }`;

  const handleSave = useCallback(() => {
    saveTone(state);
    void saveUserDataSection("tone", state);
    setSavedJson(JSON.stringify(state));
    setSaveSuccessOpen(true);
  }, [state]);

  return (
    <div className="flex min-h-full flex-col px-4 py-5 pb-8 sm:px-5 sm:py-6 md:px-6 md:py-8">
      <div className="mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col">
        <DashboardPageHeader title="Tone & behavior" description="Voice, sales intensity, and optional advanced prompt instructions." />
        <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-4 lg:flex-row lg:items-stretch lg:gap-8 xl:gap-10">
          <div className="flex min-h-0 min-w-0 w-full flex-1 flex-col gap-4">
            <div className="space-y-4">
              <div className="rounded-xl bg-[var(--button)] px-4 py-4 sm:px-6 sm:py-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-[12px] font-semibold uppercase tracking-wider text-[var(--button-text)] sm:text-[13px]">
                    Use standard variant
                  </h2>
                  <div className="flex min-w-0 w-full max-w-xs rounded-lg bg-white/15 p-0.5">
                    <button
                      type="button"
                      className={standardVariantSegmentBtn(standardVariantOn)}
                      onClick={() => {
                        setState({ ...AGENT_TONE_DEFAULTS });
                        setStandardVariantOn(true);
                      }}
                    >
                      On
                    </button>
                    <button
                      type="button"
                      className={standardVariantSegmentBtn(!standardVariantOn)}
                      onClick={() => setStandardVariantOn(false)}
                    >
                      Off
                    </button>
                  </div>
                </div>
              </div>

              <CollapsibleSection id="voice" title="Agent voice" open={sectionsOpen.voice} onToggle={() => setSectionsOpen((p) => ({ ...p, voice: !p.voice }))} collapsedSummary={TONE_OPTIONS.find((o) => o.id === state.tonePreset)?.title ?? "Choose voice"}>
                <div className="grid gap-2 p-3 sm:grid-cols-2 sm:p-4">
                  {TONE_OPTIONS.map((opt) => (
                    <ChoiceCard key={opt.id} selected={state.tonePreset === opt.id} onSelect={() => update({ tonePreset: opt.id })} title={opt.title} description={opt.description} />
                  ))}
                </div>
              </CollapsibleSection>

              <CollapsibleSection id="sales" title="Sales tone" open={sectionsOpen.sales} onToggle={() => setSectionsOpen((p) => ({ ...p, sales: !p.sales }))} collapsedSummary={SALES_OPTIONS.find((o) => o.id === state.salesIntensity)?.title ?? "Choose intensity"}>
                <div className="space-y-2 p-3 sm:p-4">
                  {SALES_OPTIONS.map((opt) => (
                    <ChoiceCard key={opt.id} selected={state.salesIntensity === opt.id} onSelect={() => update({ salesIntensity: opt.id })} title={opt.title} description={opt.description} badge={opt.recommended ? "Recommended" : undefined} />
                  ))}
                </div>
              </CollapsibleSection>

              <CollapsibleSection id="style" title="Language & format" open={sectionsOpen.style} onToggle={() => setSectionsOpen((p) => ({ ...p, style: !p.style }))} collapsedSummary={((state.welcomeMessage ?? "").trim() ? "Custom welcome" : "Default welcome") + ((state.customSystemPrompt ?? "").trim() ? " · custom prompt" : "")}>
                <div className="divide-y divide-[var(--accent-minimal)]">
                  <div className="grid gap-2.5 px-3 py-3.5 sm:grid-cols-[7.5rem_minmax(0,1fr)] sm:px-5 sm:py-4">
                    <FieldLabel htmlFor="welcome-message">Welcome message</FieldLabel>
                    <div className="max-w-xl space-y-2">
                      <textarea id="welcome-message" rows={3} value={state.welcomeMessage ?? ""} onChange={(e) => update({ welcomeMessage: e.target.value.slice(0, 500) })} placeholder={welcomePlaceholder} className={`${inputClass} min-h-[4.5rem] resize-y leading-relaxed`} />
                    </div>
                  </div>
                  <div className="grid gap-2.5 px-3 py-3.5 sm:grid-cols-[7.5rem_minmax(0,1fr)] sm:px-5 sm:py-4">
                    <FieldLabel htmlFor="custom-system-prompt">Custom system prompt</FieldLabel>
                    <div className="max-w-xl space-y-2">
                      <textarea id="custom-system-prompt" rows={6} value={state.customSystemPrompt ?? ""} onChange={(e) => update({ customSystemPrompt: e.target.value.slice(0, MAX_CUSTOM_SYSTEM_PROMPT_LENGTH) })} className={`${inputClass} min-h-[7.5rem] resize-y font-mono text-[12px] leading-relaxed`} />
                    </div>
                  </div>
                </div>
              </CollapsibleSection>
            </div>

            <div className="flex flex-col gap-3 rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--accent)]/12 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <p className="text-[12px] text-[var(--foreground)]/78">
                {!cloudLoaded ? "Syncing cloud settings..." : isDirty ? "You have unsaved changes." : "Nothing pending - your saved tone settings are up to date."}
              </p>
              <button type="button" onClick={handleSave} disabled={!isDirty} className="inline-flex shrink-0 items-center justify-center rounded-[8px] bg-[var(--button)] px-5 py-2.5 text-[13px] font-medium text-[var(--button-text)] disabled:opacity-40">Save</button>
            </div>
          </div>

          <aside className="flex min-h-0 w-full min-w-0 flex-1 flex-col lg:flex-none lg:w-[392px] lg:sticky lg:top-5">
            {cloudLoaded ? (
              <ConverdAgentWidget branding={brandingForPreview} tonePreview={tonePreview} />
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
      <AgentSettingsSaveSuccessModal open={saveSuccessOpen} onClose={() => setSaveSuccessOpen(false)} />
    </div>
  );
}
