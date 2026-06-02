import { describe, it, expect, vi, beforeEach } from "vitest";
import { DEFAULT_CONFIG, loadConfig, saveConfig, loadUsage, saveUsage } from "./storage";
import type { Config, Usage } from "./types";

// Minimal in-memory fake of browser.storage.local
const store: Record<string, unknown> = {};
const local = {
  get: vi.fn(async (key: string) => (key in store ? { [key]: store[key] } : {})),
  set: vi.fn(async (items: Record<string, unknown>) => {
    Object.assign(store, items);
  }),
};
vi.stubGlobal("browser", { storage: { local } });

beforeEach(() => {
  for (const k of Object.keys(store)) delete store[k];
  local.get.mockClear();
  local.set.mockClear();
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
