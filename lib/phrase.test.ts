import { describe, it, expect } from "vitest";
import { fillTemplate, pickPhrase } from "./phrase";

describe("fillTemplate", () => {
  it("replaces every {site} with the host", () => {
    expect(fillTemplate("Encore sur {site} ? {site} ne sert à rien", "youtube.com")).toBe(
      "Encore sur youtube.com ? youtube.com ne sert à rien",
    );
  });
});

describe("pickPhrase", () => {
  const templates = ["A {site}", "B {site}", "C {site}"];

  it("uses the injected rng to pick a template and fills it", () => {
    // rng returns 0.5 -> index floor(0.5*3)=1 -> "B"
    expect(pickPhrase(templates, "twitch.tv", () => 0.5)).toBe("B twitch.tv");
  });

  it("falls back to empty string when there are no templates", () => {
    expect(pickPhrase([], "twitch.tv", () => 0)).toBe("");
  });
});
