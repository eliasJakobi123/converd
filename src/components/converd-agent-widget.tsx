"use client";

import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useReducedMotion,
} from "framer-motion";
import {
  ArrowUp,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  FileText,
  Mic,
  Paperclip,
  Smile,
  X,
} from "lucide-react";
import Image from "next/image";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  type ChangeEvent,
  type CSSProperties,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

const QUICK_EMOJIS = ["😀", "😊", "👍", "🙌", "❤️", "🎉", "🙏", "😅", "🔥", "✨", "👋", "💡"];

type PendingAttachment = {
  id: string;
  file: File;
  /** Object URL for image previews; revoked on remove / unmount. */
  previewUrl: string | null;
};

type ChatImageAttachment = {
  name: string;
  contentType: string;
  sizeBytes: number;
  dataUrl: string;
};

function fileLabel(file: File): string {
  const name = file.name;
  const dot = name.lastIndexOf(".");
  const ext = dot >= 0 ? name.slice(dot + 1).toUpperCase().slice(0, 5) : "";
  const base = dot >= 0 ? name.slice(0, dot) : name;
  const short =
    base.length > 10 ? `${base.slice(0, 8)}…` : base || (ext || "File");
  return ext ? `${short}.${ext.toLowerCase()}` : short;
}

async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Failed to encode file"));
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

import type { AgentBrandingState } from "@/lib/agent-branding";
import { AGENT_BRANDING_DEFAULTS, hexLuminance } from "@/lib/agent-branding";
import type { AgentWidgetTonePreview } from "@/lib/agent-tone";
import { loadTriggers } from "@/lib/triggers-storage";
import type { AgentTriggersState, PageTriggerRule } from "@/lib/user-data";

function ConverdLogoMark({
  variant,
  width,
  height,
  className,
}: {
  variant: "onDark" | "onLight";
  width: number;
  height: number;
  className?: string;
}) {
  return (
    <div
      className={`relative shrink-0 ${className ?? ""}`}
      style={{ width, height }}
    >
      <Image
        src="/logo.png"
        alt=""
        fill
        className={
          variant === "onDark"
            ? "object-contain brightness-0 invert"
            : "object-contain"
        }
        sizes={`${width}px`}
      />
    </div>
  );
}

export type WidgetChatMode = "off" | "dashboard" | "embed";

export type ConverdAgentWidgetProps = {
  branding: AgentBrandingState;
  tonePreview: AgentWidgetTonePreview;
  className?: string;
  /** Start collapsed (useful for trigger preview pages). */
  startCollapsed?: boolean;
  /** Preview mode: do not suppress triggers by session and show faster. */
  triggerPreviewMode?: boolean;
  /** Pretend the visitor is on this path (trigger preview). */
  simulatedPath?: string;
  /** Real AI chat: dashboard uses session; embed uses `embedSiteId` + public API. */
  chatMode?: WidgetChatMode;
  /** Required when `chatMode === "embed"` (usually the account user id). */
  embedSiteId?: string;
};

type ChatLine = { id: string; role: "user" | "assistant"; content: string };

function AssistantMarkdown({ content }: { content: string }) {
  return (
    <div className="prose prose-sm max-w-none text-inherit prose-p:my-0 prose-headings:my-1 prose-strong:text-inherit prose-em:text-inherit prose-code:text-inherit prose-pre:my-2">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          table: ({ children }) => (
            <div className="my-2 overflow-x-auto rounded-md border border-white/15">
              <table className="w-full border-collapse text-[13px]">{children}</table>
            </div>
          ),
          thead: ({ children }) => <thead className="bg-black/10 dark:bg-white/10">{children}</thead>,
          th: ({ children }) => (
            <th className="border border-white/15 px-2 py-1 text-left font-semibold">{children}</th>
          ),
          td: ({ children }) => <td className="border border-white/15 px-2 py-1 align-top">{children}</td>,
          a: ({ children, href }) => (
            <a
              href={href}
              target="_blank"
              rel="noreferrer noopener"
              className="underline underline-offset-2 opacity-90 hover:opacity-100"
            >
              {children}
            </a>
          ),
          code: ({ children, className }) => {
            const isBlock = Boolean(className);
            return isBlock ? (
              <code className="block overflow-x-auto rounded-md bg-black/15 px-2 py-1.5 text-[12px] leading-relaxed dark:bg-white/10">
                {children}
              </code>
            ) : (
              <code className="rounded bg-black/10 px-1 py-0.5 text-[12px] dark:bg-white/10">
                {children}
              </code>
            );
          },
          p: ({ children }) => <p className="my-0 whitespace-pre-wrap">{children}</p>,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

export function ConverdAgentWidget({
  branding,
  tonePreview,
  className,
  startCollapsed = false,
  triggerPreviewMode = false,
  simulatedPath,
  chatMode = "off",
  embedSiteId,
}: ConverdAgentWidgetProps) {
  const reduceMotion = useReducedMotion();
  const [expanded, setExpanded] = useState(!startCollapsed);
  const [draft, setDraft] = useState("");
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [previewToastVisible, setPreviewToastVisible] = useState(false);
  const [messages, setMessages] = useState<ChatLine[]>(() => [
    { id: "welcome", role: "assistant", content: tonePreview.agentMessage },
  ]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const [sessionId] = useState(() =>
    `s-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`,
  );
  const [triggers, setTriggers] = useState<AgentTriggersState | null>(null);
  const [triggerBannerText, setTriggerBannerText] = useState<string | null>(null);
  const triggerBannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const firedRulesRef = useRef<Set<string>>(new Set());
  const exitIntentFiredRef = useRef(false);
  const attachmentsRef = useRef<PendingAttachment[]>([]);
  attachmentsRef.current = attachments;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const composerInputRef = useRef<HTMLTextAreaElement>(null);
  const emojiPanelRef = useRef<HTMLDivElement>(null);
  const previewToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  /** Panel wrapper (expanded) — for measuring height to dock the collapsed launcher. */
  const expandedPanelRef = useRef<HTMLDivElement>(null);
  const minimizeFabRef = useRef<HTMLButtonElement>(null);
  const msgScrollRef = useRef<HTMLDivElement>(null);
  const latestAssistantMessageRef = useRef<HTMLDivElement | null>(null);
  const prevMessageCountRef = useRef<number>(messages.length);

  const [collapsedReservePx, setCollapsedReservePx] = useState<number | null>(
    null,
  );

  const collapse = useCallback(() => {
    const panel = expandedPanelRef.current;
    const fab = minimizeFabRef.current;
    if (panel && fab) {
      const pr = panel.getBoundingClientRect();
      const fr = fab.getBoundingClientRect();
      setCollapsedReservePx(Math.ceil(fr.bottom - pr.top) + 2);
    } else if (panel) {
      setCollapsedReservePx(Math.ceil(panel.getBoundingClientRect().height) + 16);
    }
    setExpanded(false);
  }, []);

  const open = useCallback(() => {
    setCollapsedReservePx(null);
    setExpanded(true);
  }, []);

  const flashPreviewHint = useCallback(() => {
    if (previewToastTimerRef.current) {
      clearTimeout(previewToastTimerRef.current);
    }
    setPreviewToastVisible(true);
    previewToastTimerRef.current = setTimeout(() => {
      setPreviewToastVisible(false);
      previewToastTimerRef.current = null;
    }, 1800);
  }, []);

  useEffect(() => {
    if (!emojiOpen) return;
    const close = (e: MouseEvent) => {
      if (
        emojiPanelRef.current &&
        !emojiPanelRef.current.contains(e.target as Node)
      ) {
        setEmojiOpen(false);
      }
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [emojiOpen]);

  useEffect(() => {
    return () => {
      if (previewToastTimerRef.current) {
        clearTimeout(previewToastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (chatMode === "off") {
      setTriggers(null);
      return;
    }
    setTriggers(loadTriggers());
    const onStorage = (e: StorageEvent) => {
      if (e.key === "converd-agent-triggers" || e.key === null) {
        setTriggers(loadTriggers());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [chatMode]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = sessionStorage.getItem("converd-trigger-fired-rule-ids");
      if (raw) {
        const parsed = JSON.parse(raw) as string[];
        if (Array.isArray(parsed)) {
          firedRulesRef.current = new Set(parsed);
        }
      }
    } catch {
      firedRulesRef.current = new Set();
    }
  }, []);

  const persistFiredRules = useCallback(() => {
    if (typeof window === "undefined") return;
    try {
      sessionStorage.setItem(
        "converd-trigger-fired-rule-ids",
        JSON.stringify([...firedRulesRef.current]),
      );
    } catch {
      /* ignore */
    }
  }, []);

  const showTriggerBanner = useCallback((text: string) => {
    if (triggerBannerTimerRef.current) {
      clearTimeout(triggerBannerTimerRef.current);
    }
    setTriggerBannerText(text);
    triggerBannerTimerRef.current = setTimeout(() => {
      setTriggerBannerText(null);
      triggerBannerTimerRef.current = null;
    }, 5600);
  }, []);

  const openWithTriggerMessage = useCallback(
    (text: string) => {
      const msg = text.trim() || "Need help? I am here.";
      setCollapsedReservePx(null);
      setExpanded(true);
      setMessages((prev) => {
        if (
          prev.length === 1 &&
          prev[0]?.id === "welcome" &&
          prev[0]?.role === "assistant"
        ) {
          return [{ ...prev[0], content: msg }];
        }
        return [
          ...prev,
          {
            id: `trigger-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            role: "assistant",
            content: msg,
          },
        ];
      });
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (triggerBannerTimerRef.current) {
        clearTimeout(triggerBannerTimerRef.current);
      }
    };
  }, []);

  const normalizePath = useCallback((path: string): string => {
    const p = path.trim();
    if (!p) return "/";
    if (/^https?:\/\//i.test(p)) {
      try {
        const u = new URL(p);
        return u.pathname || "/";
      } catch {
        return "/";
      }
    }
    return p.startsWith("/") ? p : `/${p}`;
  }, []);

  const pathForTriggers = useMemo(() => {
    const sp = simulatedPath?.trim();
    if (sp) return sp.startsWith("/") ? sp : `/${sp}`;
    if (typeof window === "undefined") return "/";
    return window.location.pathname || "/";
  }, [simulatedPath]);

  useEffect(() => {
    setMessages((prev) => {
      if (prev.length !== 1 || prev[0].id !== "welcome" || prev[0].role !== "assistant") {
        return prev;
      }
      return [{ ...prev[0], content: tonePreview.agentMessage }];
    });
  }, [tonePreview.agentMessage]);

  useEffect(() => {
    const el = msgScrollRef.current;
    if (!el) return;

    const hadNewMessage = messages.length > prevMessageCountRef.current;
    const lastMessage = messages[messages.length - 1];

    requestAnimationFrame(() => {
      if (hadNewMessage && lastMessage?.role === "assistant") {
        latestAssistantMessageRef.current?.scrollIntoView({
          block: "start",
          behavior: "auto",
        });
        return;
      }
      el.scrollTop = el.scrollHeight;
    });

    prevMessageCountRef.current = messages.length;
  }, [messages]);

  useEffect(() => {
    if (chatMode === "off" || typeof window === "undefined") return;
    const keyVisited = "converd-pages-visited";
    const keyStart = "converd-session-start";
    try {
      const raw = sessionStorage.getItem(keyVisited);
      const list: string[] = raw ? (JSON.parse(raw) as string[]) : [];
      if (!list.includes(pathForTriggers)) {
        list.push(pathForTriggers);
        sessionStorage.setItem(keyVisited, JSON.stringify(list.slice(-24)));
      }
      if (!sessionStorage.getItem(keyStart)) {
        sessionStorage.setItem(keyStart, String(Date.now()));
      }
    } catch {
      /* ignore */
    }
  }, [chatMode, pathForTriggers]);

  const triggerMatchScore = useCallback(
    (rule: PageTriggerRule, path: string) => {
      const rp = normalizePath(rule.path);
      if (rp === path) return 3;
      if (path.startsWith(`${rp}/`) && rp !== "/") return 2;
      if (rp === "/") return 1;
      return 0;
    },
    [normalizePath],
  );

  useEffect(() => {
    if (chatMode === "off" || !triggers || expanded) return;
    const isMobile = typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;
    if (!triggerPreviewMode && triggers.dontOpenOnMobile && isMobile) return;

    let sessionOpened = false;
    try {
      sessionOpened = sessionStorage.getItem("converd-trigger-opened") === "1";
    } catch {
      sessionOpened = false;
    }
    if (!triggerPreviewMode && triggers.oncePerSession && sessionOpened) return;

    const candidateRules = [...triggers.pageRules]
      .map((rule) => ({ rule, score: triggerMatchScore(rule, pathForTriggers) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.rule);
    if (!candidateRules.length) return;

    let fired = false;
    const timeouts: Array<ReturnType<typeof setTimeout>> = [];

    const fireRule = (rule: PageTriggerRule) => {
      if (fired) return;
      if (!triggerPreviewMode && triggers.oncePerSession && firedRulesRef.current.has(rule.id)) return;
      fired = true;
      if (!triggerPreviewMode && triggers.oncePerSession) {
        firedRulesRef.current.add(rule.id);
        persistFiredRules();
        try {
          sessionStorage.setItem("converd-trigger-opened", "1");
        } catch {
          /* ignore */
        }
      }
      const txt = rule.firstMessage.trim() || "Need help? I am here.";
      showTriggerBanner(txt);
    };

    for (const rule of candidateRules) {
      if (!triggerPreviewMode && triggers.oncePerSession && firedRulesRef.current.has(rule.id)) continue;
      const ms = triggerPreviewMode ? 350 : Math.max(1, rule.seconds) * 1000;
      timeouts.push(setTimeout(() => fireRule(rule), ms));
    }

    const onScroll = () => {
      if (fired) return;
      const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
      const doc = document.documentElement;
      const max = Math.max(1, doc.scrollHeight - window.innerHeight);
      const percent = Math.round((scrollTop / max) * 100);
      for (const rule of candidateRules) {
        if (!rule.scrollDepthEnabled) continue;
        if (!triggerPreviewMode && triggers.oncePerSession && firedRulesRef.current.has(rule.id)) continue;
        if (percent >= rule.scrollDepthPercent) {
          fireRule(rule);
          break;
        }
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    return () => {
      window.removeEventListener("scroll", onScroll);
      for (const t of timeouts) clearTimeout(t);
    };
  }, [
    chatMode,
    pathForTriggers,
    expanded,
    persistFiredRules,
    showTriggerBanner,
    triggerMatchScore,
    triggerPreviewMode,
    triggers,
  ]);

  useEffect(() => {
    if (!triggers || !triggers.exitIntentEnabled || chatMode === "off") return;
    if (typeof window === "undefined") return;

    const isMobile = window.matchMedia("(max-width: 767px)").matches;
    if (!triggerPreviewMode && triggers.dontOpenOnMobile && isMobile) return;

    let sessionOpened = false;
    try {
      sessionOpened = sessionStorage.getItem("converd-trigger-opened") === "1";
    } catch {
      sessionOpened = false;
    }
    if (!triggerPreviewMode && triggers.oncePerSession && sessionOpened) return;

    exitIntentFiredRef.current = false;

    const fireExitIntent = () => {
      if (exitIntentFiredRef.current) return;
      exitIntentFiredRef.current = true;
      if (!triggerPreviewMode && triggers.oncePerSession) {
        try {
          sessionStorage.setItem("converd-trigger-opened", "1");
        } catch {
          /* ignore */
        }
      }
      openWithTriggerMessage(triggers.exitIntentMessage);
    };

    const onMouseOut = (e: MouseEvent) => {
      if (exitIntentFiredRef.current) return;
      const leavingWindow =
        !e.relatedTarget && e.clientY <= 8;
      if (leavingWindow) fireExitIntent();
    };

    document.addEventListener("mouseout", onMouseOut);
    return () => {
      document.removeEventListener("mouseout", onMouseOut);
    };
  }, [
    chatMode,
    openWithTriggerMessage,
    triggerPreviewMode,
    triggers,
  ]);

  useEffect(() => {
    return () => {
      for (const a of attachmentsRef.current) {
        if (a.previewUrl) URL.revokeObjectURL(a.previewUrl);
      }
    };
  }, []);

  const removeAttachment = useCallback((id: string) => {
    setAttachments((prev) => {
      const item = prev.find((x) => x.id === id);
      if (item?.previewUrl) URL.revokeObjectURL(item.previewUrl);
      return prev.filter((x) => x.id !== id);
    });
  }, []);

  const onFilesSelected = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length) return;
    const newItems: PendingAttachment[] = Array.from(files).map((file) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      const previewUrl = file.type.startsWith("image/")
        ? URL.createObjectURL(file)
        : null;
      return { id, file, previewUrl };
    });
    setAttachments((prev) => [...prev, ...newItems]);
    e.target.value = "";
  }, []);

  const appendEmoji = useCallback((emoji: string) => {
    setDraft((d) => `${d}${emoji}`);
    setEmojiOpen(false);
  }, []);

  /* ── speech-to-text ────────────────────────────────── */
  type SpeechRec = {
    lang: string;
    interimResults: boolean;
    continuous: boolean;
    maxAlternatives: number;
    start(): void;
    stop(): void;
    abort(): void;
    onresult: ((e: { resultIndex: number; results: { length: number; [i: number]: { isFinal: boolean; 0: { transcript: string } } } }) => void) | null;
    onerror: ((e: { error: string }) => void) | null;
    onend: (() => void) | null;
    onaudiostart: (() => void) | null;
  };

  const [listening, setListening] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRec | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);

  const speechSupported = useMemo(() => {
    if (typeof window === "undefined") return false;
    const w = window as unknown as Record<string, unknown>;
    return Boolean(
      (w.SpeechRecognition || w.webkitSpeechRecognition) &&
      navigator.mediaDevices?.getUserMedia,
    );
  }, []);

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
  }, []);

  const toggleListening = useCallback(async () => {
    if (listening) {
      stopListening();
      return;
    }

    setMicError(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
    } catch {
      setMicError("Microphone access denied. Please allow microphone in your browser settings.");
      setTimeout(() => setMicError(null), 4000);
      return;
    }

    const w = window as unknown as Record<string, unknown>;
    const SR = (w.SpeechRecognition || w.webkitSpeechRecognition) as
      | (new () => SpeechRec)
      | undefined;
    if (!SR) {
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
      return;
    }

    const rec = new SR();
    rec.lang = navigator.language || "en-US";
    rec.interimResults = true;
    rec.continuous = true;
    rec.maxAlternatives = 1;
    recognitionRef.current = rec;

    let finalTranscript = "";

    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) {
          finalTranscript += t;
        } else {
          interim += t;
        }
      }
      setDraft((prev) => {
        const base = prev.replace(/\u200B[\s\S]*$/, "");
        const sep = base && !base.endsWith(" ") ? " " : "";
        const pending = interim ? "\u200B" + interim : "";
        return base + sep + finalTranscript + pending;
      });
    };

    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        setMicError("Microphone access denied.");
        setTimeout(() => setMicError(null), 4000);
      } else if (e.error === "no-speech") {
        setMicError("No speech detected — try again.");
        setTimeout(() => setMicError(null), 3000);
      } else if (e.error !== "aborted") {
        setMicError("Voice input error. Please try again.");
        setTimeout(() => setMicError(null), 3000);
      }
      setListening(false);
      recognitionRef.current = null;
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    };

    rec.onend = () => {
      setListening(false);
      recognitionRef.current = null;
      setDraft((d) => d.replace(/\u200B[\s\S]*$/, ""));
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    };

    try {
      rec.start();
      setListening(true);
    } catch {
      setMicError("Could not start voice input.");
      setTimeout(() => setMicError(null), 3000);
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
  }, [listening, stopListening]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const sendMessage = useCallback(async () => {
    stopListening();
    const text = draft.replace(/\u200B[\s\S]*$/, "").trim();
    if (!text || chatLoading) return;

    if (chatMode === "off") {
      flashPreviewHint();
      return;
    }

    if (chatMode === "embed" && !embedSiteId?.trim()) {
      setChatError("Missing site id for chat.");
      return;
    }

    setChatError(null);
    const userLine: ChatLine = {
      id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      role: "user",
      content: text,
    };
    setMessages((prev) => [...prev, userLine]);
    setDraft("");
    setChatLoading(true);

    const history = [...messages, userLine].map((m) => ({
      role: m.role,
      content: m.content,
    }));

    let pageUrl = "";
    let timeLabel = "unknown";
    let visitedLabel = "unknown";
    if (typeof window !== "undefined") {
      pageUrl = simulatedPath?.trim()
        ? `${window.location.origin}${pathForTriggers}`
        : window.location.href;
      try {
        const startRaw = sessionStorage.getItem("converd-session-start");
        const start = startRaw ? Number(startRaw) : Date.now();
        const sec = Math.max(0, Math.round((Date.now() - start) / 1000));
        timeLabel = `${sec}s`;
        const vRaw = sessionStorage.getItem("converd-pages-visited");
        const v = vRaw ? (JSON.parse(vRaw) as string[]) : [];
        visitedLabel = v.length ? v.join(", ") : pathForTriggers;
      } catch {
        visitedLabel = pathForTriggers;
      }
    }

    const url =
      chatMode === "embed" ? "/api/embed/chat" : "/api/ai/chat";

    const imageCandidates = attachments.filter(
      (a) => a.file.type.startsWith("image/") && a.file.size <= 5 * 1024 * 1024,
    );
    const imageAttachments: ChatImageAttachment[] = [];
    for (const item of imageCandidates.slice(0, 3)) {
      try {
        imageAttachments.push({
          name: item.file.name,
          contentType: item.file.type,
          sizeBytes: item.file.size,
          dataUrl: await fileToDataUrl(item.file),
        });
      } catch {
        // Ignore unreadable files and keep request flowing.
      }
    }
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: chatMode === "dashboard" ? "include" : "omit",
        body: JSON.stringify({
          ...(chatMode === "embed" ? { siteId: embedSiteId } : {}),
          sessionId,
          messages: history,
          imageAttachments,
          pageUrl,
          timeOnPage: timeLabel,
          pagesVisited: visitedLabel,
          language: typeof navigator !== "undefined" ? navigator.language : "en",
        }),
      });
      const body = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        throw new Error(body.error ?? "Request failed");
      }
      const reply = body.message?.trim();
      if (!reply) throw new Error("Empty reply");
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
          role: "assistant",
          content: reply,
        },
      ]);
      if (attachments.length) {
        for (const a of attachments) {
          if (a.previewUrl) URL.revokeObjectURL(a.previewUrl);
        }
        setAttachments([]);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Something went wrong.";
      setChatError(msg);
    } finally {
      setChatLoading(false);
    }
  }, [
    chatLoading,
    chatMode,
    draft,
    embedSiteId,
    flashPreviewHint,
    messages,
    attachments,
    pathForTriggers,
    sessionId,
    simulatedPath,
  ]);

  const {
    agentName,
    accent,
    collapsedLauncherBg,
    logoDataUrl,
    agentTheme,
    welcomeExamplePrompts: rawWelcomeExamplePrompts,
    showPoweredByConverd,
  } = branding;
  const showNameWhenCollapsed = false;
  const welcomeExamplePrompts = Array.isArray(rawWelcomeExamplePrompts)
    ? rawWelcomeExamplePrompts
    : AGENT_BRANDING_DEFAULTS.welcomeExamplePrompts;

  const headerIsLight = hexLuminance(accent) > 0.55;
  const headerFg = headerIsLight ? "#141413" : "#fafaf8";

  const dockIsLight = hexLuminance(collapsedLauncherBg) > 0.55;
  const dockFg = dockIsLight ? "#141413" : "#fafaf8";

  const isDark = agentTheme === "dark";

  const shellBg = isDark ? "#121212" : "#fffffc";
  const lineColor = isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.1)";
  const headerBorder = lineColor;
  const msgAreaBg = shellBg;
  const agentBubbleBg = shellBg;
  const agentBubbleBorder = lineColor;
  const textPrimary = isDark ? "#ffffff" : "#2c2c29";
  const textMuted = isDark ? "rgba(255,255,255,0.45)" : "rgba(44,44,41,0.5)";
  const composerOuterBorder = lineColor;
  const composerInnerBg = shellBg;
  const composerToolbarBg = isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)";
  const iconMuted = isDark ? "#9ca3af" : "#6b7280";
  const sendBg = isDark ? "#404045" : accent;
  const sendFg = headerFg;
  const footerLogoVariant = isDark ? ("onDark" as const) : ("onLight" as const);

  const easeOut = [0.2, 0.85, 0.35, 1] as const;
  const dockSpring = reduceMotion
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 520, damping: 38, mass: 0.85 };
  const panelTransition = reduceMotion
    ? { duration: 0 }
    : { duration: 0.34, ease: easeOut };

  /** Minimize control on expanded panel — intentionally smaller than collapsed launcher. */
  const dockMinimizeLayout =
    "flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[15px] font-semibold";

  /** Collapsed launcher (logo only). */
  const dockLauncherFabLayout =
    "flex h-14 w-14 shrink-0 items-center justify-center rounded-xl p-1 text-[15px] font-semibold";

  /** Hairline edge only — no drop shadow (avoids “glow” in light & dark preview). */
  const dockEdge =
    "0 0 0 1px " + (isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)");

  /** Minimize + collapsed launcher — uses `collapsedLauncherBg`, not header accent. */
  const dockFabStyle: CSSProperties = {
    backgroundColor: collapsedLauncherBg,
    color: dockFg,
    boxShadow: dockEdge,
  };
  const triggerBannerBg = isDark ? "rgba(20,20,22,0.94)" : "rgba(255,255,252,0.96)";
  const triggerBannerFg = isDark ? "rgba(255,255,255,0.9)" : "rgba(20,20,19,0.88)";
  const triggerBannerBorder = isDark ? "rgba(255,255,255,0.13)" : "rgba(0,0,0,0.09)";

  const collapsedShellClass =
    expanded
      ? ""
      : `flex w-full flex-col justify-end${
          collapsedReservePx == null ? " min-h-[min(540px,73vh)]" : ""
        }`;

  return (
    <div
      className={`relative mx-auto w-full max-w-[392px] ${collapsedShellClass} ${className ?? ""}`}
      style={{
        fontFamily:
          '"Codec Pro", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        ...(!expanded && collapsedReservePx != null
          ? { minHeight: collapsedReservePx }
          : {}),
      }}
    >
      <LayoutGroup id="converd-agent-widget-dock">
        <AnimatePresence initial={false} mode="popLayout">
          {expanded ? (
            <motion.div
              key="panel"
              ref={expandedPanelRef}
              initial={reduceMotion ? false : { opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduceMotion ? undefined : { opacity: 0, scale: 0.92 }}
              transition={panelTransition}
              className="relative w-full"
              style={{ transformOrigin: "100% 100%" }}
            >
            <AnimatePresence>
              {previewToastVisible && chatMode === "off" ? (
                <motion.div
                  key="preview-toast"
                  initial={reduceMotion ? false : { opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
                  transition={{ duration: reduceMotion ? 0 : 0.18 }}
                  className="pointer-events-none absolute left-1/2 top-3 z-30 max-w-[min(100%,280px)] -translate-x-1/2 rounded-full px-3 py-1 text-center text-[11px] font-medium leading-tight"
                  style={{
                    backgroundColor: isDark
                      ? "rgba(38,38,40,0.96)"
                      : "rgba(28,28,30,0.92)",
                    color: "#fafafa",
                    border: "1px solid rgba(255,255,255,0.12)",
                  }}
                  role="status"
                >
                  Preview only — not sent.
                </motion.div>
              ) : null}
            </AnimatePresence>
            <div
              className={`relative overflow-hidden rounded-2xl ring-1 ${
                isDark ? "ring-white/[0.12]" : "ring-black/[0.1]"
              }`}
              style={{ backgroundColor: shellBg }}
            >
              <header
                className="flex items-center justify-between gap-2 border-b px-3 py-3 sm:px-4"
                style={{
                  backgroundColor: accent,
                  color: headerFg,
                  borderColor: headerBorder,
                }}
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg p-1.5"
                    style={{
                      background: headerIsLight ? "rgba(0,0,0,0.08)" : "rgba(255,255,255,0.12)",
                    }}
                  >
                    {logoDataUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- user data URL
                      <img
                        src={logoDataUrl}
                        alt=""
                        className="h-full w-full rounded-md object-cover"
                      />
                    ) : (
                      <span
                        className="text-[15px] font-semibold tabular-nums opacity-90"
                        style={{ color: headerFg }}
                      >
                        {agentName.slice(0, 1).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p
                      className="truncate text-[17px] font-semibold leading-tight tracking-tight"
                      style={{ color: headerFg }}
                    >
                      {agentName}
                    </p>
                    <p
                      className="mt-0.5 flex min-w-0 items-center gap-1.5 truncate text-[12px] font-medium leading-none"
                      style={{ opacity: headerIsLight ? 0.62 : 0.78 }}
                    >
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500 shadow-[0_0_0_1px_rgba(255,255,255,0.25)]"
                        aria-hidden
                      />
                      Online
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={collapse}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-black/10"
                  style={{
                    color: headerFg,
                    opacity: 0.85,
                  }}
                  aria-label="Close"
                >
                  <X className="h-5 w-5" strokeWidth={1.75} />
                </button>
              </header>

              <div
                className="flex h-[min(52vh,380px)] flex-col px-3 py-4 sm:px-4"
                style={{ backgroundColor: msgAreaBg }}
              >
                <p
                  className="shrink-0 text-center text-[10px] font-medium uppercase tracking-wider"
                  style={{ color: textMuted }}
                >
                  Today
                </p>
                <div ref={msgScrollRef} className="mt-3 flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto pr-0.5">
                  {messages.map((m, idx) => (
                    <div
                      key={m.id}
                      ref={
                        m.role === "assistant" && idx === messages.length - 1
                          ? latestAssistantMessageRef
                          : null
                      }
                      className={m.role === "user" ? "flex justify-end" : "flex justify-start"}
                    >
                      <motion.div
                        initial={
                          m.role === "assistant" && !reduceMotion ? { opacity: 0, y: 6 } : false
                        }
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: reduceMotion ? 0 : 0.18, ease: "easeOut" }}
                        className="max-w-[92%]"
                      >
                        <div
                          className={`select-text rounded-xl px-[14px] py-[12px] text-[15px] leading-[1.45] ${
                            m.role === "user" ? "rounded-br-md" : "rounded-bl-md"
                          }`}
                          style={
                            m.role === "user"
                              ? {
                                  backgroundColor: isDark
                                    ? "rgba(255,255,255,0.08)"
                                    : "rgba(0,0,0,0.06)",
                                  color: textPrimary,
                                  border: `1px solid ${agentBubbleBorder}`,
                                }
                              : {
                                  backgroundColor: agentBubbleBg,
                                  color: textPrimary,
                                  border: `1px solid ${agentBubbleBorder}`,
                                }
                          }
                        >
                          {m.role === "assistant" ? (
                            <AssistantMarkdown content={m.content} />
                          ) : (
                            <span className="whitespace-pre-wrap">{m.content}</span>
                          )}
                        </div>
                        {m.id === "welcome" && m.role === "assistant" ? (
                          <div className="mt-1.5 flex flex-col items-start gap-1 pl-1">
                            {welcomeExamplePrompts
                              .map((p) => p.trim())
                              .filter(Boolean)
                              .slice(0, 3)
                              .map((prompt, idx) => (
                                <button
                                  key={`welcome-example-${idx}`}
                                  type="button"
                                  onClick={() => {
                                    setDraft(prompt);
                                    composerInputRef.current?.focus();
                                  }}
                                  className="inline-flex items-center gap-1.5 rounded-md border px-1 py-0.5 text-left text-[12px] leading-snug transition-colors hover:opacity-95 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset"
                                  style={{
                                    color: isDark
                                      ? "rgba(255,255,255,0.7)"
                                      : "rgba(65,65,62,0.52)",
                                    backgroundColor: isDark
                                      ? "rgba(255,255,255,0.02)"
                                      : "rgba(0,0,0,0.018)",
                                    borderColor: isDark
                                      ? "rgba(255,255,255,0.1)"
                                      : "rgba(0,0,0,0.075)",
                                  }}
                                >
                                  <ChevronRight className="h-3 w-3 shrink-0 opacity-80" aria-hidden />
                                  <span>{prompt}</span>
                                </button>
                              ))}
                          </div>
                        ) : null}
                      </motion.div>
                    </div>
                  ))}
                  {chatLoading ? (
                    <div className="flex justify-start">
                      <div
                        className="rounded-xl rounded-bl-md border px-[14px] py-[12px] text-[14px] leading-[1.45]"
                        style={{
                          backgroundColor: agentBubbleBg,
                          color: textMuted,
                          borderColor: agentBubbleBorder,
                        }}
                      >
                        <span className="inline-flex items-center gap-1">
                          <motion.span
                            className="h-1.5 w-1.5 rounded-full bg-current"
                            animate={reduceMotion ? undefined : { opacity: [0.25, 1, 0.25] }}
                            transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
                          />
                          <motion.span
                            className="h-1.5 w-1.5 rounded-full bg-current"
                            animate={reduceMotion ? undefined : { opacity: [0.25, 1, 0.25] }}
                            transition={{
                              duration: 1.1,
                              repeat: Infinity,
                              ease: "easeInOut",
                              delay: 0.18,
                            }}
                          />
                          <motion.span
                            className="h-1.5 w-1.5 rounded-full bg-current"
                            animate={reduceMotion ? undefined : { opacity: [0.25, 1, 0.25] }}
                            transition={{
                              duration: 1.1,
                              repeat: Infinity,
                              ease: "easeInOut",
                              delay: 0.36,
                            }}
                          />
                        </span>
                      </div>
                    </div>
                  ) : null}
                </div>
                {chatError || micError ? (
                  <p className="text-center text-[12px] leading-snug text-red-600/90 dark:text-red-400/95">
                    {micError || chatError}
                  </p>
                ) : null}
              </div>

              <div
                className="border-t px-3 pb-3 pt-2 sm:px-4"
                style={{ borderColor: lineColor }}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  multiple
                  accept="image/*,.pdf,.doc,.docx,.txt,.zip"
                  onChange={onFilesSelected}
                  aria-hidden
                  tabIndex={-1}
                />
                <div
                  className="rounded-xl border p-1.5 sm:p-2"
                  style={{
                    borderColor: composerOuterBorder,
                    backgroundColor: composerInnerBg,
                    boxShadow: isDark ? "inset 0 1px 0 rgba(255,255,255,0.04)" : undefined,
                  }}
                >
                  {attachments.length > 0 ? (
                    <div
                      className="mb-1.5 flex gap-1.5 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                      role="list"
                      aria-label="Attached files"
                    >
                      {attachments.map((a) => (
                        <div
                          key={a.id}
                          role="listitem"
                          className="relative h-12 w-12 shrink-0 overflow-hidden rounded-md border"
                          style={{
                            borderColor: isDark
                              ? "rgba(255,255,255,0.14)"
                              : "rgba(0,0,0,0.1)",
                            backgroundColor: a.previewUrl
                              ? isDark
                                ? "#1a1a1c"
                                : "#e8e7e2"
                              : composerToolbarBg,
                          }}
                        >
                          {a.previewUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element -- blob URL from user file
                            <img
                              src={a.previewUrl}
                              alt=""
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full flex-col items-center justify-center gap-0.5 px-0.5">
                              <FileText
                                className="h-3.5 w-3.5 shrink-0 opacity-70"
                                style={{ color: iconMuted }}
                                strokeWidth={1.75}
                                aria-hidden
                              />
                              <span
                                className="line-clamp-2 w-full text-center text-[8px] font-medium leading-[1.1]"
                                style={{ color: textMuted }}
                                title={a.file.name}
                              >
                                {fileLabel(a.file)}
                              </span>
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => removeAttachment(a.id)}
                            className="absolute right-0 top-0 flex h-4 w-4 items-center justify-center rounded-bl-md bg-black/55 text-white backdrop-blur-[2px] transition-colors hover:bg-black/75"
                            aria-label={`Remove ${a.file.name}`}
                          >
                            <X className="h-2.5 w-2.5" strokeWidth={2.5} />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : null}
                  <textarea
                    ref={composerInputRef}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        void sendMessage();
                      }
                    }}
                    placeholder="Ask a question…"
                    rows={1}
                    className="max-h-[4.5rem] min-h-[1.75rem] w-full resize-none bg-transparent px-1.5 py-0.5 text-[14px] leading-snug outline-none placeholder:opacity-50"
                    style={{ color: textPrimary }}
                    aria-label={
                      chatMode === "off" ? "Message (preview only)" : "Message"
                    }
                  />
                  <div
                    className="flex items-center justify-between gap-1.5 border-t pt-1.5"
                    style={{ borderColor: lineColor }}
                  >
                    <div
                      ref={emojiPanelRef}
                      className="relative flex items-center rounded-md p-0.5"
                      style={{ backgroundColor: composerToolbarBg }}
                    >
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="flex h-7 w-7 items-center justify-center rounded text-[#9ca3af] transition-colors hover:bg-black/5 hover:text-[#d1d5db] dark:hover:bg-white/10"
                        style={{ color: iconMuted }}
                        aria-label="Attach file"
                      >
                        <Paperclip className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEmojiOpen((o) => !o)}
                        className={`flex h-7 w-7 items-center justify-center rounded transition-colors hover:bg-black/5 dark:hover:bg-white/10 ${
                          emojiOpen ? "bg-black/10 dark:bg-white/15" : ""
                        }`}
                        style={{ color: iconMuted }}
                        aria-expanded={emojiOpen}
                        aria-label="Emoji"
                      >
                        <Smile className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                      {emojiOpen ? (
                        <div
                          className="absolute bottom-full left-0 z-10 mb-1.5 flex max-w-[220px] flex-wrap gap-1 rounded-lg border p-2 shadow-lg"
                          style={{
                            borderColor: composerOuterBorder,
                            backgroundColor: composerInnerBg,
                            boxShadow: "0 8px 24px rgba(0,0,0,0.2)",
                          }}
                        >
                          {QUICK_EMOJIS.map((em) => (
                            <button
                              key={em}
                              type="button"
                              className="flex h-8 w-8 items-center justify-center rounded-md text-lg leading-none transition-colors hover:bg-black/5 dark:hover:bg-white/10"
                              onClick={() => appendEmoji(em)}
                            >
                              {em}
                            </button>
                          ))}
                        </div>
                      ) : null}
                      {speechSupported ? (
                        <button
                          type="button"
                          onClick={toggleListening}
                          className={`relative flex h-7 w-7 items-center justify-center rounded transition-colors ${
                            listening
                              ? "bg-red-500/15 text-red-500 dark:bg-red-400/20 dark:text-red-400"
                              : "hover:bg-black/5 dark:hover:bg-white/10"
                          }`}
                          style={listening ? undefined : { color: iconMuted }}
                          aria-label={listening ? "Stop recording" : "Voice input"}
                        >
                          <Mic className="h-4 w-4" strokeWidth={1.75} />
                          {listening ? (
                            <motion.span
                              className="absolute inset-0 rounded"
                              style={{ border: "2px solid currentColor", opacity: 0.4 }}
                              animate={{ scale: [1, 1.35, 1], opacity: [0.4, 0, 0.4] }}
                              transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
                            />
                          ) : null}
                        </button>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => void sendMessage()}
                      disabled={chatLoading}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-opacity hover:opacity-90 disabled:opacity-50"
                      style={{ backgroundColor: sendBg, color: sendFg }}
                      aria-label={chatMode === "off" ? "Send (preview only)" : "Send"}
                    >
                      <ArrowUp className="h-[17px] w-[17px]" strokeWidth={2.25} />
                    </button>
                  </div>
                </div>
              </div>

              {showPoweredByConverd ? (
                <div className="flex items-center justify-center gap-2 py-2.5 pb-4">
                  <span className="text-[11px]" style={{ color: textMuted }}>
                    Powered by
                  </span>
                  <div className="opacity-90">
                    <ConverdLogoMark variant={footerLogoVariant} width={68} height={14} />
                  </div>
                </div>
              ) : null}
            </div>

            {showNameWhenCollapsed ? (
              <button
                ref={minimizeFabRef}
                type="button"
                onClick={collapse}
                className={`${dockMinimizeLayout} absolute -bottom-1 right-0 transition-transform hover:scale-105 hover:brightness-[1.03] active:brightness-[0.97]`}
                style={{ ...dockFabStyle, marginBottom: "-4px" }}
                aria-label="Minimize"
              >
                <ChevronDown className="h-4 w-4" strokeWidth={2} />
              </button>
            ) : (
              <motion.button
                ref={minimizeFabRef}
                type="button"
                layoutId="converd-widget-dock-fab"
                onClick={collapse}
                className={`${dockMinimizeLayout} absolute -bottom-1 right-0 transition-transform hover:scale-105 hover:brightness-[1.03] active:brightness-[0.97]`}
                style={{ ...dockFabStyle, marginBottom: "-4px" }}
                transition={dockSpring}
                aria-label="Minimize"
              >
                <ChevronDown className="h-4 w-4" strokeWidth={2} />
              </motion.button>
            )}
          </motion.div>
        ) : showNameWhenCollapsed ? (
          <motion.div
            key="launcher-pill"
            initial={reduceMotion ? false : { opacity: 0, scale: 0.35 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0, scale: 0.35 }}
            transition={panelTransition}
            className="relative flex w-full shrink-0 justify-end"
            style={{ transformOrigin: "100% 100%" }}
          >
            <AnimatePresence>
              {triggerBannerText ? (
                <motion.div
                  key="trigger-banner-pill"
                  initial={reduceMotion ? false : { opacity: 0, y: 10, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduceMotion ? undefined : { opacity: 0, y: 6, scale: 0.99 }}
                  transition={{ duration: reduceMotion ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute bottom-[calc(100%+0.5rem)] right-0 z-20 max-w-[min(92vw,22rem)] rounded-xl px-3 py-2 text-xs leading-relaxed shadow-lg"
                  style={{
                    backgroundColor: triggerBannerBg,
                    color: triggerBannerFg,
                    border: `1px solid ${triggerBannerBorder}`,
                    boxShadow: isDark
                      ? "0 8px 22px rgba(0,0,0,0.38)"
                      : "0 8px 22px rgba(0,0,0,0.16)",
                  }}
                >
                  {triggerBannerText}
                </motion.div>
              ) : null}
            </AnimatePresence>
            <button
              type="button"
              onClick={open}
              className="flex max-w-[min(100%,280px)] items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition-transform hover:scale-[1.02] hover:brightness-[1.03] active:brightness-[0.97]"
              style={{
                marginBottom: "-4px",
                backgroundColor: collapsedLauncherBg,
                color: dockFg,
                boxShadow: dockEdge,
              }}
              aria-label={`Open chat — ${agentName}`}
            >
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg p-0.5"
                style={{
                  background: dockIsLight
                    ? "rgba(0,0,0,0.08)"
                    : "rgba(255,255,255,0.12)",
                }}
              >
                {logoDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={logoDataUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span
                    className="text-[15px] font-semibold opacity-90"
                    style={{ color: dockFg }}
                  >
                    {agentName.slice(0, 1).toUpperCase()}
                  </span>
                )}
              </div>
              <span className="min-w-0 truncate text-[14px] font-semibold">
                {agentName}
              </span>
              <ChevronUp
                className="h-5 w-5 shrink-0 opacity-90"
                strokeWidth={2}
                aria-hidden
              />
            </button>
          </motion.div>
        ) : (
          <motion.div
            key="launcher-fab"
            className="relative flex w-full shrink-0 justify-end"
          >
            <AnimatePresence>
              {triggerBannerText ? (
                <motion.div
                  key="trigger-banner-fab"
                  initial={reduceMotion ? false : { opacity: 0, y: 10, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduceMotion ? undefined : { opacity: 0, y: 6, scale: 0.99 }}
                  transition={{ duration: reduceMotion ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute bottom-[calc(100%+0.5rem)] right-0 z-20 max-w-[min(92vw,22rem)] rounded-xl px-3 py-2 text-xs leading-relaxed shadow-lg"
                  style={{
                    backgroundColor: triggerBannerBg,
                    color: triggerBannerFg,
                    border: `1px solid ${triggerBannerBorder}`,
                    boxShadow: isDark
                      ? "0 8px 22px rgba(0,0,0,0.38)"
                      : "0 8px 22px rgba(0,0,0,0.16)",
                  }}
                >
                  {triggerBannerText}
                </motion.div>
              ) : null}
            </AnimatePresence>
            <motion.button
              type="button"
              layoutId="converd-widget-dock-fab"
              onClick={open}
              className={`${dockLauncherFabLayout} hover:scale-105 hover:brightness-[1.03] active:brightness-[0.97]`}
              style={{ ...dockFabStyle, marginBottom: "-4px" }}
              transition={dockSpring}
              aria-label={`Open chat — ${agentName}`}
            >
              {logoDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoDataUrl}
                  alt=""
                  className="h-12 w-12 shrink-0 rounded-[10px] object-cover"
                />
              ) : (
                <span className="text-[26px] font-semibold leading-none opacity-90">
                  {agentName.slice(0, 1).toUpperCase()}
                </span>
              )}
            </motion.button>
          </motion.div>
        )}
        </AnimatePresence>
      </LayoutGroup>
    </div>
  );
}
