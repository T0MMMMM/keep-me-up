import type { Config, Usage } from "./types";
import { todayString } from "./usage";

const CONFIG_KEY = "config";
const USAGE_KEY = "usage";

export const DEFAULT_CONFIG: Config = {
  enabled: true,
  unblockPhraseTemplates: [
    "Chaque minute sur {site} est une minute de ma vie que je ne récupérerai jamais.",
    "Pendant que je scrolle {site}, la personne que je veux devenir m'attend encore.",
    "Je sais que mon futur moi me regarde perdre mon temps sur {site}, et je le déçois.",
    "Je m'étais promis mieux que ça. {site} n'a jamais fait partie de mon plan.",
    "Combien d'heures de ma vie ai-je déjà offertes à {site} ? Vraiment encore une ?",
    "Je n'ai rien à gagner sur {site} aujourd'hui, et mes vrais projets m'attendent.",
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
