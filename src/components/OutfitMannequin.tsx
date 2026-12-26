"use client";

import type { SanzoColor } from "@/lib/types";
import { getReadableTextColor } from "@/lib/color-space";

export type MannequinBody = "male" | "female";

export interface MannequinItem {
  key: string;
  pieceId: string;
  label: string;
  color: SanzoColor;
  isSuggested?: boolean;
  isLocked?: boolean;
}

const STORAGE_KEY = "onedrip.mannequinBody";

export function loadMannequinBody(): MannequinBody {
  if (typeof window === "undefined") return "male";
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw === "female" ? "female" : "male";
  } catch {
    return "male";
  }
}

export function saveMannequinBody(body: MannequinBody): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, body);
  } catch {
    // Ignore storage quota / privacy errors
  }
}

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const num = Number.parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function toHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("")
  );
}

function mixHex(hex: string, targetHex: string, amount: number): string {
  const [r1, g1, b1] = parseHex(hex);
  const [r2, g2, b2] = parseHex(targetHex);
  return toHex(
    r1 + (r2 - r1) * amount,
    g1 + (g2 - g1) * amount,
    b1 + (b2 - b1) * amount
  );
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHex(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function getFabricPalette(hex: string) {
  const lum = relativeLuminance(hex);
  const isVeryDark = lum < 0.07;
  return {
    base: hex,
    shadow: isVeryDark ? mixHex(hex, "#000000", 0.35) : mixHex(hex, "#141820", 0.22),
    highlight: isVeryDark ? mixHex(hex, "#ffffff", 0.16) : mixHex(hex, "#ffffff", 0.18),
    seam: isVeryDark ? "rgba(255,255,255,0.22)" : "rgba(18,22,31,0.26)",
    outline: isVeryDark ? "rgba(255,255,255,0.18)" : "rgba(18,22,31,0.30)",
    detail: isVeryDark ? "rgba(255,255,255,0.35)" : mixHex(hex, "#141820", 0.42),
  };
}

function GarmentOverlay({
  item,
  body,
}: {
  item: MannequinItem;
  body: MannequinBody;
}) {
  const p = getFabricPalette(item.color.hex);
  const dash = item.isSuggested ? "4 3" : undefined;
  const opacity = item.isSuggested ? 0.88 : 1;
  const sw = item.isSuggested ? 1.4 : 1.1;

  // Body geometry constants matching the matte mannequin silhouette (viewBox 0 0 180 390)
  const isMale = body === "male";
  const shL = isMale ? 50 : 57;
  const shR = isMale ? 130 : 123;
  const waistL = isMale ? 63 : 66;
  const waistR = isMale ? 117 : 114;
  const hipL = isMale ? 59 : 56;
  const hipR = isMale ? 121 : 124;
  const hemTopY = isMale ? 192 : 186;
  const crotchY = 216;
  const sleeveOutL = isMale ? 34 : 42;
  const sleeveOutR = isMale ? 146 : 138;
  const cuffL = isMale ? 30 : 39;
  const cuffR = isMale ? 150 : 141;

  switch (item.pieceId) {
    case "tshirt":
      return (
        <g opacity={opacity} stroke={p.outline} strokeWidth={sw} strokeDasharray={dash}>
          {/* Sleeves + Torso */}
          <path
            d={`M76,74 C82,82 98,82 104,74 L${shR},82 L${sleeveOutR - 4},132 L${isMale ? 126 : 120},138 L${shR - 8},112 L${waistR + 1},${hemTopY} L${waistL - 1},${hemTopY} L${shL + 8},112 L${isMale ? 54 : 60},138 L${sleeveOutL + 4},132 L${shL},82 Z`}
            fill={p.base}
          />
          {/* Side fold shading */}
          <path
            d={`M${waistL - 1},${hemTopY} L${shL + 8},112 L${shL + 17},114 L${waistL + 9},${hemTopY} Z`}
            fill={p.shadow}
            stroke="none"
            opacity="0.32"
          />
          <path
            d={`M${waistR + 1},${hemTopY} L${shR - 8},112 L${shR - 17},114 L${waistR - 9},${hemTopY} Z`}
            fill={p.shadow}
            stroke="none"
            opacity="0.28"
          />
          {/* Crew neck rib */}
          <path
            d="M75,75 C82,86 98,86 105,75"
            fill="none"
            stroke={p.seam}
            strokeWidth="2.4"
          />
          {/* Hem stitch */}
          <line x1={waistL} y1={hemTopY - 4} x2={waistR} y2={hemTopY - 4} stroke={p.seam} strokeWidth="0.9" />
        </g>
      );

    case "shirt":
      return (
        <g opacity={opacity} stroke={p.outline} strokeWidth={sw} strokeDasharray={dash}>
          <path
            d={`M77,69 L103,69 L${shR + 1},82 L${cuffR - 2},184 L${cuffR - 13},185 L${shR - 7},116 L${waistR + 2},${hemTopY + 3} L${waistL - 2},${hemTopY + 3} L${shL + 7},116 L${cuffL + 13},185 L${cuffL + 2},184 L${shL - 1},82 Z`}
            fill={p.base}
          />
          {/* Collar */}
          <path d="M77,69 L88,88 L76,84 Z" fill={p.highlight} stroke={p.seam} strokeWidth="1" />
          <path d="M103,69 L92,88 L104,84 Z" fill={p.highlight} stroke={p.seam} strokeWidth="1" />
          {/* Button placket */}
          <rect x="87.5" y="84" width="5" height={hemTopY - 82} fill={p.highlight} stroke={p.seam} strokeWidth="0.7" />
          {[96, 114, 132, 150, 168].map((y) => (
            <circle key={y} cx="90" cy={y} r="1.4" fill={p.detail} stroke="none" />
          ))}
          {/* Side shadow */}
          <path
            d={`M${waistR + 2},${hemTopY + 3} L${shR - 7},116 L${shR - 14},118 L${waistR - 8},${hemTopY + 3} Z`}
            fill={p.shadow}
            stroke="none"
            opacity="0.24"
          />
          {/* Cuffs */}
          <line x1={cuffL + 2} y1="175" x2={cuffL + 13} y2="176" stroke={p.seam} strokeWidth="1" />
          <line x1={cuffR - 2} y1="175" x2={cuffR - 13} y2="176" stroke={p.seam} strokeWidth="1" />
        </g>
      );

    case "polo":
      return (
        <g opacity={opacity} stroke={p.outline} strokeWidth={sw} strokeDasharray={dash}>
          <path
            d={`M77,70 L103,70 L${shR},82 L${sleeveOutR - 4},131 L${isMale ? 126 : 120},137 L${shR - 8},112 L${waistR + 1},${hemTopY} L${waistL - 1},${hemTopY} L${shL + 8},112 L${isMale ? 54 : 60},137 L${sleeveOutL + 4},131 L${shL},82 Z`}
            fill={p.base}
          />
          {/* Folded collar */}
          <path d="M77,70 L88,87 L74,82 Z" fill={p.highlight} stroke={p.seam} strokeWidth="1" />
          <path d="M103,70 L92,87 L106,82 Z" fill={p.highlight} stroke={p.seam} strokeWidth="1" />
          {/* 2-button placket */}
          <rect x="87" y="83" width="6" height="27" fill={p.highlight} stroke={p.seam} strokeWidth="0.8" />
          <circle cx="90" cy="92" r="1.5" fill={p.detail} stroke="none" />
          <circle cx="90" cy="102" r="1.5" fill={p.detail} stroke="none" />
          {/* Sleeve bands */}
          <line x1={sleeveOutL + 4} y1="127" x2={isMale ? 54 : 60} y2="133" stroke={p.seam} strokeWidth="1.6" />
          <line x1={sleeveOutR - 4} y1="127" x2={isMale ? 126 : 120} y2="133" stroke={p.seam} strokeWidth="1.6" />
        </g>
      );

    case "sweater":
      return (
        <g opacity={opacity} stroke={p.outline} strokeWidth={sw} strokeDasharray={dash}>
          <path
            d={`M76,72 C82,81 98,81 104,72 L${shR + 2},82 L${cuffR - 1},184 L${cuffR - 14},185 L${shR - 6},118 L${waistR + 2},${hemTopY} L${waistL - 2},${hemTopY} L${shL + 6},118 L${cuffL + 14},185 L${cuffL + 1},184 L${shL - 2},82 Z`}
            fill={p.base}
          />
          {/* Ribbed neck */}
          <path d="M75,73 C82,84 98,84 105,73" fill="none" stroke={p.seam} strokeWidth="4" />
          {/* Ribbed waistband */}
          <rect x={waistL - 2} y={hemTopY - 10} width={waistR - waistL + 4} height="10" fill={p.shadow} stroke={p.seam} strokeWidth="0.8" opacity="0.55" />
          {/* Ribbed cuffs */}
          <rect x={cuffL + 1} y="175" width="13" height="9" fill={p.shadow} stroke="none" opacity="0.5" />
          <rect x={cuffR - 14} y="175" width="13" height="9" fill={p.shadow} stroke="none" opacity="0.5" />
          {/* Raglan subtle shoulder seams */}
          <line x1="78" y1="78" x2={shL + 8} y2="115" stroke={p.seam} strokeWidth="0.9" opacity="0.6" />
          <line x1="102" y1="78" x2={shR - 8} y2="115" stroke={p.seam} strokeWidth="0.9" opacity="0.6" />
        </g>
      );

    case "hoodie":
      return (
        <g opacity={opacity} stroke={p.outline} strokeWidth={sw} strokeDasharray={dash}>
          {/* Hood behind neck */}
          <path d="M68,78 C64,58 76,52 90,52 C104,52 116,58 112,78 Z" fill={p.shadow} />
          {/* Body + long sleeves */}
          <path
            d={`M74,73 C82,84 98,84 106,73 L${shR + 3},83 L${cuffR},186 L${cuffR - 14},187 L${shR - 5},120 L${waistR + 4},${hemTopY + 3} L${waistL - 4},${hemTopY + 3} L${shL + 5},120 L${cuffL + 14},187 L${cuffL},186 L${shL - 3},83 Z`}
            fill={p.base}
          />
          {/* Drawstrings */}
          <line x1="84" y1="81" x2="84" y2="110" stroke="rgba(255,255,255,0.72)" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="96" y1="81" x2="96" y2="108" stroke="rgba(255,255,255,0.72)" strokeWidth="1.6" strokeLinecap="round" />
          {/* Kangaroo pocket */}
          <path
            d={`M74,152 L106,152 L110,${hemTopY - 12} L70,${hemTopY - 12} Z`}
            fill={p.shadow}
            stroke={p.seam}
            strokeWidth="0.9"
            opacity="0.45"
          />
          {/* Ribbed hem */}
          <rect x={waistL - 4} y={hemTopY - 7} width={waistR - waistL + 8} height="10" fill={p.shadow} stroke="none" opacity="0.5" />
        </g>
      );

    // --- Layer 2: Open outer layers so the inner garment colour peeks through ---
    case "overshirt":
      return (
        <g opacity={opacity} stroke={p.outline} strokeWidth={sw} strokeDasharray={dash}>
          {/* Left panel */}
          <path
            d={`M76,71 L82,71 L81,${hemTopY + 10} L${waistL - 5},${hemTopY + 10} L${shL + 6},120 L${cuffL + 12},186 L${cuffL},185 L${shL - 3},82 Z`}
            fill={p.base}
          />
          {/* Right panel */}
          <path
            d={`M104,71 L98,71 L99,${hemTopY + 10} L${waistR + 5},${hemTopY + 10} L${shR - 6},120 L${cuffR - 12},186 L${cuffR},185 L${shR + 3},82 Z`}
            fill={p.base}
          />
          {/* Chest patch pockets */}
          <rect x={shL + 12} y="114" width="13" height="14" rx="1.5" fill={p.shadow} stroke={p.seam} strokeWidth="0.8" opacity="0.5" />
          <rect x={shR - 25} y="114" width="13" height="14" rx="1.5" fill={p.shadow} stroke={p.seam} strokeWidth="0.8" opacity="0.5" />
        </g>
      );

    case "cardigan":
      return (
        <g opacity={opacity} stroke={p.outline} strokeWidth={sw} strokeDasharray={dash}>
          {/* Left panel */}
          <path
            d={`M75,72 L83,74 L79,112 L79,${hemTopY + 12} L${waistL - 4},${hemTopY + 12} L${shL + 6},120 L${cuffL + 12},186 L${cuffL + 1},185 L${shL - 2},82 Z`}
            fill={p.base}
          />
          {/* Right panel */}
          <path
            d={`M105,72 L97,74 L101,112 L101,${hemTopY + 12} L${waistR + 4},${hemTopY + 12} L${shR - 6},120 L${cuffR - 12},186 L${cuffR - 1},185 L${shR + 2},82 Z`}
            fill={p.base}
          />
          {/* Ribbed placket trim */}
          <line x1="80" y1="108" x2="80" y2={hemTopY + 12} stroke={p.seam} strokeWidth="2" />
          <line x1="100" y1="108" x2="100" y2={hemTopY + 12} stroke={p.seam} strokeWidth="2" />
          {[132, 154, 176].map((y) => (
            <circle key={y} cx="100" cy={y} r="1.7" fill={p.detail} stroke="none" />
          ))}
        </g>
      );

    case "blazer":
      return (
        <g opacity={opacity} stroke={p.outline} strokeWidth={sw} strokeDasharray={dash}>
          {/* Left panel */}
          <path
            d={`M76,71 L83,71 L79,130 L81,${hemTopY + 18} L${waistL - 6},${hemTopY + 18} L${shL + 6},119 L${cuffL + 12},186 L${cuffL},185 L${shL - 3},81 Z`}
            fill={p.base}
          />
          {/* Right panel */}
          <path
            d={`M104,71 L97,71 L101,130 L99,${hemTopY + 18} L${waistR + 6},${hemTopY + 18} L${shR - 6},119 L${cuffR - 12},186 L${cuffR},185 L${shR + 3},81 Z`}
            fill={p.base}
          />
          {/* Notched lapels */}
          <path d="M77,71 L70,86 L74,92 L70,96 L80,129 L82,92 Z" fill={p.highlight} stroke={p.seam} strokeWidth="0.9" />
          <path d="M103,71 L110,86 L106,92 L110,96 L100,129 L98,92 Z" fill={p.highlight} stroke={p.seam} strokeWidth="0.9" />
          {/* Welt pockets */}
          <line x1={waistL - 1} y1="168" x2="77" y2="168" stroke={p.seam} strokeWidth="1.6" />
          <line x1="103" y1="168" x2={waistR + 1} y2="168" stroke={p.seam} strokeWidth="1.6" />
        </g>
      );

    case "jacket":
      return (
        <g opacity={opacity} stroke={p.outline} strokeWidth={sw} strokeDasharray={dash}>
          {/* Left panel */}
          <path
            d={`M76,70 L83,70 L83,${hemTopY + 2} L${waistL - 6},${hemTopY + 2} L${shL + 6},118 L${cuffL + 13},185 L${cuffL - 1},184 L${shL - 4},82 Z`}
            fill={p.base}
          />
          {/* Right panel */}
          <path
            d={`M104,70 L97,70 L97,${hemTopY + 2} L${waistR + 6},${hemTopY + 2} L${shR - 6},118 L${cuffR - 13},185 L${cuffR + 1},184 L${shR + 4},82 Z`}
            fill={p.base}
          />
          {/* Stand collar */}
          <rect x="74" y="64" width="9" height="8" rx="1.5" fill={p.shadow} />
          <rect x="97" y="64" width="9" height="8" rx="1.5" fill={p.shadow} />
          {/* Zip trim */}
          <line x1="83" y1="71" x2="83" y2={hemTopY + 2} stroke="rgba(255,255,255,0.6)" strokeWidth="1.4" />
          <line x1="97" y1="71" x2="97" y2={hemTopY + 2} stroke="rgba(255,255,255,0.6)" strokeWidth="1.4" />
          {/* Ribbed hem */}
          <rect x={waistL - 6} y={hemTopY - 6} width={26} height="8" fill={p.shadow} stroke="none" opacity="0.55" />
          <rect x="97" y={hemTopY - 6} width={waistR - 91} height="8" fill={p.shadow} stroke="none" opacity="0.55" />
        </g>
      );

    case "overcoat":
      return (
        <g opacity={opacity} stroke={p.outline} strokeWidth={sw} strokeDasharray={dash}>
          {/* Left knee-length panel */}
          <path
            d={`M75,69 L83,70 L78,136 L75,292 L${hipL - 10},290 L${waistL - 5},190 L${shL + 6},120 L${cuffL + 13},186 L${cuffL - 1},185 L${shL - 5},81 Z`}
            fill={p.base}
          />
          {/* Right knee-length panel */}
          <path
            d={`M105,69 L97,70 L102,136 L105,292 L${hipR + 10},290 L${waistR + 5},190 L${shR - 6},120 L${cuffR - 13},186 L${cuffR + 1},185 L${shR + 5},81 Z`}
            fill={p.base}
          />
          {/* Wide coat lapels */}
          <path d="M76,70 L66,89 L72,96 L67,102 L79,138 L82,92 Z" fill={p.highlight} stroke={p.seam} strokeWidth="0.95" />
          <path d="M104,70 L114,89 L108,96 L113,102 L101,138 L98,92 Z" fill={p.highlight} stroke={p.seam} strokeWidth="0.95" />
          {/* Side pocket flaps */}
          <line x1={hipL - 3} y1="196" x2="71" y2="196" stroke={p.seam} strokeWidth="1.6" />
          <line x1="109" y1="196" x2={hipR + 3} y2="196" stroke={p.seam} strokeWidth="1.6" />
        </g>
      );

    // --- Layer 3: Bottoms ---
    case "trousers":
    case "chinos": {
      const ankleL = item.pieceId === "chinos" ? 64 : 61;
      const ankleR = item.pieceId === "chinos" ? 116 : 119;
      return (
        <g opacity={opacity} stroke={p.outline} strokeWidth={sw} strokeDasharray={dash}>
          <path
            d={`M${waistL},${hemTopY - 2} L${waistR},${hemTopY - 2} L${hipR + 1},${crotchY + 4} L${ankleR},348 L${ankleR - 18},348 L92,${crotchY + 6} L88,${crotchY + 6} L${ankleL + 18},348 L${ankleL},348 L${hipL - 1},${crotchY + 4} Z`}
            fill={p.base}
          />
          {/* Tailored center crease or chino pocket */}
          {item.pieceId === "trousers" ? (
            <>
              <line x1="75" y1="226" x2="71" y2="345" stroke={p.seam} strokeWidth="0.9" opacity="0.65" />
              <line x1="105" y1="226" x2="109" y2="345" stroke={p.seam} strokeWidth="0.9" opacity="0.65" />
            </>
          ) : (
            <>
              <path d={`M${waistL + 3},${hemTopY + 2} L${waistL + 10},${hemTopY + 20}`} stroke={p.seam} strokeWidth="1.1" fill="none" />
              <path d={`M${waistR - 3},${hemTopY + 2} L${waistR - 10},${hemTopY + 20}`} stroke={p.seam} strokeWidth="1.1" fill="none" />
            </>
          )}
          {/* Waistband + fly */}
          <line x1={waistL} y1={hemTopY + 5} x2={waistR} y2={hemTopY + 5} stroke={p.seam} strokeWidth="1.1" />
          <line x1="90" y1={hemTopY + 5} x2="90" y2={crotchY - 4} stroke={p.seam} strokeWidth="1" />
        </g>
      );
    }

    case "jeans":
      return (
        <g opacity={opacity} stroke={p.outline} strokeWidth={sw} strokeDasharray={dash}>
          <path
            d={`M${waistL},${hemTopY - 2} L${waistR},${hemTopY - 2} L${hipR + 2},${crotchY + 4} L120,348 L100,348 L92,${crotchY + 6} L88,${crotchY + 6} L80,348 L60,348 L${hipL - 2},${crotchY + 4} Z`}
            fill={p.base}
          />
          {/* Classic denim stitching + pockets */}
          <path d={`M${waistL + 2},${hemTopY + 7} C${waistL + 4},${hemTopY + 18} ${waistL + 12},${hemTopY + 19} ${waistL + 18},${hemTopY + 7}`} fill="none" stroke="rgba(225,185,120,0.65)" strokeWidth="1.1" />
          <path d={`M${waistR - 2},${hemTopY + 7} C${waistR - 4},${hemTopY + 18} ${waistR - 12},${hemTopY + 19} ${waistR - 18},${hemTopY + 7}`} fill="none" stroke="rgba(225,185,120,0.65)" strokeWidth="1.1" />
          {/* Turned cuff highlight */}
          <rect x="60" y="340" width="20" height="8" fill={p.highlight} stroke="none" opacity="0.32" />
          <rect x="100" y="340" width="20" height="8" fill={p.highlight} stroke="none" opacity="0.32" />
          <line x1={waistL} y1={hemTopY + 5} x2={waistR} y2={hemTopY + 5} stroke="rgba(225,185,120,0.65)" strokeWidth="1.1" />
          <line x1="90" y1={hemTopY + 5} x2="90" y2={crotchY - 4} stroke="rgba(225,185,120,0.65)" strokeWidth="1" />
        </g>
      );

    case "shorts":
      return (
        <g opacity={opacity} stroke={p.outline} strokeWidth={sw} strokeDasharray={dash}>
          <path
            d={`M${waistL},${hemTopY - 2} L${waistR},${hemTopY - 2} L${hipR + 2},258 L93,258 L90,${crotchY + 6} L87,258 L${hipL - 2},258 Z`}
            fill={p.base}
          />
          <line x1={waistL} y1={hemTopY + 5} x2={waistR} y2={hemTopY + 5} stroke={p.seam} strokeWidth="1.1" />
          <line x1="90" y1={hemTopY + 5} x2="90" y2={crotchY - 4} stroke={p.seam} strokeWidth="1" />
          <line x1={hipL - 2} y1="252" x2="87" y2="252" stroke={p.seam} strokeWidth="0.9" />
          <line x1="93" y1="252" x2={hipR + 2} y2="252" stroke={p.seam} strokeWidth="0.9" />
        </g>
      );

    // --- Layer 4: Accessories & Footwear ---
    case "belt":
      return (
        <g opacity={opacity} stroke={p.outline} strokeWidth={sw} strokeDasharray={dash}>
          <rect
            x={waistL - 1}
            y={hemTopY - 3}
            width={waistR - waistL + 2}
            height="8"
            rx="1.5"
            fill={p.base}
          />
          <rect
            x="84.5"
            y={hemTopY - 4}
            width="11"
            height="10"
            rx="1.5"
            fill="#d4d8df"
            stroke="#5b6270"
            strokeWidth="1.1"
          />
          <rect
            x="87"
            y={hemTopY - 1.5}
            width="6"
            height="5"
            rx="0.5"
            fill={p.base}
            stroke="none"
          />
        </g>
      );

    case "cap":
      return (
        <g opacity={opacity} stroke={p.outline} strokeWidth={sw} strokeDasharray={dash}>
          {/* Crown */}
          <path d="M74,31 C74,14 106,14 106,31 Z" fill={p.base} />
          {/* Seam */}
          <line x1="90" y1="15" x2="90" y2="30" stroke={p.seam} strokeWidth="0.9" />
          {/* Visor / brim */}
          <path d="M73,30 C82,27 98,27 112,33 C103,36 82,35 73,30 Z" fill={p.shadow} />
        </g>
      );

    case "shoes":
      return (
        <g opacity={opacity} stroke={p.outline} strokeWidth={sw} strokeDasharray={dash}>
          {/* Left shoe */}
          <path d="M62,346 L78,346 L80,358 L54,361 C52,356 56,351 62,346 Z" fill={p.base} />
          <path d="M54,359 L80,358 L80,362 L54,362 Z" fill="#eaecef" stroke="#7d8492" strokeWidth="0.7" />
          {/* Right shoe */}
          <path d="M102,346 L118,346 C124,351 128,356 126,361 L100,358 Z" fill={p.base} />
          <path d="M100,358 L126,359 L126,362 L100,362 Z" fill="#eaecef" stroke="#7d8492" strokeWidth="0.7" />
        </g>
      );

    case "boots":
      return (
        <g opacity={opacity} stroke={p.outline} strokeWidth={sw} strokeDasharray={dash}>
          {/* Left boot */}
          <path d="M61,326 L78,326 L80,360 L52,362 C51,354 55,347 60,342 Z" fill={p.base} />
          <line x1="52" y1="359" x2="80" y2="358" stroke="#181c24" strokeWidth="3.2" />
          {/* Right boot */}
          <path d="M102,326 L119,326 L120,342 C125,347 129,354 128,362 L100,360 Z" fill={p.base} />
          <line x1="100" y1="358" x2="128" y2="359" stroke="#181c24" strokeWidth="3.2" />
        </g>
      );
  }
}

function MannequinBase({
  body,
  skinHex,
}: {
  body: MannequinBody;
  skinHex?: string;
}) {
  const isMale = body === "male";
  const safeId = skinHex ? skinHex.replace("#", "") : "studio";
  const gradId = `mannequin-grad-${body}-${safeId}`;
  const stops = skinHex
    ? {
        s0: mixHex(skinHex, "#1a120e", 0.14),
        s1: mixHex(skinHex, "#fff6ef", 0.15),
        s2: skinHex,
        s3: mixHex(skinHex, "#140c08", 0.25),
        stroke: mixHex(skinHex, "#140c08", 0.36),
        sculpt: mixHex(skinHex, "#140c08", 0.30),
      }
    : {
        s0: "#d8d6d0",
        s1: "#f3f2ee",
        s2: "#e8e6e0",
        s3: "#cbc8c0",
        stroke: "#b8b5ad",
        sculpt: "#b2afa6",
      };

  return (
    <g>
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={stops.s0} />
          <stop offset="32%" stopColor={stops.s1} />
          <stop offset="68%" stopColor={stops.s2} />
          <stop offset="100%" stopColor={stops.s3} />
        </linearGradient>
      </defs>

      {/* Pedestal base */}
      <ellipse cx="90" cy="368" rx="44" ry="8.5" fill="#b8bcc4" opacity="0.55" />
      <ellipse cx="90" cy="365" rx="42" ry="7.5" fill="#cfd3da" stroke="#9ea4af" strokeWidth="1" />
      <ellipse cx="90" cy="363.5" rx="37" ry="5.5" fill="#e2e5ea" opacity="0.7" />

      {/* Arms (behind/beside torso) */}
      {isMale ? (
        <>
          <path d="M53,82 C42,96 36,136 33,178 C32,188 30,200 33,210 C35,216 40,217 42,211 C45,202 45,190 46,181 L58,118 Z" fill={`url(#${gradId})`} stroke={stops.stroke} strokeWidth="0.9" />
          <path d="M127,82 C138,96 144,136 147,178 C148,188 150,200 147,210 C145,216 140,217 138,211 C135,202 135,190 134,181 L122,118 Z" fill={`url(#${gradId})`} stroke={stops.stroke} strokeWidth="0.9" />
        </>
      ) : (
        <>
          <path d="M59,84 C49,99 44,138 41,179 C40,189 39,201 42,210 C44,215 48,215 50,210 C52,201 52,189 53,181 L63,118 Z" fill={`url(#${gradId})`} stroke={stops.stroke} strokeWidth="0.9" />
          <path d="M121,84 C131,99 136,138 139,179 C140,189 141,201 138,210 C136,215 132,215 130,210 C128,201 128,189 127,181 L117,118 Z" fill={`url(#${gradId})`} stroke={stops.stroke} strokeWidth="0.9" />
        </>
      )}

      {/* Legs */}
      <path
        d={
          isMale
            ? "M61,206 L87,214 L82,288 L79,348 L79,361 L63,361 L63,348 L60,288 Z"
            : "M58,204 L88,215 L81,288 L78,348 L78,361 L64,361 L64,348 L59,288 Z"
        }
        fill={`url(#${gradId})`}
        stroke={stops.stroke}
        strokeWidth="0.9"
      />
      <path
        d={
          isMale
            ? "M119,206 L93,214 L98,288 L101,348 L101,361 L117,361 L117,348 L120,288 Z"
            : "M122,204 L92,215 L99,288 L102,348 L102,361 L116,361 L116,348 L121,288 Z"
        }
        fill={`url(#${gradId})`}
        stroke={stops.stroke}
        strokeWidth="0.9"
      />

      {/* Torso */}
      <path
        d={
          isMale
            ? "M81,58 L99,58 L102,71 L128,82 L120,122 L117,188 L120,208 L90,216 L60,208 L63,188 L60,122 L52,82 L78,71 Z"
            : "M82,58 L98,58 L101,71 L122,84 L115,122 L113,184 L123,206 L90,216 L57,206 L67,184 L65,122 L58,84 L79,71 Z"
        }
        fill={`url(#${gradId})`}
        stroke={stops.stroke}
        strokeWidth="0.9"
      />

      {/* Subtle mannequin waist seam & sculpt line */}
      <path
        d={isMale ? "M63,188 Q90,192 117,188" : "M67,184 Q90,188 113,184"}
        fill="none"
        stroke={stops.sculpt}
        strokeWidth="0.8"
      />
      <path
        d={isMale ? "M71,116 Q82,121 89,115 Q98,121 109,116" : "M71,122 Q81,130 90,121 Q99,130 109,122"}
        fill="none"
        stroke={stops.sculpt}
        strokeWidth="0.9"
        opacity="0.65"
      />

      {/* Head */}
      <ellipse
        cx="90"
        cy="38"
        rx={isMale ? 14.5 : 13.2}
        ry={isMale ? 21 : 19.5}
        fill={`url(#${gradId})`}
        stroke={stops.stroke}
        strokeWidth="0.9"
      />
    </g>
  );
}

const LAYER_ORDER: Record<string, number> = {
  // Bottoms first so shirt/coat hems overlap naturally
  trousers: 1,
  jeans: 1,
  chinos: 1,
  shorts: 1,
  // Footwear under trouser hems or boots over
  shoes: 2,
  boots: 2,
  // Inner tops
  tshirt: 3,
  shirt: 3,
  polo: 3,
  sweater: 3,
  hoodie: 3,
  // Belt sits at waist over top/bottom junction
  belt: 4,
  // Open outer layers wrap around inner top
  overshirt: 5,
  cardigan: 5,
  blazer: 5,
  jacket: 5,
  overcoat: 5,
  // Cap rests on top of head
  cap: 6,
};

export function OutfitMannequin({
  items,
  suggestedItem,
  body,
  skinHex,
  skinLabel,
  onOpenSkinTone,
  onSuggestedClick,
}: {
  items: readonly MannequinItem[];
  suggestedItem?: MannequinItem | null;
  body: MannequinBody;
  skinHex?: string;
  skinLabel?: string;
  onOpenSkinTone?: () => void;
  onSuggestedClick?: () => void;
}) {
  const combined = suggestedItem ? [...items, suggestedItem] : [...items];
  const orderedForDraw = [...combined].sort(
    (a, b) => (LAYER_ORDER[a.pieceId] ?? 3) - (LAYER_ORDER[b.pieceId] ?? 3)
  );

  return (
    <div className="flex items-stretch gap-3 rounded-[16px] border border-[var(--rule)] bg-[var(--paper)] p-3">
      {/* Studio mannequin stage */}
      <div className="relative flex w-[138px] shrink-0 flex-col items-center justify-center rounded-[13px] border border-[var(--rule)] bg-[#f4f5f7] py-1.5">
        <svg
          viewBox="0 0 180 382"
          className="h-[268px] w-full"
          role="img"
          aria-label={`${body === "male" ? "Male" : "Female"} mannequin${
            skinLabel ? ` (${skinLabel})` : ""
          } wearing ${items.map((i) => `${i.color.name} ${i.label}`).join(", ")}`}
        >
          <MannequinBase body={body} skinHex={skinHex} />
          {orderedForDraw.map((item) => (
            <GarmentOverlay key={item.key} item={item} body={body} />
          ))}
        </svg>
        {onOpenSkinTone && (
          <button
            type="button"
            onClick={onOpenSkinTone}
            className="btn-tactile mt-0.5 inline-flex max-w-[122px] items-center gap-1.5 rounded-full border border-[var(--rule)] bg-white px-2.5 py-1 text-[10px] font-semibold text-[var(--ink)]"
          >
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/15"
              style={{
                backgroundColor: skinHex ?? "#e8e6e0",
              }}
            />
            <span className="truncate">
              {skinLabel ?? "Match skin"}
            </span>
          </button>
        )}
      </div>

      {/* Garment & Sanzo colour legend */}
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5">
        {combined.map((item) => {
          const badgeInk = getReadableTextColor(item.color.hex);
          const content = (
            <>
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] border border-black/15"
                style={{ backgroundColor: item.color.hex, color: badgeInk }}
              >
                {item.isSuggested ? (
                  <span className="text-[11px] font-bold leading-none">+</span>
                ) : null}
              </span>
              <div className="min-w-0 flex-1 text-left">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-[12.5px] font-semibold leading-tight text-[var(--ink)]">
                    {item.label}
                  </span>
                  {item.isLocked && (
                    <span className="shrink-0 rounded bg-[var(--paper-deep)] px-1 py-0.5 text-[9px] font-semibold text-[var(--ink-secondary)]">
                      Yours
                    </span>
                  )}
                  {item.isSuggested && (
                    <span className="shrink-0 rounded bg-[var(--accent-soft)] px-1 py-0.5 text-[9px] font-semibold text-[var(--accent)]">
                      + Add
                    </span>
                  )}
                </div>
                <div className="truncate text-[11px] leading-tight text-[var(--ink-muted)]">
                  {item.color.name}
                </div>
              </div>
            </>
          );

          if (item.isSuggested && onSuggestedClick) {
            return (
              <button
                key={item.key}
                type="button"
                onClick={onSuggestedClick}
                aria-label={`Add ${item.color.name} ${item.label} to outfit`}
                className="btn-tactile flex w-full items-center gap-2.5 rounded-[11px] border border-dashed border-[var(--ink-muted)]/60 bg-[var(--surface)] px-2.5 py-2 hover:border-[var(--ink)]"
              >
                {content}
              </button>
            );
          }

          return (
            <div
              key={item.key}
              className="flex items-center gap-2.5 rounded-[11px] border border-[var(--rule)] bg-[var(--surface)] px-2.5 py-2"
            >
              {content}
            </div>
          );
        })}
      </div>
    </div>
  );
}
