/** Canonical site origin for auth redirect URLs. Prefer NEXT_PUBLIC_SITE_URL in production. */
export function getRequestSiteUrl(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  if (configured) return configured;
  return new URL(request.url).origin;
}
