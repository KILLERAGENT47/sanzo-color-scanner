import type { SanzoColor } from "./types";

/**
 * Palette export utilities (inspired by PaletteGen's CSS, Tailwind, and SVG exporters).
 * Pure, deterministic, zero-dependency.
 */

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "swatch";
}

export function exportPaletteAsCssVars(
  colors: readonly Pick<SanzoColor, "name" | "hex">[],
  prefix = "palette"
): string {
  const lines = [":root {"];
  colors.forEach((c, idx) => {
    lines.push(`  --${slugify(prefix)}-${idx + 1}-${slugify(c.name)}: ${c.hex.toLowerCase()};`);
  });
  lines.push("}");
  return lines.join("\n");
}

export function exportPaletteAsTailwindConfig(
  colors: readonly Pick<SanzoColor, "name" | "hex">[],
  groupName = "outfit"
): string {
  const key = slugify(groupName);
  const entries = colors.map(
    (c, idx) => `        "${idx + 1}-${slugify(c.name)}": "${c.hex.toLowerCase()}",`
  );
  return [
    "colors: {",
    `  "${key}": {`,
    ...entries,
    "  },",
    "}",
  ].join("\n");
}

export function exportPaletteAsSvg(
  colors: readonly Pick<SanzoColor, "name" | "hex">[],
  title = "One Drip Palette"
): string {
  const count = Math.max(1, colors.length);
  const width = 640;
  const height = 220;
  const swatchW = width / count;
  const safeTitle = title.replace(/[<>&"]/g, "");

  const rects = colors.map((c, idx) => {
    const x = (idx * swatchW).toFixed(1);
    const w = swatchW.toFixed(1);
    const hex = c.hex.toLowerCase();
    const label = c.name.replace(/[<>&"]/g, "");
    const textX = (idx * swatchW + swatchW / 2).toFixed(1);
    return [
      `  <rect x="${x}" y="0" width="${w}" height="172" fill="${hex}" />`,
      `  <text x="${textX}" y="192" text-anchor="middle" font-family="sans-serif" font-size="11" fill="#1e1b18">${label}</text>`,
      `  <text x="${textX}" y="208" text-anchor="middle" font-family="monospace" font-size="10" fill="#766d62">${hex.toUpperCase()}</text>`,
    ].join("\n");
  });

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${safeTitle}">`,
    `  <rect width="${width}" height="${height}" fill="#f7f4ee" />`,
    ...rects,
    `</svg>`,
  ].join("\n");
}
