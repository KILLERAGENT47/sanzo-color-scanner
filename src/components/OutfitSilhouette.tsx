"use client";

import { getReadableTextColor } from "@/lib/color-space";
import type { SanzoColor } from "@/lib/types";

export interface SilhouetteItem {
  readonly key: string;
  readonly pieceId: string;
  readonly label: string;
  readonly color: SanzoColor;
  /** Optional 1-based photo pin badge number */
  readonly pinIndex?: number;
  /** When true, renders as a dashed "add this piece" suggestion */
  readonly isSuggested?: boolean;
}

/**
 * Minimal archival flat-lay SVG garment shapes shaded directly with authentic
 * Sanzo Wada colours. Delicate ink hairline keeps ivory/cream garments crisp
 * on warm washi paper (#f6f4ef).
 */
export function GarmentGlyph({
  pieceId,
  fill,
  dashed = false,
  className = "h-12 w-12",
}: {
  pieceId: string;
  fill: string;
  dashed?: boolean;
  className?: string;
}) {
  const stroke = dashed ? "rgba(24,24,22,0.45)" : "rgba(24,24,22,0.2)";
  const detailStroke =
    getReadableTextColor(fill) === "#f8f7f4"
      ? "rgba(255,255,255,0.28)"
      : "rgba(24,24,22,0.22)";
  const dashAttr = dashed ? "3 2.5" : undefined;
  const sw = dashed ? 1.5 : 1.25;

  switch (pieceId) {
    case "tshirt":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M22 10 Q32 17 42 10 L57 20 L50 31 L44 27 L44 54 H20 V27 L14 31 L7 20 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dashAttr}
            strokeLinejoin="round"
          />
          <path
            d="M22 10 Q32 19 42 10"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.2"
          />
        </svg>
      );

    case "shirt":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M23 9 L32 14 L41 9 L55 18 L51 47 L44 46 L44 26 V54 H20 V26 L20 46 L13 47 L9 18 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dashAttr}
            strokeLinejoin="round"
          />
          <path
            d="M23 9 L26 19 L32 14 L38 19 L41 9 M32 14 V54"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </svg>
      );

    case "polo":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M23 10 L32 15 L41 10 L57 20 L50 31 L44 27 V54 H20 V27 L14 31 L7 20 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dashAttr}
            strokeLinejoin="round"
          />
          <path
            d="M23 10 L26 19 L32 15 L38 19 L41 10 M32 15 V28"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
        </svg>
      );

    case "sweater":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M22 10 Q32 16 42 10 L55 19 L52 48 H45 L44 28 V52 H20 V28 L19 48 H12 L9 19 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dashAttr}
            strokeLinejoin="round"
          />
          <path
            d="M20 48 H44 M12 45 H19 M45 45 H52"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.2"
          />
        </svg>
      );

    case "hoodie":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M21 15 Q22 6 32 6 Q42 6 43 15 L55 21 L52 49 H45 L44 29 V54 H20 V29 L19 49 H12 L9 21 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dashAttr}
            strokeLinejoin="round"
          />
          <path
            d="M24 15 Q32 22 40 15 M26 39 H38 L40 49 H24 Z"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </svg>
      );

    case "overshirt":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M22 10 L32 15 L42 10 L55 19 L51 47 H44 V26 V54 H20 V26 V47 H13 L9 19 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dashAttr}
            strokeLinejoin="round"
          />
          <path
            d="M32 15 V54 M23 26 H29 M35 26 H41"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.2"
          />
        </svg>
      );

    case "cardigan":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M24 10 L32 30 L40 10 L55 19 L51 48 H44 V28 V54 H20 V28 V48 H13 L9 19 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dashAttr}
            strokeLinejoin="round"
          />
          <path
            d="M32 30 V54"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.2"
          />
        </svg>
      );

    case "blazer":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M22 10 L32 29 L42 10 L55 19 L52 48 H45 L44 27 V55 H20 V27 L19 48 H12 L9 19 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dashAttr}
            strokeLinejoin="round"
          />
          <path
            d="M22 10 L26 24 L32 29 L38 24 L42 10 M32 29 V55"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.25"
            strokeLinejoin="round"
          />
        </svg>
      );

    case "jacket":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M22 10 H42 L56 20 L52 47 H44 V27 V51 H20 V27 V47 H12 L8 20 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dashAttr}
            strokeLinejoin="round"
          />
          <path
            d="M32 10 V51 M22 46 H42"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.2"
          />
        </svg>
      );

    case "overcoat":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M22 7 L32 21 L42 7 L54 16 L51 45 H45 V25 L47 57 H17 L19 25 V45 H13 L10 16 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dashAttr}
            strokeLinejoin="round"
          />
          <path
            d="M22 7 L26 19 L32 21 L38 19 L42 7 M32 21 V57"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </svg>
      );

    case "trousers":
    case "chinos":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M19 8 H45 L47 56 H35 L32 28 L29 56 H17 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dashAttr}
            strokeLinejoin="round"
          />
          <path
            d="M19 13 H45 M32 13 V26"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.2"
          />
        </svg>
      );

    case "jeans":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M19 8 H45 L48 56 H35 L32 28 L29 56 H16 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dashAttr}
            strokeLinejoin="round"
          />
          <path
            d="M19 13 H45 M32 13 V26 M19 17 Q24 19 25 13 M45 17 Q40 19 39 13"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.2"
          />
        </svg>
      );

    case "shorts":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M18 14 H46 L49 44 H35 L32 30 L29 44 H15 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dashAttr}
            strokeLinejoin="round"
          />
          <path
            d="M18 19 H46 M32 19 V29"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.2"
          />
        </svg>
      );

    case "belt":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect
            x="6"
            y="26"
            width="52"
            height="12"
            rx="3"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dashAttr}
          />
          <rect
            x="25"
            y="24"
            width="14"
            height="16"
            rx="2"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.8"
          />
        </svg>
      );

    case "shoes":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M11 32 L21 26 L30 33 Q40 35 53 38 Q56 39 55 44 H9 V36 Q9 33 11 32 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dashAttr}
            strokeLinejoin="round"
          />
          <path
            d="M9 41 H55"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.2"
          />
        </svg>
      );

    case "boots":
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M16 14 H33 V33 Q41 35 51 39 Q54 40 53 47 H14 V16 Q14 14 16 14 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dashAttr}
            strokeLinejoin="round"
          />
          <path
            d="M14 43 H53"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.2"
          />
        </svg>
      );

    case "cap":
    default:
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M12 38 Q12 18 32 18 Q50 18 51 35 L58 38 Q59 42 54 42 H12 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dashAttr}
            strokeLinejoin="round"
          />
          <path
            d="M12 38 H52"
            fill="none"
            stroke={detailStroke}
            strokeWidth="1.2"
          />
        </svg>
      );
  }
}

/**
 * Displays a row of shaded garment silhouettes for an outfit combo,
 * optionally ending with a dashed "complete the look" suggestion piece.
 */
export function OutfitSilhouetteRow({
  items,
  suggestedItem,
  onSuggestedClick,
}: {
  items: readonly SilhouetteItem[];
  suggestedItem?: SilhouetteItem | null;
  onSuggestedClick?: () => void;
}) {
  const all = suggestedItem ? [...items, suggestedItem] : items;
  return (
    <div className="no-scrollbar flex items-stretch gap-2 overflow-x-auto pb-0.5">
      {all.map((item) => {
        const badgeInk = getReadableTextColor(item.color.hex);
        const content = (
          <>
            {typeof item.pinIndex === "number" && (
              <span
                className="tabular absolute left-1.5 top-1.5 flex h-4.5 w-4.5 items-center justify-center rounded-full border border-black/15 text-[10px] font-semibold leading-none"
                style={{
                  backgroundColor: item.color.hex,
                  color: badgeInk,
                }}
              >
                {item.pinIndex}
              </span>
            )}
            {item.isSuggested && (
              <span className="absolute left-1.5 top-1.5 rounded-full bg-[var(--ink)]/10 px-1.5 py-0.5 text-[9px] font-medium leading-none text-[var(--ink-secondary)]">
                + Add
              </span>
            )}
            <GarmentGlyph
              pieceId={item.pieceId}
              fill={item.color.hex}
              dashed={item.isSuggested}
              className="mt-1 h-12 w-12"
            />
            <span className="mt-1 w-full truncate text-[11px] font-medium leading-tight text-[var(--ink)]">
              {item.label}
            </span>
            <span className="w-full truncate text-[9px] leading-tight text-[var(--ink-muted)]">
              {item.color.name}
            </span>
          </>
        );

        if (item.isSuggested && onSuggestedClick) {
          return (
            <button
              key={item.key}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSuggestedClick();
              }}
              aria-label={`Add ${item.color.name} ${item.label} to outfit`}
              className="relative flex min-w-[74px] flex-1 flex-col items-center rounded-[12px] border border-dashed border-[var(--ink-muted)]/50 bg-[var(--paper)]/75 px-2 py-2.5 text-center transition-all hover:border-[var(--ink)] hover:bg-[var(--paper-deep)]/60 active:scale-[0.97]"
            >
              {content}
            </button>
          );
        }

        return (
          <div
            key={item.key}
            className={`relative flex min-w-[74px] flex-1 flex-col items-center rounded-[12px] px-2 py-2.5 text-center ${
              item.isSuggested
                ? "border border-dashed border-[var(--ink-muted)]/45 bg-[var(--paper)]/70"
                : "bg-[var(--paper)]"
            }`}
          >
            {content}
          </div>
        );
      })}
    </div>
  );
}
