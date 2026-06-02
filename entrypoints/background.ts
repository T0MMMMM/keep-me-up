import { findSite } from "@/lib/match";
import { evaluateRules } from "@/lib/rules";
import { pickPhrase } from "@/lib/phrase";
import {
  applyAutoReset,
  applyUnblock,
  emptySiteUsage,
  getSiteUsage,
  resetIfNewDay,
} from "@/lib/usage";
import { loadConfig, loadUsage, saveUsage } from "@/lib/storage";
import type { BackgroundMessage, ContentMessage } from "@/lib/messages";
import type { RuleName } from "@/lib/types";

const TICK_ALARM = "keep-me-up-tick";
const TICK_SECONDS = 5;

// tabId -> { host, rule } describing what is currently blocking that tab.
const blocking = new Map<number, { host: string; rule: RuleName }>();
let lastTickAt = Date.now();

export default defineBackground(() => {
  browser.alarms.create(TICK_ALARM, { periodInMinutes: TICK_SECONDS / 60 });
  browser.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === TICK_ALARM) void tick();
  });

  browser.runtime.onMessage.addListener((msg: ContentMessage, sender) => {
    if (msg.type === "UNLOCK" && sender.tab?.id !== undefined) {
      void unlock(sender.tab.id);
    }
  });
});

async function activeHttpTab() {
  const [tab] = await browser.tabs.query({ active: true, lastFocusedWindow: true });
  if (!tab || tab.id === undefined || !tab.url) return null;
  return { id: tab.id, url: tab.url };
}

async function send(tabId: number, message: BackgroundMessage) {
  try {
    await browser.tabs.sendMessage(tabId, message);
  } catch {
    // Content script not present (e.g. page still loading) — ignore.
  }
}

async function tick() {
  const now = new Date();
  const elapsedSec = Math.min((now.getTime() - lastTickAt) / 1000, TICK_SECONDS * 2);
  lastTickAt = now.getTime();

  const config = await loadConfig();
  if (!config.enabled) return;

  let usage = resetIfNewDay(await loadUsage(now), now);

  const active = await activeHttpTab();
  const site = active ? findSite(active.url, config.sites) : null;

  if (!active || !site) {
    // Not on a tracked site: end any open sessions / leave bypass behind.
    await saveUsage(usage);
    return;
  }

  const host = site.pattern;
  let su = { ...getSiteUsage(usage, host) };

  // Accrue time and (re)start the continuous session.
  su.secondsToday += elapsedSec;
  if (su.sessionStartedAt === null) su.sessionStartedAt = now.getTime();

  // Auto-reset if the site has been blocked longer than the threshold.
  su = applyAutoReset(su, now, config.blockedAfterResetHours);

  const result = evaluateRules(config.rules, su, now);

  if (result.blocked && result.rule) {
    if (su.blockedSince === null) su.blockedSince = now.getTime();
    blocking.set(active.id, { host, rule: result.rule });
    const phrase = pickPhrase(config.unblockPhraseTemplates, host);
    await send(active.id, { type: "SHOW_OVERLAY", phrase });
  } else {
    su.blockedSince = null;
    if (blocking.has(active.id)) {
      blocking.delete(active.id);
      await send(active.id, { type: "HIDE_OVERLAY" });
    }
  }

  usage.perSite[host] = su;
  await saveUsage(usage);
}

async function unlock(tabId: number) {
  const entry = blocking.get(tabId);
  if (!entry) return;
  const now = new Date();
  const usage = resetIfNewDay(await loadUsage(now), now);
  const su = usage.perSite[entry.host] ?? emptySiteUsage();
  usage.perSite[entry.host] = applyUnblock(su, entry.rule);
  await saveUsage(usage);
  blocking.delete(tabId);
  await send(tabId, { type: "HIDE_OVERLAY" });
}
