import { getReadableTextColor } from "./color-space";
import { formatSlotOrdinal, SLOT_PROPORTIONS } from "./modes";
import type { Palette, SlotAssignment } from "./types";

/**
 * Renders an archival specimen-style PNG swatch card using the Canvas API
 * (1080×1350 portrait card suitable for phone gallery / sharing).
 * Zero network calls, zero dependencies, 100% client-side.
 */
export async function exportPaletteCardPng(
  palette: Palette,
  assignment?: SlotAssignment
): Promise<boolean> {
  if (typeof document === "undefined") return false;

  const width = 1080;
  const height = 1350;
  const pad = 72;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;

  // Warm washi paper background
  ctx.fillStyle = "#f6f4ef";
  ctx.fillRect(0, 0, width, height);

  // Subtle top header
  ctx.fillStyle = "#181816";
  ctx.font = '600 32px "DM Sans", -apple-system, sans-serif';
  ctx.fillText("One Drip", pad, pad + 34);

  ctx.fillStyle = "#78746c";
  ctx.font = '400 26px "DM Sans", -apple-system, sans-serif';
  const meta = `${palette.size} distinct colours`;
  const metaW = ctx.measureText(meta).width;
  ctx.fillText(meta, width - pad - metaW, pad + 32);

  // Title: Combination No. X
  ctx.fillStyle = "#181816";
  ctx.font = '400 92px "Instrument Serif", Georgia, serif';
  ctx.fillText(`Combination No. ${palette.id}`, pad, pad + 150);

  // Order colours by slot assignment (1..size)
  const ordered = [...palette.colors].sort((a, b) => {
    const sa = assignment?.slots[a.hex] ?? 1;
    const sb = assignment?.slots[b.hex] ?? 1;
    return sa - sb;
  });

  // Proportional pigment plate
  const plateX = pad;
  const plateY = pad + 205;
  const plateW = width - pad * 2;
  const plateH = 520;
  const proportions = SLOT_PROPORTIONS[palette.size];

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(plateX, plateY, plateW, plateH, 24);
  ctx.clip();

  let cursorX = plateX;
  ordered.forEach((color, idx) => {
    const pct = proportions[idx] ?? 100 / palette.size;
    const segW =
      idx === ordered.length - 1
        ? plateX + plateW - cursorX
        : Math.round((plateW * pct) / 100);
    ctx.fillStyle = color.hex;
    ctx.fillRect(cursorX, plateY, segW, plateH);

    const slot = assignment?.slots[color.hex] ?? idx + 1;
    const slotLabel = palette.size === 2 ? String(slot) : formatSlotOrdinal(slot);
    ctx.fillStyle = getReadableTextColor(color.hex);
    ctx.font = '600 30px "DM Sans", -apple-system, sans-serif';
    ctx.fillText(slotLabel, cursorX + 26, plateY + 52);

    ctx.font = '400 24px "DM Sans", -apple-system, sans-serif';
    ctx.fillText(`${pct}%`, cursorX + 26, plateY + plateH - 30);

    cursorX += segW;
  });
  ctx.restore();

  // Swatch rows
  let rowY = plateY + plateH + 68;
  const rowGap = palette.size === 4 ? 104 : 120;

  ordered.forEach((color, idx) => {
    const slot = assignment?.slots[color.hex] ?? idx + 1;
    const slotLabel = palette.size === 2 ? String(slot) : formatSlotOrdinal(slot);
    const assignedTags = assignment
      ? Object.entries(assignment.itemTags)
          .filter(([, s]) => s === slot)
          .map(([tag]) => tag)
      : [];

    // Colour chip
    ctx.fillStyle = color.hex;
    ctx.beginPath();
    ctx.roundRect(plateX, rowY, 72, 72, 14);
    ctx.fill();
    ctx.strokeStyle = "rgba(24,24,22,0.12)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Colour name + optional garment tags
    ctx.fillStyle = "#181816";
    ctx.font = '500 34px "DM Sans", -apple-system, sans-serif';
    ctx.fillText(color.name, plateX + 98, rowY + 32);

    ctx.fillStyle = "#52504a";
    ctx.font = '400 24px "DM Sans", -apple-system, sans-serif';
    const sub =
      assignedTags.length > 0
        ? `Slot ${slotLabel} · ${assignedTags.join(", ")}`
        : `Slot ${slotLabel} · RGB ${color.rgb.join(", ")}`;
    ctx.fillText(sub, plateX + 98, rowY + 66);

    // HEX on right
    const hexText = color.hex.toUpperCase();
    ctx.fillStyle = "#181816";
    ctx.font = '500 28px "DM Sans", -apple-system, sans-serif';
    const hw = ctx.measureText(hexText).width;
    ctx.fillText(hexText, width - pad - hw, rowY + 46);

    if (idx < ordered.length - 1) {
      ctx.strokeStyle = "rgba(24,24,22,0.08)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(plateX, rowY + rowGap - 16);
      ctx.lineTo(width - pad, rowY + rowGap - 16);
      ctx.stroke();
    }

    rowY += rowGap;
  });

  // Footer attribution
  ctx.fillStyle = "#78746c";
  ctx.font = '400 22px "DM Sans", -apple-system, sans-serif';
  ctx.fillText(
    "A Dictionary of Color Combinations · Sanzo Wada",
    pad,
    height - 54
  );

  return new Promise<boolean>((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        resolve(false);
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `sanzo-no-${palette.id}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
      resolve(true);
    }, "image/png");
  });
}

export interface OutfitExportItem {
  readonly label: string;
  readonly colorName: string;
  readonly colorHex: string;
}

/**
 * Renders a top-to-bottom archival outfit card PNG (1080×1350) with
 * garment labels, matched Sanzo Wada names, HEX values, and Plate No.
 */
export async function exportOutfitCardPng(input: {
  paletteId: number;
  name?: string;
  items: readonly OutfitExportItem[];
  suggested?: OutfitExportItem | null;
}): Promise<boolean> {
  if (typeof document === "undefined" || input.items.length === 0) return false;

  const width = 1080;
  const height = 1350;
  const pad = 72;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;

  // Warm washi paper background
  ctx.fillStyle = "#f6f4ef";
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "#181816";
  ctx.font = '600 32px "DM Sans", -apple-system, sans-serif';
  ctx.fillText("One Drip Outfit", pad, pad + 34);

  ctx.fillStyle = "#78746c";
  ctx.font = '400 26px "DM Sans", -apple-system, sans-serif';
  const meta = `${input.items.length} pieces · Top to bottom`;
  ctx.fillText(meta, width - pad - ctx.measureText(meta).width, pad + 32);

  // Title
  ctx.fillStyle = "#181816";
  ctx.font = '400 84px "Instrument Serif", Georgia, serif';
  const title = input.name?.trim() || `Plate No. ${input.paletteId}`;
  ctx.fillText(title, pad, pad + 144);

  if (input.name?.trim()) {
    ctx.fillStyle = "#78746c";
    ctx.font = '500 28px "DM Sans", -apple-system, sans-serif';
    ctx.fillText(`Sanzo Combination No. ${input.paletteId}`, pad, pad + 190);
  }

  const stackTop = input.name?.trim() ? pad + 230 : pad + 200;
  const stackBottom = input.suggested ? height - 245 : height - 125;
  const availableH = stackBottom - stackTop;
  const gap = 22;
  const count = input.items.length;
  const cardH = Math.min(185, Math.floor((availableH - gap * (count - 1)) / count));
  const cardW = width - pad * 2;

  input.items.forEach((item, idx) => {
    const y = stackTop + idx * (cardH + gap);
    ctx.fillStyle = item.colorHex;
    ctx.beginPath();
    ctx.roundRect(pad, y, cardW, cardH, 24);
    ctx.fill();

    ctx.strokeStyle = "rgba(24,24,22,0.12)";
    ctx.lineWidth = 2;
    ctx.stroke();

    const ink = getReadableTextColor(item.colorHex);
    ctx.fillStyle = ink;
    ctx.font = '600 38px "DM Sans", -apple-system, sans-serif';
    ctx.fillText(`${idx + 1}. ${item.label}`, pad + 38, y + cardH / 2 - 4);

    ctx.font = '400 28px "DM Sans", -apple-system, sans-serif';
    ctx.globalAlpha = 0.85;
    ctx.fillText(item.colorName, pad + 38, y + cardH / 2 + 38);

    const hexText = item.colorHex.toUpperCase();
    ctx.font = '500 30px "DM Sans", -apple-system, sans-serif';
    ctx.fillText(hexText, width - pad - 38 - ctx.measureText(hexText).width, y + cardH / 2 + 10);
    ctx.globalAlpha = 1;
  });

  if (input.suggested) {
    const y = height - 210;
    ctx.save();
    ctx.setLineDash([10, 8]);
    ctx.strokeStyle = "rgba(24,24,22,0.35)";
    ctx.lineWidth = 3;
    ctx.fillStyle = "#efeae0";
    ctx.beginPath();
    ctx.roundRect(pad, y, cardW, 96, 18);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = input.suggested.colorHex;
    ctx.beginPath();
    ctx.roundRect(pad + 22, y + 20, 56, 56, 12);
    ctx.fill();
    ctx.strokeStyle = "rgba(24,24,22,0.2)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#181816";
    ctx.font = '500 26px "DM Sans", -apple-system, sans-serif';
    ctx.fillText(
      `Complete No. ${input.paletteId}: + Add ${input.suggested.colorName} ${input.suggested.label} (${input.suggested.colorHex.toUpperCase()})`,
      pad + 98,
      y + 56
    );
  }

  ctx.fillStyle = "#78746c";
  ctx.font = '400 22px "DM Sans", -apple-system, sans-serif';
  ctx.fillText(
    "A Dictionary of Color Combinations · Sanzo Wada",
    pad,
    height - 54
  );

  return new Promise<boolean>((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        resolve(false);
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `sanzo-outfit-no-${input.paletteId}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
      resolve(true);
    }, "image/png");
  });
}
