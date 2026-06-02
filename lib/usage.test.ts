import { describe, it, expect } from "vitest";
import {
  todayString,
  emptySiteUsage,
  getSiteUsage,
  resetIfNewDay,
  applyUnblock,
  applyAutoReset,
} from "./usage";
import type { Usage } from "./types";

const monday10 = new Date(2026, 5, 1, 10, 0, 0);

describe("todayString", () => {
  it("formats local date as YYYY-MM-DD", () => {
    expect(todayString(monday10)).toBe("2026-06-01");
  });
});

describe("getSiteUsage", () => {
  it("returns a fresh record for an unknown site", () => {
    const usage: Usage = { date: "2026-06-01", perSite: {} };
    expect(getSiteUsage(usage, "youtube.com")).toEqual(emptySiteUsage());
  });
});

describe("resetIfNewDay", () => {
  it("wipes perSite when the date changed", () => {
    const usage: Usage = {
      date: "2026-05-31",
      perSite: { "youtube.com": { ...emptySiteUsage(), secondsToday: 999 } },
    };
    const next = resetIfNewDay(usage, monday10);
    expect(next).toEqual({ date: "2026-06-01", perSite: {} });
  });

  it("returns the same usage when the date is unchanged", () => {
    const usage: Usage = {
      date: "2026-06-01",
      perSite: { "youtube.com": { ...emptySiteUsage(), secondsToday: 5 } },
    };
    expect(resetIfNewDay(usage, monday10)).toBe(usage);
  });
});

describe("applyUnblock", () => {
  it("zeros the quota counter for a dailyQuota block", () => {
    const next = applyUnblock(
      { ...emptySiteUsage(), secondsToday: 1800, blockedSince: 123 },
      "dailyQuota",
    );
    expect(next.secondsToday).toBe(0);
    expect(next.blockedSince).toBeNull();
  });

  it("clears the session start for a session block", () => {
    const next = applyUnblock(
      { ...emptySiteUsage(), sessionStartedAt: 123, blockedSince: 123 },
      "session",
    );
    expect(next.sessionStartedAt).toBeNull();
    expect(next.blockedSince).toBeNull();
  });

  it("sets bypassUntilLeave for a timeRanges block", () => {
    const next = applyUnblock(
      { ...emptySiteUsage(), blockedSince: 123 },
      "timeRanges",
    );
    expect(next.bypassUntilLeave).toBe(true);
    expect(next.blockedSince).toBeNull();
  });
});

describe("applyAutoReset", () => {
  it("zeros counters once blocked longer than the threshold", () => {
    const blockedSince = monday10.getTime() - 3 * 60 * 60 * 1000; // 3h ago
    const next = applyAutoReset(
      { ...emptySiteUsage(), secondsToday: 1800, sessionStartedAt: 1, blockedSince },
      monday10,
      2,
    );
    expect(next.secondsToday).toBe(0);
    expect(next.sessionStartedAt).toBeNull();
    expect(next.blockedSince).toBeNull();
  });

  it("leaves usage untouched before the threshold", () => {
    const blockedSince = monday10.getTime() - 1 * 60 * 60 * 1000; // 1h ago
    const input = { ...emptySiteUsage(), secondsToday: 1800, blockedSince };
    expect(applyAutoReset(input, monday10, 2)).toBe(input);
  });

  it("is a no-op when not blocked", () => {
    const input = { ...emptySiteUsage(), secondsToday: 1800 };
    expect(applyAutoReset(input, monday10, 2)).toBe(input);
  });
});
