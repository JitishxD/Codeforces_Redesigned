import { readFileSync } from "node:fs";

// Bun runs these at build time. Only the requested SVG shapes reach Chrome.
export function icon(name, stroke = "") {
  const svg = readFileSync(Bun.resolveSync(`lucide-static/icons/${name}.svg`, import.meta.dir), "utf8");
  const [, shapes] = svg.match(/<svg[^>]*>([\s\S]+)<\/svg>/);
  return `<svg class="cfr-icon" viewBox="0 0 24 24" aria-hidden="true"${stroke}>${shapes.trim().replace(/>\s+</g, "><")}</svg>`;
}

export function template(path) {
  return readFileSync(path, "utf8").replace(/<svg data-lucide="([a-z0-9-]+)"( stroke="#[a-f0-9]{6}")?><\/svg>/g,
    (_, name, stroke) => icon(name, stroke));
}
