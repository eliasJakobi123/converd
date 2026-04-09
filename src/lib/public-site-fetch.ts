/**
 * Shared fetch for probing / loading a public site root (same headers as site-scrape).
 */

export type PublicSiteUrlFailureCode =
  | "blocked"
  | "not_found"
  | "rate_limited"
  | "server_error"
  | "client_error"
  | "timeout"
  | "network"
  | "not_html";

export type FetchPublicHtmlResult =
  | { ok: true; url: string; html: string }
  | {
      ok: false;
      error: string;
      code: PublicSiteUrlFailureCode;
      httpStatus?: number;
    };

const FETCH_TIMEOUT_MS = 9000;

/** Same headers as the site crawler’s `fetchPage` (keep in sync). */
export const PUBLIC_SITE_FETCH_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  Accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9,de;q=0.8",
  "Sec-Fetch-Dest": "document",
  "Sec-Fetch-Mode": "navigate",
  "Sec-Fetch-Site": "none",
  "Upgrade-Insecure-Requests": "1",
  "Cache-Control": "no-cache",
} as const satisfies Record<string, string>;

export function normalizePublicSiteUrl(input: string): string | null {
  let u = input.trim();
  if (!u) return null;
  if (!/^https?:\/\//i.test(u)) u = `https://${u}`;
  try {
    const parsed = new URL(u);
    if (!parsed.hostname.includes(".")) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

function httpFailureMessage(status: number): {
  error: string;
  code: PublicSiteUrlFailureCode;
} {
  if (status === 401 || status === 403) {
    return {
      error:
        "This website blocked automated access. Try your homepage or another public page.",
      code: "blocked",
    };
  }
  if (status === 404) {
    return {
      error: "We could not find this page (404). Check the URL.",
      code: "not_found",
    };
  }
  if (status === 429) {
    return {
      error: "The site rate-limited our request. Wait a moment and try again.",
      code: "rate_limited",
    };
  }
  if (status >= 500 && status < 600) {
    return {
      error: "The website server returned an error. Try again later.",
      code: "server_error",
    };
  }
  return {
    error: `We could not access this website (HTTP ${status}).`,
    code: "client_error",
  };
}

/**
 * GET the URL (follows redirects), returns HTML or a structured failure for UI copy.
 */
export async function fetchPublicHtmlPage(
  normalizedUrl: string,
): Promise<FetchPublicHtmlResult> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(normalizedUrl, {
      method: "GET",
      headers: PUBLIC_SITE_FETCH_HEADERS,
      signal: ctrl.signal,
      cache: "no-store",
      redirect: "follow",
    });
    clearTimeout(timer);

    if (!res.ok) {
      const { error, code } = httpFailureMessage(res.status);
      return { ok: false, error, code, httpStatus: res.status };
    }

    const ct = res.headers.get("content-type") ?? "";
    if (
      /application\/pdf|application\/zip|application\/octet-stream|^image\/|^video\/|^audio\//i.test(
        ct,
      ) &&
      !/html|xml/i.test(ct)
    ) {
      return {
        ok: false,
        error: "This URL does not return a web page we can read.",
        code: "not_html",
      };
    }

    const html = await res.text();
    const finalUrl = res.url;
    return { ok: true, url: finalUrl, html };
  } catch (e) {
    clearTimeout(timer);
    const name = e instanceof Error ? e.name : "";
    if (name === "AbortError") {
      return {
        ok: false,
        error:
          "The website did not respond in time. It may be down, slow, or blocking requests.",
        code: "timeout",
      };
    }
    return {
      ok: false,
      error: "Could not reach this website. Check the URL and your connection.",
      code: "network",
    };
  }
}
