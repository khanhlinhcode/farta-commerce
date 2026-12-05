import type { AiAvailability, AiProductReference } from "@farta/types";

export type RecommendationMode =
  | "RELATED"
  | "COMPLETE_LOOK"
  | "PERSONALIZED";

export type RecommendationContext = {
  productId?: string;
  category?: string;
  query?: string;
  occasion?: string;
  budgetVnd?: number;
  limit: number;
  mode: RecommendationMode;
};

export type RecommendationCandidate = AiProductReference & {
  category?: string | null;
  tags?: ReadonlyArray<string>;
  normalizedColor?: string | null;
  occasion?: string | null;
  material?: string | null;
  cutStyle?: string | null;
};

export type RecommendationResult = {
  product: AiProductReference;
  score: number;
  reasons: string[];
  source: "CONTENT" | "BEHAVIORAL" | "HYBRID";
};

export const SELLABLE_AVAILABILITY: ReadonlySet<AiAvailability> = new Set([
  "IN_STOCK",
  "LOW_STOCK",
]);
