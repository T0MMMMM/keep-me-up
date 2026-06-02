import { describe, it, expect, beforeEach } from "vitest";
import { fakeBrowser } from "wxt/testing";
import { DEFAULT_CONFIG, loadConfig, saveConfig, loadUsage, saveUsage } from "./storage";
import type { Config, Usage } from "./types";

beforeEach(() => {
  fakeBrowser.reset(); // clears storage.local between tests
});

describe("config storage", () => {
  it("returns DEFAULT_CONFIG when nothing is stored", async () => {
    expect(await loadConfig()).toEqual(DEFAULT_CONFIG);
  });

  it("round-trips a saved config", async () => {
    const cfg: Config = { ...DEFAULT_CONFIG, enabled: false };
    await saveConfig(cfg);
    expect(await loadConfig()).toEqual(cfg);
  });
});

describe("usage storage", () => {
  it("returns an empty usage with today's date when nothing is stored", async () => {
    const usage = await loadUsage(new Date(2026, 5, 1));
    expect(usage).toEqual({ date: "2026-06-01", perSite: {} });
  });

  it("round-trips saved usage", async () => {
    const usage: Usage = { date: "2026-06-01", perSite: {} };
    await saveUsage(usage);
    expect(await loadUsage(new Date(2026, 5, 1))).toEqual(usage);
  });
});
