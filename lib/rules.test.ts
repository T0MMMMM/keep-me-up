import { describe, it, expect } from "vitest";
import { isInTimeRange, evaluateRules } from "./rules";
import type { SiteConfig, SiteUsage, TimeRange } from "./types";

const freshUsage = (over: Partial<SiteUsage> = {}): SiteUsage => ({
  secondsToday: 0,
  sessionStartedAt: null,
  blockedSince: null,
  bypassUntilLeave: false,
  ...over,
});

const siteWith = (rules: Partial<SiteConfig["rules"]>): SiteConfig => ({
  pattern: "youtube.com",
  rules: {
    dailyQuota: { enabled: false, minutes: 0 },
    session: { enabled: false, minutes: 0 },
    timeRanges: { enabled: false, ranges: [] },
    ...rules,
  },
});

// Monday 2026-06-01 10:00 local
const monday10 = new Date(2026, 5, 1, 10, 0, 0);

describe("isInTimeRange", () => {
  const range: TimeRange = { days: [1, 2, 3, 4, 5], from: "09:00", to: "18:00" };
  it("is true inside a weekday range", () => {
    expect(isInTimeRange(monday10, [range])).toBe(true);
  });
  it("is false outside the hours", () => {
    expect(isInTimeRange(new Date(2026, 5, 1, 19, 0), [range])).toBe(false);
  });
  it("is false on an excluded day", () => {
    // Sunday 2026-05-31
    expect(isInTimeRange(new Date(2026, 4, 31, 10, 0), [range])).toBe(false);
  });
});

describe("evaluateRules", () => {
  it("blocks on daily quota when seconds exceed minutes", () => {
    const site = siteWith({ dailyQuota: { enabled: true, minutes: 30 } });
    const res = evaluateRules(site, freshUsage({ secondsToday: 1800 }), monday10);
    expect(res).toEqual({ blocked: true, rule: "dailyQuota" });
  });

  it("does not block under the quota", () => {
    const site = siteWith({ dailyQuota: { enabled: true, minutes: 30 } });
    const res = evaluateRules(site, freshUsage({ secondsToday: 1799 }), monday10);
    expect(res).toEqual({ blocked: false, rule: null });
  });

  it("blocks on continuous session length", () => {
    const site = siteWith({ session: { enabled: true, minutes: 15 } });
    const startedAt = monday10.getTime() - 15 * 60 * 1000;
    const res = evaluateRules(site, freshUsage({ sessionStartedAt: startedAt }), monday10);
    expect(res).toEqual({ blocked: true, rule: "session" });
  });

  it("blocks inside a time range", () => {
    const site = siteWith({
      timeRanges: { enabled: true, ranges: [{ days: [1], from: "09:00", to: "18:00" }] },
    });
    const res = evaluateRules(site, freshUsage(), monday10);
    expect(res).toEqual({ blocked: true, rule: "timeRanges" });
  });

  it("does not block a time range when bypassUntilLeave is set", () => {
    const site = siteWith({
      timeRanges: { enabled: true, ranges: [{ days: [1], from: "09:00", to: "18:00" }] },
    });
    const res = evaluateRules(site, freshUsage({ bypassUntilLeave: true }), monday10);
    expect(res).toEqual({ blocked: false, rule: null });
  });

  it("ignores disabled rules", () => {
    const site = siteWith({ dailyQuota: { enabled: false, minutes: 1 } });
    const res = evaluateRules(site, freshUsage({ secondsToday: 99999 }), monday10);
    expect(res).toEqual({ blocked: false, rule: null });
  });
});
