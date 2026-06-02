import type { RuleName, SiteUsage, Usage } from "./types";

export function todayString(now: Date): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function emptySiteUsage(): SiteUsage {
  return {
    secondsToday: 0,
    sessionStartedAt: null,
    blockedSince: null,
    bypassUntilLeave: false,
  };
}

export function getSiteUsage(usage: Usage, host: string): SiteUsage {
  return usage.perSite[host] ?? emptySiteUsage();
}

export function resetIfNewDay(usage: Usage, now: Date): Usage {
  const today = todayString(now);
  if (usage.date === today) return usage;
  return { date: today, perSite: {} };
}

export function applyUnblock(usage: SiteUsage, rule: RuleName): SiteUsage {
  const next: SiteUsage = { ...usage, blockedSince: null };
  if (rule === "dailyQuota") next.secondsToday = 0;
  if (rule === "session") next.sessionStartedAt = null;
  if (rule === "timeRanges") next.bypassUntilLeave = true;
  return next;
}

export function applyAutoReset(
  usage: SiteUsage,
  now: Date,
  blockedAfterResetHours: number,
): SiteUsage {
  if (usage.blockedSince === null) return usage;
  const elapsedHours = (now.getTime() - usage.blockedSince) / (60 * 60 * 1000);
  if (elapsedHours < blockedAfterResetHours) return usage;
  return {
    ...usage,
    secondsToday: 0,
    sessionStartedAt: null,
    blockedSince: null,
  };
}
