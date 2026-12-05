export function absoluteIziUrl(url?: string | null): string {
  if (!url) return "";
  if (/^https?:\/\//i.test(url)) return url;
  return `https://izi.market${url.startsWith("/") ? "" : "/"}${url}`;
}

/**
 * Only izi.market and its subdomains may be opened in the system browser.
 * Product URLs come from the API, so they must never be trusted blindly.
 */
export function isAllowedExternalUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return host === "izi.market" || host.endsWith(".izi.market");
  } catch {
    return false;
  }
}

export function safeExternalUrl(url?: string | null): string | null {
  const absolute = absoluteIziUrl(url);
  return absolute && isAllowedExternalUrl(absolute) ? absolute : null;
}
