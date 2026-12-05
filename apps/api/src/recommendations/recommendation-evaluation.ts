import { composeOutfit, outfitSlot } from "./outfit-ranking";
import { rankRecommendations } from "./recommendation-ranking";
import {
  SELLABLE_AVAILABILITY,
  type RecommendationCandidate,
  type RecommendationResult,
} from "./recommendation.types";

// Synthetic catalog: every category has a sellable, a sold-out and an
// off-constraint item so each rule has something to reject.
const CATEGORIES = [
  "ao-thun",
  "quan-tay",
  "dam",
  "ao-khoac",
  "giay",
  "phu-kien",
];
const VARIANTS = [
  { colors: ["black"], occasion: "work", availability: "IN_STOCK" },
  { colors: ["red"], occasion: "party", availability: "LOW_STOCK" },
  { colors: ["white"], occasion: "work", availability: "OUT_OF_STOCK" },
] as const;

const catalog: RecommendationCandidate[] = CATEGORIES.flatMap((category, row) =>
  VARIANTS.map((variant, column) => {
    const slug = `${category}-${column}`;
    const price = 300_000 + row * 100_000 + column * 50_000;
    return {
      id: slug,
      slug,
      name: slug,
      shortDescription: null,
      imageUrl: null,
      priceVnd: price,
      maxPriceVnd: price,
      availability: variant.availability,
      variants: [],
      category,
      tags: [],
      colors: [...variant.colors],
      occasion: variant.occasion,
      material: "cotton",
      cutStyle: "regular",
    };
  }),
);

const fraction = (results: boolean[]) => ({
  numerator: results.filter(Boolean).length,
  denominator: results.length,
});

export function evaluateRecommendations(commit = "unknown") {
  const sellable: boolean[] = [];
  const unique: boolean[] = [];
  const inside: boolean[] = [];
  const answered: boolean[] = [];
  const check = (
    results: RecommendationResult[],
    respects: (result: RecommendationResult) => boolean,
  ) => {
    answered.push(results.length > 0);
    if (results.length === 0) return;
    unique.push(
      new Set(results.map((r) => r.product.id)).size === results.length,
    );
    for (const result of results) {
      sellable.push(SELLABLE_AVAILABILITY.has(result.product.availability));
      inside.push(respects(result));
    }
  };

  for (const anchor of [undefined, ...catalog]) {
    for (const occasion of [undefined, "work", "party"]) {
      for (const budgetVnd of [undefined, 500_000, 1_500_000]) {
        const look = composeOutfit(
          {
            ...(anchor ? { anchor } : {}),
            ...(occasion ? { occasion } : {}),
            ...(budgetVnd ? { budgetVnd } : {}),
            limit: 6,
          },
          catalog,
        );
        const total = look.reduce((sum, r) => sum + r.product.priceVnd, 0);
        const slots = new Set(look.map((r) => r.slot));
        check(look, (result) => {
          const item = catalog.find((c) => c.id === result.product.id);
          return (
            item !== undefined &&
            item.id !== anchor?.id &&
            (!occasion || item.occasion === occasion) &&
            (!budgetVnd || total <= budgetVnd) &&
            slots.size === look.length &&
            (!anchor || result.slot !== outfitSlot(anchor))
          );
        });
        if (!anchor) continue;
        // Category and budget are applied by the public catalog query before
        // ranking, so only what the ranking itself guarantees is scored here.
        const related = rankRecommendations(
          {
            mode: "RELATED",
            productId: anchor.id,
            category: anchor.category ?? "",
            ...(occasion ? { occasion } : {}),
            limit: 6,
          },
          catalog,
        );
        check(related, (result) => {
          const item = catalog.find((c) => c.id === result.product.id);
          return (
            item !== undefined &&
            item.id !== anchor.id &&
            (!occasion || item.occasion === occasion)
          );
        });
      }
    }
  }

  return {
    dataset_version: "synthetic-catalog-v1",
    profile: "content-rules-local",
    commit,
    provider_calls: 0,
    metrics: {
      casesWithResults: fraction(answered),
      sellable: fraction(sellable),
      uniqueWithinCase: fraction(unique),
      insideConstraints: fraction(inside),
    },
  };
}
