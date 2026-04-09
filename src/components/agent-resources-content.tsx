"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import {
  ArrowsClockwise,
  CaretRight,
  CheckCircle,
  FileText,
  Files,
  GlobeHemisphereWest,
  MagicWand,
  Scan,
  Shield,
  Spinner,
  Trash,
  TreeStructure,
  UploadSimple,
  FloppyDisk,
  Warning,
} from "@phosphor-icons/react";
import type { AgentResourceFile } from "@/lib/agent-resource-files";
import {
  addResourceFilesFromInput,
  loadResourceFiles,
  persistResourceFiles,
  removeResourceFile,
} from "@/lib/agent-resource-files";
import type { SiteKnowledgeState } from "@/lib/agent-site-knowledge";
import {
  buildSiteKnowledgeFromUrl,
  clearSiteKnowledge,
  loadSiteKnowledge,
  persistSiteKnowledge,
} from "@/lib/agent-site-knowledge";
import { DashboardPageHeader } from "@/components/dashboard-page-header";
import { KnowledgeAlertBlinkDot } from "@/components/knowledge-alert-blink-dot";
import { saveBranding } from "@/lib/agent-branding";
import {
  getKnowledgeAlertsIgnoredSnapshot,
  setKnowledgeAlertsIgnoredSnapshot,
} from "@/lib/agent-session-cache";
import {
  buildKnowledgeIgnoreSnapshot,
  collectKnowledgeAlerts,
  isKnowledgeAlertsIgnoredForSnapshot,
} from "@/lib/knowledge-gap-warnings";
import type { ConverdUserData } from "@/lib/user-data";
import {
  fetchUserData,
  fetchUserDataWithOwner,
  saveUserDataSection,
} from "@/lib/user-data-client";
import { applyConverdUserDataToAgentLocalCaches } from "@/lib/user-data-local-sync";

function kindLabel(kind: SiteKnowledgeState["pages"][0]["kind"]): string {
  switch (kind) {
    case "marketing":
      return "Marketing";
    case "conversion":
      return "Conversion";
    case "legal":
      return "Legal";
    case "support":
      return "Support";
    default:
      return kind;
  }
}

function kindStyles(kind: SiteKnowledgeState["pages"][0]["kind"]): string {
  switch (kind) {
    case "marketing":
      return "bg-[var(--accent)] text-[var(--foreground)]/80 ring-1 ring-[var(--accent-minimal)]";
    case "conversion":
      return "bg-emerald-950/10 text-emerald-900/90 ring-1 ring-emerald-800/15";
    case "legal":
      return "bg-[var(--foreground)]/8 text-[var(--foreground)]/75 ring-1 ring-[var(--foreground)]/12";
    case "support":
      return "bg-sky-950/8 text-sky-900/90 ring-1 ring-sky-800/12";
    default:
      return "bg-[var(--accent)] text-[var(--foreground)]/80";
  }
}

function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

/** Server can take a while; cap wait so the UI never spins forever. */
const COMPRESS_API_TIMEOUT_MS = 240_000;

async function fetchCompressKnowledge(): Promise<Response> {
  const ac = new AbortController();
  const tid = window.setTimeout(() => ac.abort(), COMPRESS_API_TIMEOUT_MS);
  try {
    return await fetch("/api/ai/compress-knowledge", {
      method: "POST",
      credentials: "same-origin",
      signal: ac.signal,
    });
  } finally {
    window.clearTimeout(tid);
  }
}

function isAbortError(e: unknown): boolean {
  return (
    e instanceof DOMException && e.name === "AbortError"
  ) || (e instanceof Error && e.name === "AbortError");
}

export function AgentResourcesContent() {
  const [mounted, setMounted] = useState(false);
  const [knowledge, setKnowledge] = useState<SiteKnowledgeState | null>(null);
  const [files, setFiles] = useState<AgentResourceFile[]>([]);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [expandedFileId, setExpandedFileId] = useState<string | null>(null);
  const [reanalyzeBusy, setReanalyzeBusy] = useState(false);
  const [reanalyzeError, setReanalyzeError] = useState<string | null>(null);
  /** Editable Markdown — widget reads this from aiKnowledge.compressed (site + PDFs after compress, or your edits). */
  const [knowledgeText, setKnowledgeText] = useState("");
  const [knowledgeLastSavedSnapshot, setKnowledgeLastSavedSnapshot] = useState("");
  const [knowledgeUpdatedAt, setKnowledgeUpdatedAt] = useState<string | null>(null);
  /** Default open so the generated brief is visible after re-analyze / compress without an extra click. */
  const [knowledgePreviewOpen, setKnowledgePreviewOpen] = useState(true);
  const [knowledgeBriefBusy, setKnowledgeBriefBusy] = useState(false);
  const [knowledgeBriefError, setKnowledgeBriefError] = useState<string | null>(null);
  const [knowledgeRefreshError, setKnowledgeRefreshError] = useState<string | null>(null);
  const [knowledgeSaveBusy, setKnowledgeSaveBusy] = useState(false);
  const [knowledgeSaveError, setKnowledgeSaveError] = useState<string | null>(null);
  /** Full server snapshot for gap alerts (not local unsaved textarea). */
  const [alertUserData, setAlertUserData] = useState<ConverdUserData | null>(null);
  const [ignoredAlertsSnapshot, setIgnoredAlertsSnapshot] = useState<string | null>(null);
  const reanalyzeLockRef = useRef(false);
  const mountedRef = useRef(true);
  const inputRef = useRef<HTMLInputElement>(null);
  const filesRef = useRef<AgentResourceFile[]>([]);
  /** False until first `/api/user-data` load — avoids flashing stale session data before cloud hydrate. */
  const [cloudSynced, setCloudSynced] = useState(false);

  useEffect(() => {
    setMounted(true);
    mountedRef.current = true;
    const initial = loadResourceFiles();
    filesRef.current = initial;
    setFiles(initial);
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const applyKnowledgeFromServer = useCallback((userData: ConverdUserData) => {
    const c = userData.aiKnowledge?.compressed ?? "";
    setKnowledgeText(c);
    setKnowledgeLastSavedSnapshot(c);
    setKnowledgeUpdatedAt(userData.aiKnowledge?.updatedAt ?? null);
    setAlertUserData(userData);
    if (userData.siteKnowledge) {
      persistSiteKnowledge(userData.siteKnowledge);
      setKnowledge(userData.siteKnowledge);
    } else {
      const local = loadSiteKnowledge();
      if (local) {
        setKnowledge(local);
      } else {
        clearSiteKnowledge();
        setKnowledge(null);
      }
    }
  }, []);

  const knowledgeDirty = useMemo(
    () => knowledgeText !== knowledgeLastSavedSnapshot,
    [knowledgeText, knowledgeLastSavedSnapshot],
  );

  useEffect(() => {
    setIgnoredAlertsSnapshot(getKnowledgeAlertsIgnoredSnapshot());
  }, []);

  const knowledgeAlerts = useMemo(
    () => collectKnowledgeAlerts(alertUserData),
    [alertUserData],
  );

  const ignoreSnapshotKey = useMemo(
    () =>
      buildKnowledgeIgnoreSnapshot(
        knowledgeUpdatedAt,
        knowledgeLastSavedSnapshot.length,
      ),
    [knowledgeUpdatedAt, knowledgeLastSavedSnapshot],
  );

  const knowledgeAlertsSuppressed = useMemo(
    () =>
      isKnowledgeAlertsIgnoredForSnapshot(
        ignoreSnapshotKey,
        ignoredAlertsSnapshot,
      ),
    [ignoreSnapshotKey, ignoredAlertsSnapshot],
  );

  const visibleKnowledgeAlerts = useMemo(() => {
    if (knowledgeAlertsSuppressed) return [];
    let list = knowledgeAlerts;
    if (reanalyzeBusy || knowledgeBriefBusy) {
      list = list.filter((a) => a.id !== "empty-brief");
    }
    return list;
  }, [knowledgeAlerts, knowledgeAlertsSuppressed, reanalyzeBusy, knowledgeBriefBusy]);

  const ignoreKnowledgeAlerts = useCallback(() => {
    const key = buildKnowledgeIgnoreSnapshot(
      knowledgeUpdatedAt,
      knowledgeLastSavedSnapshot.length,
    );
    setKnowledgeAlertsIgnoredSnapshot(key);
    setIgnoredAlertsSnapshot(key);
  }, [knowledgeUpdatedAt, knowledgeLastSavedSnapshot]);

  const loadKnowledgeFromServer = useCallback(async () => {
    setKnowledgeRefreshError(null);
    const payload = await fetchUserDataWithOwner();
    if (!payload) {
      setKnowledgeRefreshError("Could not load. Sign in and try again.");
      return;
    }
    applyKnowledgeFromServer(payload.data);
    applyConverdUserDataToAgentLocalCaches(payload.data, payload.userId, {
      dispatchEvent: false,
    });
  }, [applyKnowledgeFromServer]);

  const saveKnowledgeText = useCallback(async () => {
    setKnowledgeSaveError(null);
    setKnowledgeSaveBusy(true);
    try {
      const trimmed = knowledgeText.trim();
      const next = {
        compressed: trimmed.length ? trimmed : null,
        updatedAt: new Date().toISOString(),
      };
      const ok = await saveUserDataSection("aiKnowledge", next);
      if (!ok) {
        setKnowledgeSaveError("Could not save. Try again.");
        return;
      }
      setKnowledgeLastSavedSnapshot(trimmed);
      setKnowledgeUpdatedAt(next.updatedAt);
    } finally {
      setKnowledgeSaveBusy(false);
    }
  }, [knowledgeText]);

  useEffect(() => {
    let cancelled = false;
    void fetchUserDataWithOwner().then((payload) => {
      if (cancelled) return;
      if (!payload) {
        setCloudSynced(true);
        return;
      }
      const userData = payload.data;
      if (userData.resourceFiles?.length) {
        persistResourceFiles(userData.resourceFiles);
        filesRef.current = userData.resourceFiles;
        setFiles(userData.resourceFiles);
      }
      applyKnowledgeFromServer(userData);
      applyConverdUserDataToAgentLocalCaches(userData, payload.userId, {
        dispatchEvent: false,
      });
      setCloudSynced(true);
    });
    return () => {
      cancelled = true;
    };
  }, [applyKnowledgeFromServer]);

  useEffect(() => {
    function pullKnowledgeFromCloud() {
      void fetchUserData().then((userData) => {
        if (userData) applyKnowledgeFromServer(userData);
      });
    }
    function onVisible() {
      if (document.visibilityState === "visible") pullKnowledgeFromCloud();
    }
    window.addEventListener("converd:branding-updated", pullKnowledgeFromCloud);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("converd:branding-updated", pullKnowledgeFromCloud);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [applyKnowledgeFromServer]);

  useEffect(() => {
    filesRef.current = files;
  }, [files]);

  const showDemo = useCallback(() => {
    const demoUrl = "https://yoursite.com";
    setKnowledge(buildSiteKnowledgeFromUrl(demoUrl));
  }, []);

  const reanalyzeSite = useCallback(async () => {
    if (!knowledge?.sourceUrl || reanalyzeLockRef.current) return;
    reanalyzeLockRef.current = true;
    setReanalyzeBusy(true);
    setReanalyzeError(null);
    setKnowledgeBriefError(null);
    let runCompressInBackground = false;
    try {
      const res = await fetch("/api/site-scrape", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: knowledge.sourceUrl }),
      });
      if (!res.ok) {
        const errBody = (await res.json()) as { error?: string };
        setReanalyzeError(errBody.error ?? "Re-analysis failed.");
        return;
      }

      const body = (await res.json()) as { data?: SiteKnowledgeState };
      if (!body.data) {
        setReanalyzeError("Re-analysis returned no data.");
        return;
      }

      const next = persistSiteKnowledge(body.data);
      if (!next) {
        setReanalyzeError("Could not stage analysis data locally. Try again.");
        return;
      }

      setKnowledge(next);
      const skOk = await saveUserDataSection("siteKnowledge", next);
      if (!skOk) {
        setReanalyzeError("Could not save site knowledge.");
        return;
      }

      const fresh = await fetchUserData();
      if (!fresh) {
        setReanalyzeError("Could not reload account data. Try again.");
        return;
      }

      /** Match widget + sidebar to the new crawl (logo from site, or clear if none). */
      const crawlLogo =
        typeof next.logoDataUrl === "string" && next.logoDataUrl.startsWith("data:")
          ? next.logoDataUrl
          : null;

      const nextBranding = {
        ...fresh.branding,
        accent: next.brandColor ?? fresh.branding.accent,
        logoDataUrl: crawlLogo,
      };
      saveBranding(nextBranding);
      const brOk = await saveUserDataSection("branding", nextBranding);
      if (!brOk) {
        setReanalyzeError("Could not save branding.");
        return;
      }

      const after = await fetchUserDataWithOwner();
      if (after) applyConverdUserDataToAgentLocalCaches(after.data, after.userId);

      await loadKnowledgeFromServer();
      runCompressInBackground = true;
    } catch {
      setReanalyzeError("Re-analysis failed. Please try again.");
    } finally {
      reanalyzeLockRef.current = false;
      setReanalyzeBusy(false);
    }

    if (!runCompressInBackground) return;

    /** Compress after crawl + save; separate from re-analyze spinner so the crawl step can finish quickly. */
    setKnowledgeBriefBusy(true);
    setKnowledgeBriefError(null);
    try {
      const cr = await fetchCompressKnowledge();
      if (!cr.ok) {
        const errBody = (await cr.json().catch(() => ({}))) as { error?: string };
        setKnowledgeBriefError(
          errBody.error ?? "Could not build the knowledge brief from your site.",
        );
        return;
      }
      const payload = await fetchUserDataWithOwner();
      if (payload) {
        applyConverdUserDataToAgentLocalCaches(payload.data, payload.userId);
        if (mountedRef.current) {
          applyKnowledgeFromServer(payload.data);
          setKnowledgePreviewOpen(true);
        }
        window.dispatchEvent(new Event("converd:branding-updated"));
      }
    } catch (e) {
      setKnowledgeBriefError(
        isAbortError(e)
          ? "Building the brief took too long. Try again — large sites may need a second run."
          : "Could not build the knowledge brief. Try again.",
      );
    } finally {
      setKnowledgeBriefBusy(false);
    }
  }, [knowledge?.sourceUrl, loadKnowledgeFromServer, applyKnowledgeFromServer]);

  const ingestFiles = useCallback(async (list: FileList | File[]) => {
    setUploadErrors([]);
    setUploadBusy(true);
    setKnowledgeBriefError(null);
    try {
      const { next, errors } = await addResourceFilesFromInput(
        list,
        filesRef.current,
      );
      filesRef.current = next;
      setFiles(next);
      if (errors.length) setUploadErrors(errors);
      const saved = await saveUserDataSection("resourceFiles", next);
      if (!saved) {
        setUploadErrors((prev) => [...prev, "Could not save files to your account."]);
        return;
      }
    } finally {
      setUploadBusy(false);
    }

    setKnowledgeBriefBusy(true);
    try {
      const cr = await fetchCompressKnowledge();
      if (!cr.ok) {
        const errBody = (await cr.json().catch(() => ({}))) as { error?: string };
        setKnowledgeBriefError(
          errBody.error ?? "Could not refresh knowledge after upload.",
        );
        return;
      }
      await loadKnowledgeFromServer();
      setKnowledgePreviewOpen(true);
    } catch (e) {
      setKnowledgeBriefError(
        isAbortError(e)
          ? "Building the brief took too long. Try again."
          : "Could not refresh knowledge after upload. Try again.",
      );
    } finally {
      setKnowledgeBriefBusy(false);
    }
  }, [loadKnowledgeFromServer]);

  const onInputChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const f = e.target.files;
      if (f?.length) void ingestFiles(f);
      e.target.value = "";
    },
    [ingestFiles],
  );

  const onDrop = useCallback(
    (e: DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      if (e.dataTransfer.files?.length) void ingestFiles(e.dataTransfer.files);
    },
    [ingestFiles],
  );

  const hostname = useMemo(() => {
    if (!knowledge) return null;
    try {
      return new URL(knowledge.sourceUrl).hostname.replace(/^www\./, "");
    } catch {
      return knowledge.sourceUrl;
    }
  }, [knowledge]);

  if (!mounted || !cloudSynced) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center p-8">
        <Spinner
          className="animate-spin text-[var(--foreground)]/35"
          size={32}
          weight="bold"
          aria-hidden
        />
      </div>
    );
  }

  const filesSection = (
    <section className="mt-10 w-full">
      <div className="flex items-center gap-2">
        <Files
          className="text-[var(--foreground)]/45"
          size={18}
          weight="duotone"
          aria-hidden
        />
        <h2 className="text-sm font-semibold text-[var(--foreground)]">Files</h2>
      </div>

      <div
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragEnter={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOver(false);
        }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        className={`mt-4 cursor-pointer rounded-[8px] border-2 border-dashed px-6 py-8 text-center transition-colors ${
          dragOver
            ? "border-[var(--button)]/50 bg-[var(--accent)]/70"
            : "border-[var(--accent-minimal)] bg-[var(--accent)]/30 hover:border-[var(--foreground)]/20 hover:bg-[var(--accent)]/45"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          className="hidden"
          multiple
          accept=".pdf,application/pdf"
          onChange={onInputChange}
        />
        <UploadSimple
          className="mx-auto text-[var(--foreground)]/40"
          size={40}
          weight="duotone"
          aria-hidden
        />
        <p className="mt-3 text-sm font-medium text-[var(--foreground)]">
          Drop files or click · PDF only
        </p>
        <p className="mt-1 text-xs text-[var(--foreground)]/50">14 files max · ~320 KB each</p>
        {uploadBusy ? (
          <p className="mt-3 flex items-center justify-center gap-2 text-xs text-[var(--foreground)]/60">
            <Spinner className="animate-spin" size={16} weight="bold" aria-hidden />
            Processing…
          </p>
        ) : null}
      </div>

      {uploadErrors.length ? (
        <div
          className="mt-4 rounded-[8px] border border-amber-800/20 bg-amber-50/90 px-4 py-3 text-sm text-amber-950/90"
          role="alert"
        >
          <ul className="list-inside list-disc space-y-1">
            {uploadErrors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {files.length ? (
        <ul className="mt-6 space-y-3">
          {files.map((f) => {
            const expanded = expandedFileId === f.id;
            return (
              <li
                key={f.id}
                className="rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--background)] p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] bg-[var(--accent)] ring-1 ring-[var(--accent-minimal)]">
                    <FileText
                      className="text-[var(--foreground)]/65"
                      size={22}
                      weight="duotone"
                      aria-hidden
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-[var(--foreground)]">
                      {f.name}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--foreground)]/50">
                      {formatBytes(f.size)} ·{" "}
                      {f.mimeType.includes("pdf")
                        ? "PDF"
                        : f.textExcerpt
                          ? "Excerpt"
                          : "Meta"}
                      {" · "}
                      {formatDateTime(f.addedAt)}
                    </p>
                    {f.textExcerpt ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setExpandedFileId(expanded ? null : f.id);
                        }}
                        className="mt-2 text-xs font-medium text-[var(--button)] underline-offset-2 hover:underline"
                      >
                        {expanded ? "Hide excerpt" : "Show excerpt"}
                      </button>
                    ) : null}
                    {expanded && f.textExcerpt ? (
                      <pre className="mt-3 max-h-48 overflow-auto rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--accent)]/40 p-3 text-[11px] leading-relaxed text-[var(--foreground)]/75 whitespace-pre-wrap break-words font-sans">
                        {f.textExcerpt}
                      </pre>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFiles((prev) => {
                        const next = removeResourceFile(f.id, prev);
                        filesRef.current = next;
                        void saveUserDataSection("resourceFiles", next);
                        void (async () => {
                          const cr = await fetch("/api/ai/compress-knowledge", {
                            method: "POST",
                          });
                          if (cr.ok) await loadKnowledgeFromServer();
                        })();
                        return next;
                      });
                    }}
                    className="inline-flex shrink-0 items-center gap-1 rounded-[8px] border border-red-200/90 bg-red-50/80 px-2.5 py-1.5 text-[11px] font-medium text-red-900/90 transition-colors hover:bg-red-100/90"
                    aria-label={`Remove ${f.name}`}
                  >
                    <Trash size={16} weight="bold" aria-hidden />
                    Remove
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );

  return (
    <div className="px-4 py-5 pb-8 sm:px-5 sm:py-6 md:px-6 md:py-8">
      <DashboardPageHeader
        title="Knowledge"
        titleDecoration={
          visibleKnowledgeAlerts.length > 0 ? (
            <KnowledgeAlertBlinkDot />
          ) : undefined
        }
        description="Site knowledge and optional file uploads for your agent."
      />

      <div className="mx-auto max-w-3xl">
      {!knowledge ? (
        <div className="mt-10 w-full rounded-[8px] border border-dashed border-[var(--accent-minimal)] bg-[var(--accent)]/35 p-8 text-center sm:p-10">
          <div
            className="mx-auto flex h-[4.25rem] w-[4.25rem] items-center justify-center rounded-[8px] bg-[var(--background)]/75 text-[var(--foreground)]/50 shadow-sm ring-1 ring-[var(--accent-minimal)]"
            aria-hidden
          >
            <Scan className="text-[var(--foreground)]/55" size={40} weight="duotone" />
          </div>
          <h2 className="mt-5 text-lg font-semibold text-[var(--foreground)]">
            No site connected
          </h2>
          <p className="mt-2 text-sm text-[var(--foreground)]/60">
            Onboard or connect a domain to analyze your site.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/dashboard/onboarding"
              className="inline-flex items-center gap-2.5 rounded-[8px] bg-[var(--button)] px-5 py-2.5 text-sm font-medium text-[var(--button-text)] transition-opacity hover:opacity-90"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[var(--button-text)]/15">
                <GlobeHemisphereWest size={18} weight="duotone" aria-hidden />
              </span>
              Connect website
            </Link>
            <button
              type="button"
              onClick={showDemo}
              className="inline-flex items-center gap-2.5 rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--background)] px-5 py-2.5 text-sm font-medium text-[var(--foreground)]/85 transition-colors hover:bg-[var(--accent)]/80"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[var(--accent)]/60 ring-1 ring-[var(--accent-minimal)]/80">
                <MagicWand
                  className="text-[var(--foreground)]/70"
                  size={18}
                  weight="duotone"
                  aria-hidden
                />
              </span>
              Show example
            </button>
          </div>
        </div>
      ) : null}

      {knowledge ? (
        <div className="mt-10 grid w-full gap-6 lg:grid-cols-[minmax(0,1.15fr),minmax(0,0.85fr)] lg:items-start">
            <section className="rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--background)] shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--accent-minimal)] px-5 py-4 sm:px-6">
                <div className="flex items-center gap-2">
                  <GlobeHemisphereWest
                    className="text-[var(--foreground)]/45"
                    size={18}
                    weight="duotone"
                    aria-hidden
                  />
                  <h2 className="text-sm font-semibold text-[var(--foreground)]">
                    Site knowledge
                  </h2>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => void reanalyzeSite()}
                    disabled={reanalyzeBusy || knowledgeBriefBusy}
                    aria-busy={reanalyzeBusy}
                    className="inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--button)] bg-[var(--button)] px-3 py-1.5 text-[11px] font-medium text-[var(--button-text)] transition-opacity hover:opacity-90 disabled:pointer-events-none disabled:cursor-wait"
                  >
                    {reanalyzeBusy ? (
                      <Spinner
                        className="animate-spin text-[var(--button-text)]"
                        size={16}
                        weight="bold"
                        aria-hidden
                      />
                    ) : (
                      <ArrowsClockwise
                        className="text-[var(--button-text)]/90"
                        size={16}
                        weight="bold"
                        aria-hidden
                      />
                    )}
                    Re-analyze site
                  </button>
                  <span className="rounded-full bg-[var(--accent)] px-3 py-1 text-[11px] font-medium text-[var(--foreground)]/70 ring-1 ring-[var(--accent-minimal)]">
                    Last analyzed: {formatDateTime(knowledge.analyzedAt)}
                  </span>
                </div>
              </div>
              {reanalyzeError ? (
                <div className="border-b border-[var(--accent-minimal)] bg-red-50/80 px-5 py-2.5 text-xs text-red-900/90 sm:px-6">
                  {reanalyzeError}
                </div>
              ) : null}
              <div className="space-y-5 px-5 py-5 sm:px-6 sm:py-6">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--foreground)]/45">
                    Source
                  </p>
                  <a
                    href={knowledge.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1.5 inline-flex max-w-full items-center gap-1 text-sm font-medium text-[var(--button)] underline-offset-4 hover:underline"
                  >
                    {knowledge.sourceUrl.replace(/^https?:\/\//, "")}
                    <CaretRight className="shrink-0 opacity-60" size={18} weight="bold" aria-hidden />
                  </a>
                </div>

                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--foreground)]/45">
                    Structure overview
                  </p>
                  <p className="mt-1.5 text-xs text-[var(--foreground)]/55">
                    Public paths that orient the agent (from the latest analysis).
                  </p>
                  <div className="mt-4 rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--accent)]/40 p-4">
                    <div className="flex items-center gap-2 border-b border-[var(--accent-minimal)] pb-3">
                      <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[var(--background)] text-[var(--foreground)]/70 ring-1 ring-[var(--accent-minimal)]">
                        <TreeStructure size={18} weight="duotone" aria-hidden />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[var(--foreground)]">
                          {hostname}
                        </p>
                        <p className="text-[11px] text-[var(--foreground)]/50">
                          {knowledge.pages.length} paths
                        </p>
                      </div>
                    </div>
                    <ul className="mt-3 max-h-[min(22rem,50vh)] space-y-0.5 overflow-y-auto pr-1">
                      {knowledge.pages.map((p) => (
                        <li key={p.path}>
                          <div className="flex flex-wrap items-center gap-2 rounded-[8px] py-2 pl-2 pr-2 transition-colors hover:bg-[var(--background)]/70">
                            <CaretRight
                              className="shrink-0 text-[var(--foreground)]/35"
                              size={16}
                              weight="bold"
                              aria-hidden
                            />
                            <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-[var(--foreground)]/80">
                              {p.path.replace(/^https?:\/\/[^/]+/, "") || "/"}
                            </span>
                            <span
                              className={`shrink-0 rounded-[8px] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${kindStyles(p.kind)}`}
                            >
                              {kindLabel(p.kind)}
                            </span>
                          </div>
                          <p className="pl-8 text-[11px] text-[var(--foreground)]/50">{p.title}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="border-t border-[var(--accent-minimal)] pt-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--foreground)]/45">
                        {visibleKnowledgeAlerts.length > 0 ? (
                          <KnowledgeAlertBlinkDot />
                        ) : null}
                        <span>Agent knowledge</span>
                        {knowledgeBriefBusy ? (
                          <span className="inline-flex items-center gap-1.5 font-normal normal-case text-[var(--foreground)]/55">
                            <Spinner className="animate-spin" size={12} weight="bold" aria-hidden />
                            Building brief…
                          </span>
                        ) : null}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[var(--foreground)]/45">
                        {knowledgeUpdatedAt ? (
                          <span>Last updated: {formatDateTime(knowledgeUpdatedAt)}</span>
                        ) : null}
                        {knowledgeDirty ? (
                          <span className="rounded-full bg-[var(--accent)]/60 px-2 py-0.5 text-[var(--foreground)]/70 ring-1 ring-[var(--accent-minimal)]">
                            Unsaved edits
                          </span>
                        ) : null}
                      </div>
                      {knowledgeRefreshError ? (
                        <p className="mt-2 text-xs text-red-800/90" role="alert">
                          {knowledgeRefreshError}
                        </p>
                      ) : null}
                      {knowledgeSaveError ? (
                        <p className="mt-2 text-xs text-red-800/90" role="alert">
                          {knowledgeSaveError}
                        </p>
                      ) : null}
                      {knowledgeBriefError ? (
                        <p className="mt-2 text-xs text-red-800/90" role="alert">
                          {knowledgeBriefError}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void saveKnowledgeText()}
                        disabled={knowledgeSaveBusy || !knowledgeDirty || knowledgeBriefBusy}
                        className="inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--button)] bg-[var(--button)] px-3 py-1.5 text-[11px] font-medium text-[var(--button-text)] transition-opacity hover:opacity-90 disabled:pointer-events-none disabled:opacity-40"
                      >
                        {knowledgeSaveBusy ? (
                          <Spinner className="animate-spin" size={14} weight="bold" aria-hidden />
                        ) : (
                          <FloppyDisk size={14} weight="bold" aria-hidden />
                        )}
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setKnowledgePreviewOpen((o) => !o)}
                        className="rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--background)] px-3 py-1.5 text-[11px] font-medium text-[var(--foreground)]/75 hover:bg-[var(--accent)]/40"
                      >
                        {knowledgePreviewOpen ? "Hide" : "Show"} text
                      </button>
                      {knowledgeAlerts.length > 0 && !knowledgeAlertsSuppressed ? (
                        <button
                          type="button"
                          onClick={ignoreKnowledgeAlerts}
                          className="rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--background)] px-3 py-1.5 text-[11px] font-medium text-[var(--foreground)]/60 hover:bg-[var(--accent)]/40"
                        >
                          Ignore alerts
                        </button>
                      ) : null}
                    </div>
                  </div>
                  {visibleKnowledgeAlerts.length > 0 ? (
                    <div
                      className="mt-4 space-y-2 rounded-[8px] border border-red-400/70 bg-red-50 px-4 py-3 text-sm text-red-950 shadow-sm"
                      role="alert"
                    >
                      {visibleKnowledgeAlerts.map((a) => (
                        <p key={a.id} className="flex gap-2.5 leading-snug">
                          <Warning
                            className="mt-0.5 shrink-0 text-red-700"
                            size={18}
                            weight="fill"
                            aria-hidden
                          />
                          <span>{a.message}</span>
                        </p>
                      ))}
                    </div>
                  ) : null}
                  {knowledgePreviewOpen ? (
                    <div className="relative mt-4">
                      <textarea
                        value={knowledgeText}
                        onChange={(e) => setKnowledgeText(e.target.value)}
                        spellCheck={false}
                        readOnly={knowledgeBriefBusy}
                        aria-busy={knowledgeBriefBusy}
                        className="min-h-[min(28rem,55vh)] w-full resize-y rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--accent)]/40 p-4 font-sans text-[11px] leading-relaxed text-[var(--foreground)]/85 placeholder:text-[var(--foreground)]/35 outline-none ring-0 focus:border-[var(--foreground)]/20 focus:ring-2 focus:ring-[var(--foreground)]/10 read-only:opacity-60"
                        placeholder="No knowledge yet — re-analyze your site, upload PDFs, or paste Markdown here and save."
                      />
                      {knowledgeBriefBusy ? (
                        <div
                          className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-[8px] bg-[var(--background)]/55 backdrop-blur-[1px]"
                          aria-live="polite"
                        >
                          <span className="inline-flex items-center gap-2 rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--background)] px-3 py-2 text-xs font-medium text-[var(--foreground)]/80 shadow-sm">
                            <Spinner className="animate-spin text-[var(--foreground)]/50" size={16} weight="bold" aria-hidden />
                            Generating knowledge brief…
                          </span>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </div>
            </section>

            <aside className="space-y-4 lg:sticky lg:top-8">
              <div className="rounded-[8px] border border-[var(--accent-minimal)] bg-[var(--background)] p-5 shadow-sm">
                <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--foreground)]/45">
                  <Shield size={16} weight="duotone" aria-hidden />
                  Modules
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-[var(--foreground)]/50">
                  These labels are illustrative only. For accuracy, use the Agent knowledge text and file
                  uploads — they drive what the agent knows.
                </p>
                <ul className="mt-4 space-y-3">
                  {knowledge.signals.map((s) => (
                    <li key={s.id} className="flex gap-3 rounded-[8px] bg-[var(--accent)]/35 p-3 ring-1 ring-[var(--accent-minimal)]/80">
                      <CheckCircle
                        className="mt-0.5 shrink-0 text-emerald-700/85"
                        size={18}
                        weight="fill"
                        aria-hidden
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--foreground)]">{s.label}</p>
                        <p className="mt-1 text-xs leading-relaxed text-[var(--foreground)]/60">
                          {s.summary}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </aside>
        </div>
      ) : null}

      {filesSection}
      </div>
    </div>
  );
}
