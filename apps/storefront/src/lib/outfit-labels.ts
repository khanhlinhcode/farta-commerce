import type { AiRecommendationReasonCode, OutfitSlot } from "@farta/types";

const slots: Record<OutfitSlot, string> = {
  TOP: "Áo",
  BOTTOM: "Quần/chân váy",
  DRESS: "Đầm",
  OUTERWEAR: "Áo khoác",
  SHOES: "Giày",
  ACCESSORY: "Phụ kiện",
};

// AVAILABLE and CATEGORY_MATCH are implied by being listed, so they are silent.
const reasons: Partial<Record<AiRecommendationReasonCode, string>> = {
  OCCASION_MATCH: "hợp dịp mặc",
  PALETTE_MATCH: "màu dễ phối",
  MATERIAL_MATCH: "đồng chất liệu",
  BUDGET_MATCH: "trong ngân sách",
};

export function outfitCaption(item: {
  slot?: OutfitSlot | undefined;
  reasonCodes: ReadonlyArray<AiRecommendationReasonCode>;
}): string {
  const why = item.reasonCodes.flatMap((code) => reasons[code] ?? []);
  return [item.slot ? slots[item.slot] : null, why.join(", ")]
    .filter(Boolean)
    .join(" · ");
}
