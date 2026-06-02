import { describe, it, expect } from "vitest";
import { normalizeHost, hostMatchesPattern, findSite } from "./match";
import type { SiteConfig } from "./types";

const site = (pattern: string): SiteConfig => ({
  pattern,
  rules: {
    dailyQuota: { enabled: false, minutes: 0 },
    session: { enabled: false, minutes: 0 },
    timeRanges: { enabled: false, ranges: [] },
  },
});

describe("normalizeHost", () => {
  it("extracts a lowercase host without www or protocol", () => {
    expect(normalizeHost("https://www.YouTube.com/watch?v=1")).toBe("youtube.com");
  });
  it("returns empty string for non-http urls", () => {
    expect(normalizeHost("chrome://extensions")).toBe("");
    expect(normalizeHost("about:blank")).toBe("");
  });
});

describe("hostMatchesPattern", () => {
  it("matches exact domain", () => {
    expect(hostMatchesPattern("youtube.com", "youtube.com")).toBe(true);
  });
  it("matches subdomains", () => {
    expect(hostMatchesPattern("m.youtube.com", "youtube.com")).toBe(true);
  });
  it("does not match a different domain ending in the pattern", () => {
    expect(hostMatchesPattern("notyoutube.com", "youtube.com")).toBe(false);
  });
});

describe("findSite", () => {
  const sites = [site("youtube.com"), site("twitch.tv")];
  it("finds the matching site config", () => {
    expect(findSite("https://www.youtube.com/feed", sites)?.pattern).toBe("youtube.com");
  });
  it("returns null when no site matches", () => {
    expect(findSite("https://github.com", sites)).toBeNull();
  });
});
