import {
  getSessionResourceFiles,
  setSessionResourceFiles,
} from "@/lib/agent-session-cache";

export const RESOURCE_FILES_STORAGE_KEY = "converd-agent-resource-files";

export type AgentResourceFile = {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  addedAt: string;
  textExcerpt?: string;
};

const MAX_FILES = 14;
const MAX_BYTES_READ = 320_000;
/** Stored for AI — large enough for PDF extracts. */
const MAX_EXCERPT_LEN = 12_000;

const ACCEPT_MIME = new Set([
  "application/pdf",
]);

function isAcceptedMime(m: string): boolean {
  return ACCEPT_MIME.has(m);
}

export function loadResourceFiles(): AgentResourceFile[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = getSessionResourceFiles();
    if (!parsed?.length) return [];
    return parsed.filter(
      (x): x is AgentResourceFile =>
        typeof x === "object" &&
        x !== null &&
        typeof (x as AgentResourceFile).id === "string" &&
        typeof (x as AgentResourceFile).name === "string",
    );
  } catch {
    return [];
  }
}

function saveResourceFiles(files: AgentResourceFile[]): void {
  setSessionResourceFiles(files);
}

/** Replace local cache (e.g. after loading from cloud). */
export function persistResourceFiles(files: AgentResourceFile[]): void {
  saveResourceFiles(files);
}

function excerptFromText(text: string): string {
  const t = text.replace(/\u0000/g, "").trim();
  if (t.length <= MAX_EXCERPT_LEN) return t;
  return `${t.slice(0, MAX_EXCERPT_LEN)}…`;
}

export async function addResourceFilesFromInput(
  fileList: FileList | File[],
  existing: AgentResourceFile[],
): Promise<{ next: AgentResourceFile[]; errors: string[] }> {
  const arr = Array.from(fileList);
  const errors: string[] = [];
  let merged = [...existing];

  for (const file of arr) {
    if (merged.length >= MAX_FILES) {
      errors.push(`Limit of ${MAX_FILES} files reached.`);
      break;
    }
    if (file.size > MAX_BYTES_READ) {
      errors.push(
        `"${file.name}" is too large (max. ${Math.round(MAX_BYTES_READ / 1024)} KB in this preview).`,
      );
      continue;
    }
    if (!isAcceptedMime(file.type) && !file.name.match(/\.pdf$/i)) {
      errors.push(`"${file.name}" has an unsupported type.`);
      continue;
    }

    const id =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

    const entry: AgentResourceFile = {
      id,
      name: file.name,
      mimeType: file.type || "application/octet-stream",
      size: file.size,
      addedAt: new Date().toISOString(),
    };

    const mime = entry.mimeType;
    const isPdf =
      mime === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (isPdf) {
      try {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/knowledge/parse-file", {
          method: "POST",
          body: fd,
        });
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          errors.push(body.error ?? `Could not read PDF "${file.name}".`);
          continue;
        }
        const body = (await res.json()) as { text?: string };
        const text = typeof body.text === "string" ? body.text : "";
        const trimmed = text.replace(/\u0000/g, "").trim();
        if (!trimmed.length) {
          errors.push(
            `"${file.name}" has no extractable text (scanned PDFs / images are not supported).`,
          );
          continue;
        }
        entry.textExcerpt = excerptFromText(text);
      } catch {
        errors.push(`"${file.name}" could not be read.`);
        continue;
      }
    } else {
      errors.push(`"${file.name}" has an unsupported type.`);
      continue;
    }

    merged = [...merged, entry];
  }

  saveResourceFiles(merged);
  return { next: merged, errors };
}

export function removeResourceFile(id: string, existing: AgentResourceFile[]): AgentResourceFile[] {
  const next = existing.filter((f) => f.id !== id);
  saveResourceFiles(next);
  return next;
}
