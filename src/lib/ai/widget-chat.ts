import type { ConverdUserData } from "@/lib/user-data";
import {
  buildWidgetSystemPrompt,
  buildSalesConversationProgressHint,
  type WidgetPromptContext,
} from "@/lib/ai/widget-system-prompt";
import {
  OPENAI_DEFAULT_MODEL,
  openaiChat,
  openaiChatWithImages,
  type ChatMessage,
  type ImageAttachment,
} from "@/lib/ai/openai";
import { classifyMessage, type MessageClassification } from "@/lib/ai/categories";

export type WidgetChatTurn = { role: "user" | "assistant"; content: string };

export type RunWidgetChatInput = {
  userData: ConverdUserData;
  history: WidgetChatTurn[];
  imageAttachments?: ImageAttachment[];
  pageUrl: string;
  timeOnPageLabel: string;
  pagesVisitedLabel: string;
  detectedLanguage: string;
};

export type WidgetChatResult = {
  message: string;
  classification: MessageClassification;
};

const RECENT_WINDOW = 10;
const DEFAULT_MAX_TOKENS = 750;

async function compressOlderMessages(
  turns: WidgetChatTurn[],
): Promise<string> {
  if (turns.length === 0) return "";
  const transcript = turns
    .map((t) => `${t.role === "user" ? "Visitor" : "Agent"}: ${t.content}`)
    .join("\n");
  try {
    return await openaiChat(
      [
        {
          role: "system",
          content:
            "Compress the following conversation excerpt into a concise summary (max 150 words). " +
            "Preserve key facts the visitor shared (name, company, needs, objections) and any commitments the agent made. " +
            "Output ONLY the summary, no preamble.",
        },
        { role: "user", content: transcript },
      ],
      { model: OPENAI_DEFAULT_MODEL, temperature: 0, max_tokens: 250 },
    );
  } catch {
    return transcript.slice(0, 600);
  }
}

export async function runWidgetChat(input: RunWidgetChatInput): Promise<WidgetChatResult> {
  const { userData } = input;
  const compressed = userData.aiKnowledge?.compressed?.trim() ?? "";
  const fallback =
    !compressed && userData.siteKnowledge
      ? [
          userData.siteKnowledge.companyName
            ? `Company: ${userData.siteKnowledge.companyName}`
            : "",
          userData.siteKnowledge.pages?.length
            ? `Pages: ${userData.siteKnowledge.pages.map((p) => `${p.title} (${p.path})`).join("; ")}`
            : "",
        ]
          .filter(Boolean)
          .join("\n")
      : "";

  const websiteData = compressed || fallback;

  const ctx: WidgetPromptContext = {
    tone: userData.tone,
    branding: userData.branding,
    profile: userData.profile,
    siteKnowledge: userData.siteKnowledge,
    websiteData,
    pageUrl: input.pageUrl,
    timeOnPage: input.timeOnPageLabel,
    pagesVisited: input.pagesVisitedLabel,
    detectedLanguage: input.detectedLanguage,
  };

  const system = buildWidgetSystemPrompt(ctx);
  const salesProgressHint = buildSalesConversationProgressHint(input.history);

  const allTurns = input.history;
  let contextPrefix = "";
  let recentTurns: WidgetChatTurn[];

  if (allTurns.length > RECENT_WINDOW) {
    const olderTurns = allTurns.slice(0, allTurns.length - RECENT_WINDOW);
    recentTurns = allTurns.slice(allTurns.length - RECENT_WINDOW);
    contextPrefix = await compressOlderMessages(olderTurns);
  } else {
    recentTurns = allTurns;
  }

  const messages: ChatMessage[] = [
    { role: "system", content: system },
    { role: "system", content: salesProgressHint },
  ];

  if (contextPrefix) {
    messages.push({
      role: "system",
      content: `Earlier conversation summary:\n${contextPrefix}`,
    });
  }

  messages.push(
    ...recentTurns.map((m) => ({
      role: m.role,
      content: m.content,
    })),
  );

  const latestUserMsg = input.history.filter((m) => m.role === "user").at(-1)?.content ?? "";

  const imageAttachments = input.imageAttachments ?? [];
  const assistantReplyPromise =
    imageAttachments.length > 0
      ? openaiChatWithImages(messages, imageAttachments, {
          model: OPENAI_DEFAULT_MODEL,
          temperature: 0.45,
          max_tokens: DEFAULT_MAX_TOKENS,
        }).catch(async () => {
          // Fallback path if vision input fails: keep chat functional with image metadata context.
          const imageSummary = imageAttachments
            .map((a) => `${a.name} (${a.contentType}, ${Math.round(a.sizeBytes / 1024)}KB)`)
            .join("; ");
          const fallbackMessages: ChatMessage[] = [
            ...messages,
            {
              role: "system",
              content:
                `Image attachments were provided but could not be parsed as vision input. ` +
                `Use this metadata context only: ${imageSummary}.`,
            },
          ];
          return openaiChat(fallbackMessages, {
            model: OPENAI_DEFAULT_MODEL,
            temperature: 0.45,
            max_tokens: DEFAULT_MAX_TOKENS,
          });
        })
      : openaiChat(messages, {
          model: OPENAI_DEFAULT_MODEL,
          temperature: 0.45,
          max_tokens: DEFAULT_MAX_TOKENS,
        });

  const [message, classification] = await Promise.all([
    assistantReplyPromise,
    classifyMessage(latestUserMsg),
  ]);

  return { message, classification };
}
