import type { Config, Usage } from "./types";
import { todayString } from "./usage";

declare const browser: {
  storage: {
    local: {
      get(key: string): Promise<Record<string, unknown>>;
      set(items: Record<string, unknown>): Promise<void>;
    };
  };
};

const CONFIG_KEY = "config";
const USAGE_KEY = "usage";

export const DEFAULT_CONFIG: Config = {
  enabled: true,
  unblockPhraseTemplates: [
    "Je sais que je perds mon temps sur {site} au lieu de travailler",
    "Encore sur {site} ? Mon futur moi va me détester",
    "{site} ne m'apportera rien aujourd'hui, je le sais",
  ],
  blockedAfterResetHours: 2,
  sites: [],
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
