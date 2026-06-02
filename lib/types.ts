export interface RuleDailyQuota {
  enabled: boolean;
  minutes: number;
}

export interface RuleSession {
  enabled: boolean;
  minutes: number;
}

/** days: 0=Sunday .. 6=Saturday. from/to are "HH:MM" 24h local time. */
export interface TimeRange {
  days: number[];
  from: string;
  to: string;
}

export interface RuleTimeRanges {
  enabled: boolean;
  ranges: TimeRange[];
}

export interface SiteRules {
  dailyQuota: RuleDailyQuota;
  session: RuleSession;
  timeRanges: RuleTimeRanges;
}

export interface BlockedSite {
  /** Bare domain, e.g. "youtube.com". Subdomains match automatically. */
  pattern: string;
  /** When false the site is kept in the list but not tracked/blocked. */
  enabled: boolean;
}

export interface Config {
  enabled: boolean;
  unblockPhraseTemplates: string[];
  blockedAfterResetHours: number;
  /** One set of rules applied globally to every enabled site. */
  rules: SiteRules;
  sites: BlockedSite[];
}

export interface SiteUsage {
  secondsToday: number;
  sessionStartedAt: number | null; // epoch ms when current continuous session began
  blockedSince: number | null; // epoch ms when this site became blocked
  bypassUntilLeave: boolean; // time-range block bypassed until user leaves the site
}

export interface Usage {
  date: string; // "YYYY-MM-DD" (local)
  perSite: Record<string, SiteUsage>;
}

export type RuleName = "dailyQuota" | "session" | "timeRanges";

export interface BlockResult {
  blocked: boolean;
  rule: RuleName | null; // which rule tripped (first match), null if not blocked
}
