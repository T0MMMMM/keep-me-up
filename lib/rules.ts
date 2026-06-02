import type { BlockResult, SiteConfig, SiteUsage, TimeRange } from "./types";

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

export function isInTimeRange(now: Date, ranges: TimeRange[]): boolean {
  const day = now.getDay();
  const minutes = now.getHours() * 60 + now.getMinutes();
  return ranges.some(
    (r) =>
      r.days.includes(day) &&
      minutes >= toMinutes(r.from) &&
      minutes < toMinutes(r.to),
  );
}

export function evaluateRules(
  site: SiteConfig,
  usage: SiteUsage,
  now: Date,
): BlockResult {
  const { dailyQuota, session, timeRanges } = site.rules;

  if (dailyQuota.enabled && usage.secondsToday >= dailyQuota.minutes * 60) {
    return { blocked: true, rule: "dailyQuota" };
  }

  if (session.enabled && usage.sessionStartedAt !== null) {
    const elapsedSec = (now.getTime() - usage.sessionStartedAt) / 1000;
    if (elapsedSec >= session.minutes * 60) {
      return { blocked: true, rule: "session" };
    }
  }

  if (
    timeRanges.enabled &&
    !usage.bypassUntilLeave &&
    isInTimeRange(now, timeRanges.ranges)
  ) {
    return { blocked: true, rule: "timeRanges" };
  }

  return { blocked: false, rule: null };
}
