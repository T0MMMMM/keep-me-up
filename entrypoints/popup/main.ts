import { DEFAULT_CONFIG, loadConfig, saveConfig } from "@/lib/storage";
import type { Config } from "@/lib/types";

let config: Config;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const input = (id: string) => $(id) as HTMLInputElement;

const TRASH_ICON = `
<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor"
     stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
  <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>`;

function renderSites() {
  const container = $("sites");
  container.innerHTML = "";
  config.sites.forEach((site, i) => {
    const row = document.createElement("div");
    row.className = "site-row" + (site.enabled ? "" : " off");
    row.innerHTML = `
      <label class="switch sm">
        <input type="checkbox" data-site-on="${i}" ${site.enabled ? "checked" : ""} />
        <span class="slider"></span>
      </label>
      <span class="site-name">${site.pattern}</span>
      <button class="icon-btn danger" data-remove="${i}" title="Supprimer">${TRASH_ICON}</button>`;
    container.appendChild(row);
  });
}

function readSitesFromDom() {
  config.sites.forEach((site, i) => {
    const toggle = $("sites").querySelector(`[data-site-on="${i}"]`) as HTMLInputElement | null;
    if (toggle) site.enabled = toggle.checked;
  });
}

function bindSiteList() {
  $("sites").addEventListener("click", (e) => {
    const btn = (e.target as HTMLElement).closest("[data-remove]");
    if (!btn) return;
    readSitesFromDom();
    config.sites.splice(Number(btn.getAttribute("data-remove")), 1);
    renderSites();
  });
}

function loadRulesIntoDom() {
  const { dailyQuota, session, timeRanges } = config.rules;
  input("q-on").checked = dailyQuota.enabled;
  input("q-min").value = String(dailyQuota.minutes);
  input("s-on").checked = session.enabled;
  input("s-min").value = String(session.minutes);
  input("t-on").checked = timeRanges.enabled;
}

function readRulesFromDom() {
  config.rules.dailyQuota.enabled = input("q-on").checked;
  config.rules.dailyQuota.minutes = Number(input("q-min").value) || 0;
  config.rules.session.enabled = input("s-on").checked;
  config.rules.session.minutes = Number(input("s-min").value) || 0;
  config.rules.timeRanges.enabled = input("t-on").checked;
  if (config.rules.timeRanges.ranges.length === 0) {
    config.rules.timeRanges.ranges = [
      { days: [1, 2, 3, 4, 5], from: "09:00", to: "18:00" },
    ];
  }
}

async function init() {
  config = await loadConfig();
  input("enabled").checked = config.enabled;
  input("phrases").value = config.unblockPhraseTemplates.join("\n");
  input("resetHours").value = String(config.blockedAfterResetHours);
  loadRulesIntoDom();
  renderSites();
  bindSiteList();

  $("addSite").addEventListener("click", () => {
    const field = input("newSite");
    const pattern = field.value.trim().toLowerCase().replace(/^www\./, "");
    if (!pattern) return;
    readSitesFromDom();
    if (!config.sites.some((s) => s.pattern === pattern)) {
      config.sites.push({ pattern, enabled: true });
    }
    field.value = "";
    renderSites();
  });

  $("save").addEventListener("click", async () => {
    readSitesFromDom();
    readRulesFromDom();
    config.enabled = input("enabled").checked;
    config.unblockPhraseTemplates = input("phrases")
      .value.split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (config.unblockPhraseTemplates.length === 0) {
      config.unblockPhraseTemplates = DEFAULT_CONFIG.unblockPhraseTemplates;
    }
    config.blockedAfterResetHours = Number(input("resetHours").value) || 0;
    await saveConfig(config);
    $("status").textContent = "Enregistré";
    setTimeout(() => ($("status").textContent = ""), 1500);
  });
}

void init();
