import type { AiAvailability, AiProductReference } from "@farta/types";

export type RecommendationMode = "RELATED" | "COMPLETE_LOOK" | "PERSONALIZED";

export type OutfitSlot =
  "TOP" | "BOTTOM" | "DRESS" | "OUTERWEAR" | "SHOES" | "ACCESSORY";

export type RecommendationContext = {
  productId?: string;
  /** Public slug of the item the shopper is looking at. */
  anchorSlug?: string;
  category?: string;
  query?: string;
  occasion?: string;
  budgetVnd?: number;
  requiredSlots?: ReadonlyArray<string>;
  palette?: ReadonlyArray<string>;
  compatibleStyles?: ReadonlyArray<string>;
  compatibleMaterials?: ReadonlyArray<string>;
  limit: number;
  mode: RecommendationMode;
};

export type RecommendationCandidate = AiProductReference & {
  category?: string | null;
  tags?: ReadonlyArray<string>;
  normalizedColor?: string | null;
  /** Normalized colors of the variants that can currently be bought. */
  colors?: ReadonlyArray<string>;
  occasion?: string | null;
  material?: string | null;
  cutStyle?: string | null;
};

export type RecommendationResult = {
  product: AiProductReference;
  slot?: OutfitSlot;
  score: number;
  reasons: string[];
  reasonCodes: ReadonlyArray<
    | "CATEGORY_MATCH"
    | "OCCASION_MATCH"
    | "PALETTE_MATCH"
    | "MATERIAL_MATCH"
    | "BUDGET_MATCH"
    | "AVAILABLE"
  >;
  evidenceCodes: ReadonlyArray<
    "PUBLIC_ACTIVE_PRODUCT" | "SEMANTIC_AVAILABILITY" | "COMPATIBILITY_METADATA"
  >;
  availability: AiAvailability;
  source: "CONTENT" | "BEHAVIORAL" | "HYBRID";
};

export const SELLABLE_AVAILABILITY: ReadonlySet<AiAvailability> = new Set([
  "IN_STOCK",
  "LOW_STOCK",
]);
