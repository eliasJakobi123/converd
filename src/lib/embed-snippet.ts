function getHost(): string {
  if (typeof window !== "undefined") return window.location.origin;
  return process.env.NEXT_PUBLIC_APP_URL || "https://app.converd.app";
}

export function getConverdEmbedSnippet(siteId: string, organizationId?: string | null) {
  const host = getHost();
  const org = organizationId?.trim();
  const orgLine = org
    ? `\n  data-converd-org-id="${org.replace(/"/g, "&quot;")}"`
    : "";
  return `<script
  src="${host}/widget.js"
  data-converd-site-id="${siteId}"${orgLine}
  async
></script>`;
}

/** Backward-compatible default snippet used in legacy places. */
export const CONVERD_EMBED_SNIPPET = getConverdEmbedSnippet("YOUR_SITE_ID");
