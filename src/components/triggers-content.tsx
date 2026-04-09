"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Plus, Sparkles, X } from "lucide-react";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { AgentSettingsSaveSuccessModal } from "@/components/agent-settings-save-success-modal";
import { DashboardPageHeader } from "@/components/dashboard-page-header";
import {
  useRegisterAgentUnsavedGuard,
  useWarnBeforeUnloadWhenDirty,
} from "@/contexts/agent-unsaved-navigation-context";
import { loadSiteKnowledge } from "@/lib/agent-site-knowledge";
import { CONVERD_ACTIVE_ORG_CHANGED_EVENT } from "@/lib/converd-dashboard-events";
import { loadTriggers, saveTriggers } from "@/lib/triggers-storage";
import {
  AGENT_TRIGGERS_DEFAULTS,
  type AgentTriggersState,
  type PageTriggerRule,
} from "@/lib/user-data";
import { fetchUserDataWithOwner, saveUserDataSection } from "@/lib/user-data-client";
import { applyConverdUserDataToAgentCaches } from "@/lib/user-data-local-sync";

/** Alias for readability in this file (matches `AGENT_TRIGGERS_DEFAULTS` from server schema). */
const DEFAULTS = AGENT_TRIGGERS_DEFAULTS;

export type { AgentTriggersState, PageTriggerRule };

function cloneAgentTriggersDefaults(): AgentTriggersState {
  return {
    exitIntentEnabled: DEFAULTS.exitIntentEnabled,
    exitIntentMessage: DEFAULTS.exitIntentMessage,
    oncePerSession: DEFAULTS.oncePerSession,
    dontOpenOnMobile: DEFAULTS.dontOpenOnMobile,
    useStandardTriggers: true,
    pageRules: DEFAULTS.pageRules.map((r) => ({ ...r })),
  };
}

function clampInt(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, Math.round(n)));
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

function CollapsibleSection({
  id,
  title,
  description,
  collapsedSummary,
  open,
  onToggle,
  children,
}: {
  id: string;
  title: string;
  description?: ReactNode;
  collapsedSummary: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const triggerId = `triggers-section-${id}-trigger`;
  const panelId = `triggers-section-${id}-panel`;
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
          <h2
            className={`font-semibold uppercase tracking-wider text-[var(--foreground)]/72 ${
              collapsed ? "text-[12px] sm:text-[13px]" : "text-[11px]"
            }`}
          >
            {title}
          </h2>
          {open && description ? (
            <div className="mt-1 text-[12px] leading-snug text-[var(--foreground)]/78">
              {description}
            </div>
          ) : null}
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

function newRuleId(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `rule-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

type PathSelectOption = { value: string; label: string };

function PathSelectDropdown({
  options,
  value,
  onChange,
  triggerClassName,
  autoFocus,
}: {
  options: PathSelectOption[];
  value: string;
  onChange: (path: string) => void;
  triggerClassName: string;
  autoFocus?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listId = useId();

  const selected = useMemo(
    () => options.find((o) => o.value === value) ?? options[0],
    [options, value],
  );

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  useEffect(() => {
    if (autoFocus && triggerRef.current) {
      triggerRef.current.focus();
    }
  }, [autoFocus]);

  return (
    <div ref={rootRef} className="relative min-w-0">
      <button
        ref={triggerRef}
        type="button"
        id="add-rule-path"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((o) => !o)}
        className={triggerClassName}
      >
        <span className="min-w-0 flex-1 truncate text-left">
          {selected?.label ?? "Select path"}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[var(--foreground)]/72 transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden
        />
      </button>
      <AnimatePresence>
        {open ? (
          <motion.ul
            key="path-dropdown-list"
            id={listId}
            role="listbox"
            aria-label="Page path"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="absolute left-0 right-0 top-[calc(100%+0.25rem)] z-20 max-h-[min(14rem,45dvh)] overflow-y-auto overscroll-y-contain rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--background)] py-1 shadow-lg ring-1 ring-[var(--foreground)]/[0.06]"
          >
            {options.map((opt) => {
              const isActive = opt.value === value;
              return (
                <li key={opt.value} role="presentation">
                  <button
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    onClick={() => {
                      onChange(opt.value.slice(0, 512));
                      setOpen(false);
                    }}
                    className={`flex w-full min-w-0 items-center gap-2 px-2.5 py-2 text-left text-[13px] transition-colors ${
                      isActive
                        ? "bg-[var(--accent)]/50 font-medium text-[var(--foreground)]"
                        : "text-[var(--foreground)] hover:bg-[var(--accent)]/35"
                    }`}
                  >
                    <span className="min-w-0 flex-1 truncate">{opt.label}</span>
                  </button>
                </li>
              );
            })}
          </motion.ul>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

const FALLBACK_PATH_OPTIONS: PathSelectOption[] = [
  { value: "/", label: "/ · Home" },
  { value: "/features", label: "/features · Features & benefits" },
  { value: "/pricing", label: "/pricing · Pricing & plans" },
  { value: "/about", label: "/about · About the company" },
  { value: "/contact", label: "/contact · Contact" },
  { value: "/legal", label: "/legal · Legal & imprint" },
];

/** Normalize site knowledge or rule paths to a pathname (e.g. `/pricing`). */
function pathValueFromSitePage(raw: string): string {
  const t = raw.trim();
  if (!t) return "/";
  try {
    if (/^https?:\/\//i.test(t)) {
      const u = new URL(t);
      const p = u.pathname;
      return p && p !== "" ? p : "/";
    }
  } catch {
    /* use as path */
  }
  return t.startsWith("/") ? t : `/${t}`;
}

function getPathSelectOptions(): PathSelectOption[] {
  const sk = loadSiteKnowledge();
  if (sk?.pages?.length) {
    const byPath = new Map<string, string>();
    for (const page of sk.pages) {
      const pathname = pathValueFromSitePage(page.path);
      if (!byPath.has(pathname)) {
        byPath.set(pathname, page.title?.trim() || pathname);
      }
    }
    return [...byPath.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([value, title]) => ({
        value,
        label: `${value} · ${title}`,
      }));
  }
  return FALLBACK_PATH_OPTIONS.map((o) => ({ ...o }));
}

const ADD_RULE_DRAFT_DEFAULT = {
  path: "/",
  seconds: 20,
  firstMessage: "",
  scrollDepthEnabled: false,
  scrollDepthPercent: 60,
} as const;

type AddRuleDraft = {
  path: string;
  seconds: number;
  firstMessage: string;
  scrollDepthEnabled: boolean;
  scrollDepthPercent: number;
};

type TriggerSectionKey = "pageRules" | "exitIntent";

const TRIGGER_SECTIONS_INITIAL: Record<TriggerSectionKey, boolean> = {
  pageRules: false,
  exitIntent: false,
};

export function TriggersContent() {
  const [state, setState] = useState<AgentTriggersState>(() => loadTriggers());
  const [savedJson, setSavedJson] = useState(() =>
    JSON.stringify(loadTriggers()),
  );
  const [standardPresetPending, setStandardPresetPending] = useState(false);
  const [sectionsOpen, setSectionsOpen] = useState<
    Record<TriggerSectionKey, boolean>
  >(TRIGGER_SECTIONS_INITIAL);
  const [saveSuccessOpen, setSaveSuccessOpen] = useState(false);
  const [cloudLoaded, setCloudLoaded] = useState(false);
  const [addRuleOpen, setAddRuleOpen] = useState(false);
  const [addPathOptions, setAddPathOptions] = useState<PathSelectOption[]>(
    () => getPathSelectOptions(),
  );
  const [addDraft, setAddDraft] = useState<AddRuleDraft>(() => ({
    ...ADD_RULE_DRAFT_DEFAULT,
  }));
  const [recentlyAddedRuleId, setRecentlyAddedRuleId] = useState<string | null>(
    null,
  );

  const isDirty = useMemo(
    () => JSON.stringify(state) !== savedJson,
    [state, savedJson],
  );

  const toggleSection = useCallback((key: TriggerSectionKey) => {
    setSectionsOpen((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const standardVariantOn = state.useStandardTriggers !== false;

  const collapsedPageRulesSummary = useMemo(() => {
    const n = state.pageRules.length;
    if (n === 0) {
      return "No page rules — open to add or turn on standard variant.";
    }
    const paths = state.pageRules.slice(0, 3).map((r) => r.path);
    const more = n > 3 ? ` +${n - 3} more` : "";
    return `${n} rule${n === 1 ? "" : "s"}: ${paths.join(", ")}${more}.`;
  }, [state.pageRules]);

  const collapsedExitSummary = useMemo(() => {
    if (!state.exitIntentEnabled) return "Exit intent off.";
    const msg = state.exitIntentMessage.trim();
    const base = msg || DEFAULTS.exitIntentMessage;
    const preview = base.length > 52 ? `${base.slice(0, 52)}…` : base;
    return `Exit intent on — “${preview}”.`;
  }, [state.exitIntentEnabled, state.exitIntentMessage]);

  const update = useCallback((patch: Partial<AgentTriggersState>) => {
    setState((prev) => ({
      ...prev,
      ...patch,
      useStandardTriggers: false,
    }));
  }, []);

  const updateRule = useCallback(
    (id: string, patch: Partial<PageTriggerRule>) => {
      setState((prev) => ({
        ...prev,
        useStandardTriggers: false,
        pageRules: prev.pageRules.map((r) =>
          r.id === id ? { ...r, ...patch, aiSuggested: false } : r,
        ),
      }));
    },
    [],
  );

  const removeRule = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      useStandardTriggers: false,
      pageRules: prev.pageRules.filter((r) => r.id !== id),
    }));
  }, []);

  const applyStandardPreset = useCallback(async () => {
    setStandardPresetPending(true);
    try {
      let next = cloneAgentTriggersDefaults();
      const sk = loadSiteKnowledge();
      if (sk?.pages?.length) {
        try {
          const res = await fetch("/api/ai/trigger-suggestions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ knowledge: sk }),
          });
          if (res.ok) {
            const body = (await res.json()) as { data?: AgentTriggersState };
            if (body.data) {
              next = {
                ...body.data,
                useStandardTriggers: true,
                exitIntentEnabled: false,
                exitIntentMessage: DEFAULTS.exitIntentMessage,
              };
            }
          }
        } catch {
          /* keep defaults */
        }
      }
      setState(next);
    } finally {
      setStandardPresetPending(false);
    }
  }, []);

  const handleSave = useCallback(() => {
    saveTriggers(state);
    void saveUserDataSection("triggers", state);
    setSavedJson(JSON.stringify(state));
    setSaveSuccessOpen(true);
  }, [state]);

  const hydrateTriggersFromCloud = useCallback(async () => {
    const payload = await fetchUserDataWithOwner();
    if (payload) {
      applyConverdUserDataToAgentCaches(payload.data, payload.userId, {
        dispatchEvent: false,
      });
      const t = loadTriggers();
      setState(t);
      setSavedJson(JSON.stringify(t));
    }
    setCloudLoaded(true);
  }, []);

  useEffect(() => {
    void hydrateTriggersFromCloud();
  }, [hydrateTriggersFromCloud]);

  useEffect(() => {
    function onActiveOrgChanged() {
      void hydrateTriggersFromCloud();
    }
    window.addEventListener(CONVERD_ACTIVE_ORG_CHANGED_EVENT, onActiveOrgChanged);
    return () =>
      window.removeEventListener(CONVERD_ACTIVE_ORG_CHANGED_EVENT, onActiveOrgChanged);
  }, [hydrateTriggersFromCloud]);

  const discard = useCallback(() => {
    const t = loadTriggers();
    setState(t);
    setSavedJson(JSON.stringify(t));
  }, []);

  useRegisterAgentUnsavedGuard(isDirty, discard);
  useWarnBeforeUnloadWhenDirty(isDirty);

  const openAddRuleModal = useCallback(() => {
    const opts = getPathSelectOptions();
    setAddPathOptions(opts);
    const firstPath = opts[0]?.value ?? "/";
    setAddDraft({ ...ADD_RULE_DRAFT_DEFAULT, path: firstPath });
    setAddRuleOpen(true);
  }, []);

  const closeAddRuleModal = useCallback(() => {
    setAddRuleOpen(false);
  }, []);

  const confirmAddPageRule = useCallback(() => {
    const trimmed = addDraft.path.trim().slice(0, 512);
    const path = addPathOptions.some((o) => o.value === trimmed)
      ? trimmed
      : (addPathOptions[0]?.value ?? "/");
    const id = newRuleId();
    setState((prev) => ({
      ...prev,
      useStandardTriggers: false,
      pageRules: [
        ...prev.pageRules,
        {
          id,
          path,
          seconds: clampInt(addDraft.seconds, 1, 3600),
          firstMessage: addDraft.firstMessage.slice(0, 2000),
          scrollDepthEnabled: addDraft.scrollDepthEnabled,
          scrollDepthPercent: clampInt(addDraft.scrollDepthPercent, 1, 100),
          aiSuggested: false,
        },
      ],
    }));
    setRecentlyAddedRuleId(id);
    window.setTimeout(() => setRecentlyAddedRuleId(null), 700);
    setAddRuleOpen(false);
  }, [addDraft, addPathOptions]);

  useEffect(() => {
    if (!addRuleOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAddRuleOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [addRuleOpen]);

  const inputClass =
    "w-full min-w-0 rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--background)] px-2.5 py-2 text-[13px] text-[var(--foreground)] outline-none transition-shadow placeholder:text-[var(--foreground)]/58 focus:border-[var(--foreground)]/20 focus:ring-1 focus:ring-inset focus:ring-[var(--foreground)]/12";

  const pathDropdownTriggerClass = `${inputClass} flex min-w-0 w-full cursor-pointer items-center justify-between gap-2 text-left font-sans`;

  const numberBoxClass =
    "w-14 shrink-0 rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--background)] px-2 py-1.5 text-center text-[13px] tabular-nums text-[var(--foreground)] outline-none focus:border-[var(--foreground)]/20 focus:ring-1 focus:ring-inset focus:ring-[var(--foreground)]/12 sm:w-16";

  const segmentBtn = (active: boolean) =>
    `flex min-h-8 min-w-0 flex-1 items-center justify-center rounded-[6px] px-2 py-1.5 text-[12px] transition-[color,box-shadow,font-weight] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--foreground)]/15 ${
      active
        ? "bg-[var(--background)] font-semibold text-[var(--foreground)] shadow-sm ring-1 ring-inset ring-[var(--foreground)]/18"
        : "font-medium text-[var(--foreground)]/70 hover:text-[var(--foreground)]"
    }`;

  /** Segment control on sign-in–style gray pill (`--button` / `--button-text`). */
  const standardVariantSegmentBtn = (active: boolean) =>
    `flex min-h-8 min-w-0 flex-1 items-center justify-center rounded-md px-2 py-1.5 text-[12px] transition-[color,background-color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/35 disabled:opacity-50 ${
      active
        ? "bg-[var(--button-text)] font-semibold text-[var(--button)] shadow-sm"
        : "font-medium text-[var(--button-text)]/95 hover:bg-white/10 hover:text-[var(--button-text)]"
    }`;

  return (
    <div className="px-4 py-5 pb-8 sm:px-5 sm:py-6 md:px-6 md:py-8">
      <div className="mx-auto max-w-3xl">
        <DashboardPageHeader
          title="Triggers"
          description="Page rules, exit intent, and session limits. Save to sync to the cloud."
          actions={
            <Link
              href="/dashboard/agent/triggers/preview"
              className="inline-flex items-center rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--background)] px-3 py-2 text-[13px] font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--accent)]/50"
            >
              Live preview
            </Link>
          }
        />

        <div className="space-y-4">
          <div className="rounded-xl bg-[var(--button)] px-4 py-4 sm:px-6 sm:py-5">
            <div className="flex w-full flex-wrap items-center justify-between gap-3 sm:gap-4">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                <h2 className="text-[12px] font-semibold uppercase tracking-wider text-[var(--button-text)] sm:text-[13px]">
                  Use standard trigger settings
                </h2>
                <span className="shrink-0 rounded-md border border-white/25 bg-white/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-[var(--button-text)]">
                  Best conversion
                </span>
              </div>
              <div className="flex min-w-0 w-full max-w-xs rounded-lg bg-white/15 p-0.5">
                <button
                  type="button"
                  disabled={standardPresetPending}
                  className={standardVariantSegmentBtn(standardVariantOn)}
                  onClick={() => void applyStandardPreset()}
                >
                  On
                </button>
                <button
                  type="button"
                  disabled={standardPresetPending}
                  className={standardVariantSegmentBtn(!standardVariantOn)}
                  onClick={() =>
                    setState((prev) => ({
                      ...prev,
                      useStandardTriggers: false,
                      pageRules: prev.pageRules.filter((r) => !r.aiSuggested),
                    }))
                  }
                >
                  Off
                </button>
              </div>
            </div>
          </div>

          <CollapsibleSection
            id="page-rules"
            title="Page-specific triggers"
            description="Time-based (and optional scroll) open rules per path."
            collapsedSummary={collapsedPageRulesSummary}
            open={sectionsOpen.pageRules}
            onToggle={() => toggleSection("pageRules")}
          >
            <div className="flex flex-wrap items-center justify-end gap-3 border-b border-[var(--accent-minimal)] px-3 py-3 sm:px-5">
              <button
                type="button"
                onClick={openAddRuleModal}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--accent)]/40 px-3 py-2 text-[12px] font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--accent)]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--foreground)]/15"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden />
                Add page rule
              </button>
            </div>
            <div className="space-y-3 p-3 sm:p-4">
              {state.pageRules.length === 0 ? (
                <p className="text-[12px] text-[var(--foreground)]/75">
                  No rules — add one for a path.
                </p>
              ) : (
                state.pageRules.map((rule) => (
                  <motion.div
                    key={rule.id}
                    initial={
                      recentlyAddedRuleId === rule.id
                        ? { opacity: 0, y: 10, scale: 0.985 }
                        : false
                    }
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{
                      duration: 0.4,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className={`rounded-[8px] border bg-[var(--accent)]/15 p-3 sm:p-4 ${
                      rule.aiSuggested
                        ? "border-[var(--foreground)]/15 ring-1 ring-[var(--foreground)]/[0.06]"
                        : "border-[var(--accent-minimal)]"
                    }`}
                  >
                    {rule.aiSuggested ? (
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-[8px] border border-[var(--foreground)]/12 bg-[var(--background)]/80 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--foreground)]/88">
                          <Sparkles
                            className="h-3 w-3 shrink-0 text-[var(--foreground)]/75"
                            aria-hidden
                          />
                          AI suggestion
                        </span>
                      </div>
                    ) : null}
                    <div className="flex min-w-0 items-start justify-between gap-2">
                      <label className="sr-only" htmlFor={`path-${rule.id}`}>
                        Page path
                      </label>
                      <input
                        id={`path-${rule.id}`}
                        value={rule.path}
                        onChange={(e) =>
                          updateRule(rule.id, {
                            path: e.target.value.slice(0, 512),
                          })
                        }
                        className={`${inputClass} min-w-0 flex-1 font-mono text-[12px]`}
                        placeholder="/pricing"
                        spellCheck={false}
                      />
                      <button
                        type="button"
                        onClick={() => removeRule(rule.id)}
                        className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-transparent text-[var(--foreground)]/72 transition-colors hover:border-[var(--accent-minimal)] hover:bg-[var(--background)] hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--foreground)]/15"
                        aria-label="Remove page rule"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-[var(--foreground)]">
                      <span>Open after</span>
                      <input
                        type="number"
                        min={1}
                        max={3600}
                        value={rule.seconds}
                        onChange={(e) =>
                          updateRule(rule.id, {
                            seconds: clampInt(Number(e.target.value), 1, 3600),
                          })
                        }
                        className={numberBoxClass}
                        aria-label="Seconds before open on this page"
                      />
                      <span>seconds</span>
                    </p>
                    <div className="mt-3 grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-3">
                      <FieldLabel>Also at scroll depth</FieldLabel>
                      <div className="inline-flex w-full max-w-[9rem] rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--accent)]/25 p-0.5 sm:justify-self-end">
                        <button
                          type="button"
                          className={segmentBtn(!rule.scrollDepthEnabled)}
                          onClick={() =>
                            updateRule(rule.id, { scrollDepthEnabled: false })
                          }
                        >
                          Off
                        </button>
                        <button
                          type="button"
                          className={segmentBtn(rule.scrollDepthEnabled)}
                          onClick={() =>
                            updateRule(rule.id, { scrollDepthEnabled: true })
                          }
                        >
                          On
                        </button>
                      </div>
                    </div>
                    {rule.scrollDepthEnabled ? (
                      <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-[var(--foreground)]">
                        <span>When scrolled</span>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={rule.scrollDepthPercent}
                          onChange={(e) =>
                            updateRule(rule.id, {
                              scrollDepthPercent: clampInt(
                                Number(e.target.value),
                                1,
                                100,
                              ),
                            })
                          }
                          className={numberBoxClass}
                          aria-label="Scroll depth percent for this page"
                        />
                        <span>% · first wins vs time</span>
                      </p>
                    ) : null}
                    <div className="mt-3 grid min-w-0 gap-1.5">
                      <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--foreground)]/75">
                        First message
                      </span>
                      <textarea
                        rows={2}
                        value={rule.firstMessage}
                        onChange={(e) =>
                          updateRule(rule.id, {
                            firstMessage: e.target.value.slice(0, 2000),
                          })
                        }
                        className={`${inputClass} min-h-[4rem] resize-y`}
                        placeholder="First message on this path"
                      />
                    </div>
                  </motion.div>
                ))
              )}
            </div>
          </CollapsibleSection>

          <CollapsibleSection
            id="exit-intent"
            title="Exit intent"
            description="Message when the visitor moves to leave the page."
            collapsedSummary={collapsedExitSummary}
            open={sectionsOpen.exitIntent}
            onToggle={() => toggleSection("exitIntent")}
          >
            <div className="space-y-4 p-3 sm:p-4">
              <div className="grid min-w-0 gap-2.5 sm:grid-cols-[6rem_minmax(0,1fr)] sm:items-center sm:gap-4">
                <FieldLabel>Exit intent</FieldLabel>
                <div className="inline-flex w-full max-w-xs rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--accent)]/25 p-0.5">
                  <button
                    type="button"
                    className={segmentBtn(state.exitIntentEnabled)}
                    onClick={() => update({ exitIntentEnabled: true })}
                  >
                    On
                  </button>
                  <button
                    type="button"
                    className={segmentBtn(!state.exitIntentEnabled)}
                    onClick={() => update({ exitIntentEnabled: false })}
                  >
                    Off
                  </button>
                </div>
              </div>
              <div className="grid min-w-0 gap-1.5 sm:grid-cols-[6rem_minmax(0,1fr)] sm:items-start sm:gap-4">
                <FieldLabel htmlFor="exit-msg">First message</FieldLabel>
                <div className="min-w-0">
                  <textarea
                    id="exit-msg"
                    rows={2}
                    disabled={!state.exitIntentEnabled}
                    value={state.exitIntentMessage}
                    onChange={(e) =>
                      update({
                        exitIntentMessage: e.target.value.slice(0, 2000),
                      })
                    }
                    className={`${inputClass} min-h-[4rem] resize-y ${!state.exitIntentEnabled ? "opacity-50" : ""}`}
                    placeholder="Before you go — what was missing?"
                  />
                </div>
              </div>
            </div>
          </CollapsibleSection>

        </div>

        <div className="mt-4 flex flex-col gap-3 rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--accent)]/12 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <p className="text-[12px] text-[var(--foreground)]/78">
            {!cloudLoaded
              ? "Syncing cloud settings..."
              : isDirty
              ? "You have unsaved changes."
              : "Nothing pending — your saved triggers are up to date."}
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

      <AgentSettingsSaveSuccessModal
        open={saveSuccessOpen}
        onClose={() => setSaveSuccessOpen(false)}
      />

      <AnimatePresence>
        {addRuleOpen ? (
          <motion.div
            key="add-rule-overlay"
            role="presentation"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-[100] flex min-h-0 flex-col justify-end bg-[var(--foreground)]/25 p-0 pb-[env(safe-area-inset-bottom)] backdrop-blur-[2px] sm:items-center sm:justify-center sm:p-4"
            onClick={closeAddRuleModal}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="add-rule-title"
              initial={{ opacity: 0, y: 28 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 18 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="flex max-h-[min(92dvh,calc(100dvh-0.5rem))] w-full max-w-md flex-col rounded-t-[8px] border border-[var(--accent-minimal)] border-b-0 bg-[var(--background)] shadow-lg ring-1 ring-[var(--foreground)]/[0.04] sm:max-h-[min(85dvh,34rem)] sm:rounded-[8px] sm:border-b"
              onClick={(e) => e.stopPropagation()}
            >
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--accent-minimal)] px-4 py-3 sm:px-5">
              <h2
                id="add-rule-title"
                className="text-sm font-semibold text-[var(--foreground)]"
              >
                Add page rule
              </h2>
              <button
                type="button"
                onClick={closeAddRuleModal}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] text-[var(--foreground)]/75 transition-colors hover:bg-[var(--accent)]/60 hover:text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--foreground)]/15"
                aria-label="Close"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-y-contain p-4 sm:p-5">
              <div className="grid min-w-0 gap-1.5">
                <FieldLabel htmlFor="add-rule-path">Path</FieldLabel>
                <PathSelectDropdown
                  options={addPathOptions}
                  value={addDraft.path}
                  onChange={(path) =>
                    setAddDraft((d) => ({ ...d, path: path.slice(0, 512) }))
                  }
                  triggerClassName={pathDropdownTriggerClass}
                  autoFocus
                />
              </div>
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-[var(--foreground)]">
                <span>Open after</span>
                <input
                  type="number"
                  min={1}
                  max={3600}
                  value={addDraft.seconds}
                  onChange={(e) =>
                    setAddDraft((d) => ({
                      ...d,
                      seconds: clampInt(Number(e.target.value), 1, 3600),
                    }))
                  }
                  className={numberBoxClass}
                  aria-label="Seconds before open"
                />
                <span>seconds</span>
              </p>
              <div className="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-3">
                <FieldLabel>Also at scroll depth</FieldLabel>
                <div className="inline-flex w-full max-w-[9rem] rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--accent)]/25 p-0.5 sm:justify-self-end">
                  <button
                    type="button"
                    className={segmentBtn(!addDraft.scrollDepthEnabled)}
                    onClick={() =>
                      setAddDraft((d) => ({
                        ...d,
                        scrollDepthEnabled: false,
                      }))
                    }
                  >
                    Off
                  </button>
                  <button
                    type="button"
                    className={segmentBtn(addDraft.scrollDepthEnabled)}
                    onClick={() =>
                      setAddDraft((d) => ({
                        ...d,
                        scrollDepthEnabled: true,
                      }))
                    }
                  >
                    On
                  </button>
                </div>
              </div>
              {addDraft.scrollDepthEnabled ? (
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-[var(--foreground)]">
                  <span>When scrolled</span>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={addDraft.scrollDepthPercent}
                    onChange={(e) =>
                      setAddDraft((d) => ({
                        ...d,
                        scrollDepthPercent: clampInt(
                          Number(e.target.value),
                          1,
                          100,
                        ),
                      }))
                    }
                    className={numberBoxClass}
                    aria-label="Scroll depth percent"
                  />
                  <span>% · first wins vs time</span>
                </p>
              ) : null}
              <div className="grid min-w-0 gap-1.5">
                <FieldLabel htmlFor="add-rule-msg">First message</FieldLabel>
                <textarea
                  id="add-rule-msg"
                  rows={3}
                  value={addDraft.firstMessage}
                  onChange={(e) =>
                    setAddDraft((d) => ({
                      ...d,
                      firstMessage: e.target.value.slice(0, 2000),
                    }))
                  }
                  className={`${inputClass} min-h-[5rem] resize-y`}
                  placeholder="First message on this path"
                />
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-[var(--accent-minimal)] px-4 py-3 sm:px-5">
              <button
                type="button"
                onClick={closeAddRuleModal}
                className="rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--background)] px-4 py-2 text-[13px] font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--accent)]/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--foreground)]/15"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmAddPageRule}
                className="rounded-[8px] bg-[var(--button)] px-4 py-2 text-[13px] font-medium text-[var(--button-text)] transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--foreground)]/15"
              >
                Add rule
              </button>
            </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
