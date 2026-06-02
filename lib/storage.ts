import type { Config, Usage } from "./types";
import { todayString } from "./usage";

const CONFIG_KEY = "config";
const USAGE_KEY = "usage";

export const DEFAULT_CONFIG: Config = {
  enabled: true,
  unblockPhraseTemplates: [
    "Chaque minute sur {site} est une minute de ta vie que tu ne récupéreras jamais.",
    "Pendant que tu scrolles {site}, la personne que tu veux devenir t'attend encore.",
    "Ton futur toi te regarde perdre ton temps sur {site}, et il est déçu.",
    "Tu t'étais promis mieux que ça. {site} n'a jamais fait partie du plan.",
    "Combien d'heures de ta vie as-tu déjà offertes à {site} ? Vraiment encore une ?",
    "Personne ne se souviendra de ton temps passé sur {site}. Tes projets, eux, attendent.",
  ],
  blockedAfterResetHours: 2,
  rules: {
    dailyQuota: { enabled: true, minutes: 30 },
    session: { enabled: true, minutes: 20 },
    timeRanges: {
      enabled: false,
      ranges: [{ days: [1, 2, 3, 4, 5], from: "09:00", to: "18:00" }],
    },
  },
  sites: [
    { pattern: "youtube.com", enabled: true },
    { pattern: "twitch.tv", enabled: true },
    { pattern: "twitter.com", enabled: true },
    { pattern: "x.com", enabled: true },
    { pattern: "instagram.com", enabled: true },
    { pattern: "facebook.com", enabled: true },
    { pattern: "tiktok.com", enabled: true },
    { pattern: "reddit.com", enabled: true },
    { pattern: "netflix.com", enabled: true },
  ],
};

export async function loadConfig(): Promise<Config> {
  const got = await browser.storage.local.get(CONFIG_KEY);
  const stored = got[CONFIG_KEY] as Config | undefined;
  return stored ?? DEFAULT_CONFIG;
}

export async function saveConfig(config: Config): Promise<void> {
  await browser.storage.local.set({ [CONFIG_KEY]: config });
}

export async function loadUsage(now: Date): Promise<Usage> {
  const got = await browser.storage.local.get(USAGE_KEY);
  const stored = got[USAGE_KEY] as Usage | undefined;
  return stored ?? { date: todayString(now), perSite: {} };
}

export async function saveUsage(usage: Usage): Promise<void> {
  await browser.storage.local.set({ [USAGE_KEY]: usage });
}
