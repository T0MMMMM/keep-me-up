import { DEFAULT_CONFIG, loadConfig, saveConfig } from "@/lib/storage";
import type { Config, SiteConfig } from "@/lib/types";

function emptySite(pattern: string): SiteConfig {
  return {
    pattern,
    rules: {
      dailyQuota: { enabled: true, minutes: 30 },
      session: { enabled: false, minutes: 15 },
      timeRanges: { enabled: false, ranges: [] },
    },
  };
}

let config: Config;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

function renderSites() {
  const container = $("sites");
  container.innerHTML = "";
  config.sites.forEach((site, i) => {
    const div = document.createElement("div");
    div.className = "site";
    div.innerHTML = `
      <div class="row">
        <strong style="flex:1">${site.pattern}</strong>
        <button class="link" data-remove="${i}">supprimer</button>
      </div>
      <label><input type="checkbox" data-q-on="${i}" ${site.rules.dailyQuota.enabled ? "checked" : ""}/>
        Quota/jour <input type="number" min="0" data-q-min="${i}" value="${site.rules.dailyQuota.minutes}" /> min</label>
      <label><input type="checkbox" data-s-on="${i}" ${site.rules.session.enabled ? "checked" : ""}/>
        Session max <input type="number" min="0" data-s-min="${i}" value="${site.rules.session.minutes}" /> min</label>
      <label><input type="checkbox" data-t-on="${i}" ${site.rules.timeRanges.enabled ? "checked" : ""}/>
        Plage 09:00–18:00 (lun–ven)</label>
    `;
    container.appendChild(div);
  });
}

function readSitesFromDom() {
  config.sites.forEach((site, i) => {
    site.rules.dailyQuota.enabled = ($(`sites`).querySelector(`[data-q-on="${i}"]`) as HTMLInputElement).checked;
    site.rules.dailyQuota.minutes = Number(($(`sites`).querySelector(`[data-q-min="${i}"]`) as HTMLInputElement).value);
    site.rules.session.enabled = ($(`sites`).querySelector(`[data-s-on="${i}"]`) as HTMLInputElement).checked;
    site.rules.session.minutes = Number(($(`sites`).querySelector(`[data-s-min="${i}"]`) as HTMLInputElement).value);
    const tOn = ($(`sites`).querySelector(`[data-t-on="${i}"]`) as HTMLInputElement).checked;
    site.rules.timeRanges.enabled = tOn;
    site.rules.timeRanges.ranges = tOn
      ? [{ days: [1, 2, 3, 4, 5], from: "09:00", to: "18:00" }]
      : site.rules.timeRanges.ranges;
  });
}

function bindSiteButtons() {
  $("sites").addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    const rm = t.getAttribute("data-remove");
    if (rm !== null) {
      readSitesFromDom();
      config.sites.splice(Number(rm), 1);
      renderSites();
    }
  });
}

async function init() {
  config = await loadConfig();
  ($("enabled") as HTMLInputElement).checked = config.enabled;
  ($("phrases") as HTMLTextAreaElement).value = config.unblockPhraseTemplates.join("\n");
  ($("resetHours") as HTMLInputElement).value = String(config.blockedAfterResetHours);
  renderSites();
  bindSiteButtons();

  $("addSite").addEventListener("click", () => {
    const input = $("newSite") as HTMLInputElement;
    const pattern = input.value.trim().toLowerCase().replace(/^www\./, "");
    if (!pattern) return;
    readSitesFromDom();
    config.sites.push(emptySite(pattern));
    input.value = "";
    renderSites();
  });

  $("save").addEventListener("click", async () => {
    readSitesFromDom();
    config.enabled = ($("enabled") as HTMLInputElement).checked;
    config.unblockPhraseTemplates = ($("phrases") as HTMLTextAreaElement).value
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (config.unblockPhraseTemplates.length === 0) {
      config.unblockPhraseTemplates = DEFAULT_CONFIG.unblockPhraseTemplates;
    }
    config.blockedAfterResetHours = Number(($("resetHours") as HTMLInputElement).value) || 0;
    await saveConfig(config);
    $("status").textContent = "Enregistré ✓";
    setTimeout(() => ($("status").textContent = ""), 1500);
  });
}

void init();
