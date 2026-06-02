export function fillTemplate(template: string, site: string): string {
  return template.split("{site}").join(site);
}

export function pickPhrase(
  templates: string[],
  site: string,
  rng: () => number = Math.random,
): string {
  if (templates.length === 0) return "";
  const index = Math.floor(rng() * templates.length);
  return fillTemplate(templates[index] ?? "", site);
}
