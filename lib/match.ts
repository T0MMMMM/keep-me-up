import type { BlockedSite } from "./types";

export function normalizeHost(url: string): string {
  let host: string;
  try {
    const u = new URL(url);
    if (u.protocol !== "http:" && u.protocol !== "https:") return "";
    host = u.hostname;
  } catch {
    return "";
  }
  return host.toLowerCase().replace(/^www\./, "");
}

export function hostMatchesPattern(host: string, pattern: string): boolean {
  const p = pattern.toLowerCase().replace(/^www\./, "");
  return host === p || host.endsWith("." + p);
}

export function findSite(url: string, sites: BlockedSite[]): BlockedSite | null {
  const host = normalizeHost(url);
  if (!host) return null;
  return (
    sites.find((s) => s.enabled && hostMatchesPattern(host, s.pattern)) ?? null
  );
}
