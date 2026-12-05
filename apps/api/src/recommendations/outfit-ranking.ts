import {
  SELLABLE_AVAILABILITY,
  type OutfitSlot,
  type RecommendationCandidate,
  type RecommendationResult,
} from "./recommendation.types";

export type OutfitContext = {
  anchor?: RecommendationCandidate;
  occasion?: string;
  budgetVnd?: number;
  requiredSlots?: ReadonlyArray<string>;
  palette?: ReadonlyArray<string>;
  compatibleStyles?: ReadonlyArray<string>;
  compatibleMaterials?: ReadonlyArray<string>;
  limit: number;
};

// Matched against whole words of the category slug, then the product name.
// Order matters: "ao khoac" must win over "ao", "chan vay" over "vay".
// simplified: keyword mapping, move to an explicit category.outfitSlot field
// once merchandisers manage categories this cannot classify.
const SLOT_KEYWORDS: ReadonlyArray<readonly [OutfitSlot, readonly string[]]> = [
  ["OUTERWEAR", ["ao khoac", "blazer", "jacket", "coat", "cardigan"]],
  ["BOTTOM", ["chan vay", "quan", "jeans", "trousers", "skirt", "shorts"]],
  ["DRESS", ["dam", "vay", "dress", "jumpsuit"]],
  ["SHOES", ["giay", "sandal", "sandals", "shoes", "boots", "dep"]],
  ["ACCESSORY", ["phu kien", "tui", "that lung", "khan", "bag", "belt"]],
  ["TOP", ["ao", "tee", "shirt", "top", "tops", "polo", "sweater"]],
];

const COMPLEMENTS: Readonly<Record<OutfitSlot, readonly OutfitSlot[]>> = {
  TOP: ["BOTTOM", "OUTERWEAR", "SHOES", "ACCESSORY"],
  BOTTOM: ["TOP", "OUTERWEAR", "SHOES", "ACCESSORY"],
  DRESS: ["OUTERWEAR", "SHOES", "ACCESSORY"],
  OUTERWEAR: ["TOP", "BOTTOM", "SHOES", "ACCESSORY"],
  SHOES: ["TOP", "BOTTOM", "OUTERWEAR", "ACCESSORY"],
  ACCESSORY: ["TOP", "BOTTOM", "OUTERWEAR", "SHOES"],
};

const NEUTRALS = new Set([
  "black",
  "white",
  "cream",
  "beige",
  "gray",
  "navy",
  "brown",
]);

const fold = (value: string) =>
  ` ${value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase("vi")
    .replaceAll("đ", "d")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()} `;

export function outfitSlot(product: {
  category?: string | null;
  name: string;
}): OutfitSlot | null {
  for (const text of [product.category ?? "", product.name]) {
    const words = fold(text);
    const match = SLOT_KEYWORDS.find(([, keywords]) =>
      keywords.some((keyword) => words.includes(` ${keyword} `)),
    );
    if (match) return match[0];
  }
  return null;
}

const lower = (values: ReadonlyArray<string> | undefined) =>
  (values ?? []).map((value) => value.trim().toLocaleLowerCase("vi"));

/** Colors pair when either side is neutral or both share a color. */
function colorsPair(
  anchor: ReadonlyArray<string>,
  candidate: ReadonlyArray<string>,
): boolean {
  if (anchor.length === 0) return true;
  return candidate.some(
    (color) =>
      NEUTRALS.has(color) ||
      anchor.some((other) => NEUTRALS.has(other) || other === color),
  );
}

/**
 * Deterministic complete-the-look: at most one sellable, fully described item
 * per complementary slot, inside the requested constraints and total budget.
 */
export function composeOutfit(
  context: OutfitContext,
  candidates: ReadonlyArray<RecommendationCandidate>,
): RecommendationResult[] {
  const { anchor } = context;
  const anchorSlot = anchor ? outfitSlot(anchor) : null;
  const requested = lower(context.requiredSlots);
  const wanted: readonly OutfitSlot[] = anchorSlot
    ? COMPLEMENTS[anchorSlot]
    : ["TOP", "BOTTOM", "DRESS", "OUTERWEAR", "SHOES", "ACCESSORY"];
  const palette = lower(context.palette);
  const styles = lower(context.compatibleStyles);
  const materials = lower(context.compatibleMaterials);
  const occasion = context.occasion?.trim().toLocaleLowerCase("vi");
  const preferredOccasion = occasion ?? anchor?.occasion ?? undefined;

  const scored = candidates.flatMap((candidate) => {
    const slot = outfitSlot(candidate);
    const colors = candidate.colors ?? [];
    if (
      !slot ||
      !wanted.includes(slot) ||
      (requested.length > 0 && !requested.includes(slot.toLowerCase())) ||
      candidate.id === anchor?.id ||
      !SELLABLE_AVAILABILITY.has(candidate.availability) ||
      !candidate.occasion ||
      !candidate.material ||
      !candidate.cutStyle ||
      colors.length === 0 ||
      (occasion !== undefined && candidate.occasion !== occasion) ||
      (styles.length > 0 && !styles.includes(candidate.cutStyle)) ||
      (materials.length > 0 && !materials.includes(candidate.material)) ||
      (palette.length > 0
        ? !colors.some((color) => palette.includes(color))
        : !colorsPair(anchor?.colors ?? [], colors))
    ) {
      return [];
    }
    const sameOccasion = candidate.occasion === preferredOccasion;
    const sameMaterial =
      materials.length > 0 || candidate.material === anchor?.material;
    const reasonCodes: RecommendationResult["reasonCodes"][number][] = [
      "AVAILABLE",
    ];
    if (sameOccasion) reasonCodes.push("OCCASION_MATCH");
    if (palette.length > 0 || (anchor?.colors?.length ?? 0) > 0) {
      reasonCodes.push("PALETTE_MATCH");
    }
    if (sameMaterial) reasonCodes.push("MATERIAL_MATCH");
    if (context.budgetVnd !== undefined) reasonCodes.push("BUDGET_MATCH");
    const score =
      (sameOccasion ? 3 : 0) +
      (colors.some((color) => NEUTRALS.has(color)) ? 2 : 0) +
      (sameMaterial ? 1 : 0);
    return [{ candidate, slot, score, reasonCodes }];
  });
  scored.sort(
    (left, right) =>
      right.score - left.score ||
      left.candidate.priceVnd - right.candidate.priceVnd ||
      left.candidate.slug.localeCompare(right.candidate.slug),
  );

  // Without an anchor a look is either top + bottom or a dress, never both.
  let order = wanted;
  if (!anchorSlot) {
    const has = (slot: OutfitSlot) =>
      scored.some((entry) => entry.slot === slot);
    const separates = has("TOP") && has("BOTTOM");
    order = wanted.filter((slot) =>
      separates || !has("DRESS")
        ? slot !== "DRESS"
        : slot !== "TOP" && slot !== "BOTTOM",
    );
  }

  let remaining = context.budgetVnd ?? Number.POSITIVE_INFINITY;
  const picked: RecommendationResult[] = [];
  for (const slot of order) {
    if (picked.length >= context.limit) break;
    const entry = scored.find(
      (item) => item.slot === slot && item.candidate.priceVnd <= remaining,
    );
    if (!entry) continue;
    remaining -= entry.candidate.priceVnd;
    picked.push({
      product: entry.candidate,
      slot,
      score: entry.score,
      reasons: [...entry.reasonCodes],
      reasonCodes: entry.reasonCodes,
      evidenceCodes: [
        "PUBLIC_ACTIVE_PRODUCT",
        "SEMANTIC_AVAILABILITY",
        "COMPATIBILITY_METADATA",
      ],
      availability: entry.candidate.availability,
      source: "CONTENT",
    });
  }
  return picked;
}
