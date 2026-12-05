import {
  SELLABLE_AVAILABILITY,
  type RecommendationCandidate,
  type RecommendationContext,
  type RecommendationResult,
} from "./recommendation.types";

const normalize = (value: string | null | undefined) =>
  value?.trim().toLocaleLowerCase("vi") ?? "";

export function rankRecommendations(
  context: RecommendationContext,
  candidates: ReadonlyArray<RecommendationCandidate>,
): RecommendationResult[] {
  const unique = new Map<string, RecommendationCandidate>();
  for (const candidate of candidates) {
    if (
      SELLABLE_AVAILABILITY.has(candidate.availability) &&
      !unique.has(candidate.id) &&
      candidate.id !== context.productId &&
      (!context.occasion ||
        normalize(candidate.occasion) === normalize(context.occasion)) &&
      ((context.palette ?? []).length === 0 ||
        (context.palette ?? []).some(
          (color) =>
            normalize(candidate.normalizedColor) === normalize(color) ||
            (candidate.tags ?? []).some(
              (tag) => normalize(tag) === normalize(color),
            ),
        )) &&
      ((context.compatibleStyles ?? []).length === 0 ||
        (context.compatibleStyles ?? []).some(
          (style) =>
            normalize(candidate.cutStyle) === normalize(style) ||
            (candidate.tags ?? []).some(
              (tag) => normalize(tag) === normalize(style),
            ),
        )) &&
      ((context.compatibleMaterials ?? []).length === 0 ||
        (context.compatibleMaterials ?? []).some(
          (material) =>
            normalize(candidate.material) === normalize(material) ||
            (candidate.tags ?? []).some(
              (tag) => normalize(tag) === normalize(material),
            ),
        ))
    ) {
      unique.set(candidate.id, candidate);
    }
  }

  return [...unique.values()]
    .map((candidate) => {
      const reasons: string[] = [];
      let score = 0;
      if (
        context.category &&
        normalize(candidate.category) === normalize(context.category)
      ) {
        score += 4;
        reasons.push("CATEGORY_MATCH");
      }
      if (
        context.occasion &&
        normalize(candidate.occasion) === normalize(context.occasion)
      ) {
        score += 3;
        reasons.push("OCCASION_MATCH");
      }
      if (context.query) {
        const query = normalize(context.query);
        if (
          normalize(candidate.name).includes(query) ||
          candidate.tags?.some((tag) => normalize(tag).includes(query))
        ) {
          score += 2;
          reasons.push("QUERY_MATCH");
        }
      }
      if (
        context.budgetVnd !== undefined &&
        candidate.priceVnd <= context.budgetVnd
      ) {
        score += 1;
        reasons.push("BUDGET_MATCH");
      }
      const reasonCodes = reasons.filter(
        (reason): reason is RecommendationResult["reasonCodes"][number] =>
          ["CATEGORY_MATCH", "OCCASION_MATCH", "BUDGET_MATCH"].includes(reason),
      );
      return {
        product: candidate,
        score,
        reasons,
        reasonCodes,
        evidenceCodes: [
          "PUBLIC_ACTIVE_PRODUCT",
          "SEMANTIC_AVAILABILITY",
        ] as const,
        availability: candidate.availability,
        source: "CONTENT" as const,
      };
    })
    .sort(
      (left, right) =>
        right.score - left.score ||
        left.product.slug.localeCompare(right.product.slug),
    )
    .slice(0, Math.max(0, Math.min(context.limit, 20)))
    .map(
      ({
        product,
        score,
        reasons,
        reasonCodes,
        evidenceCodes,
        availability,
        source,
      }) => ({
        product,
        score,
        reasons,
        reasonCodes,
        evidenceCodes,
        availability,
        source,
      }),
    );
}

/** Lifts content results that shoppers also bought with the anchor product. */
export function boostCoPurchased(
  results: ReadonlyArray<RecommendationResult>,
  boughtTogether: ReadonlySet<string>,
): RecommendationResult[] {
  // Array sort is stable, so ties keep the content order.
  return results
    .map((result) =>
      boughtTogether.has(result.product.id)
        ? { ...result, score: result.score + 5, source: "HYBRID" as const }
        : result,
    )
    .sort((left, right) => right.score - left.score);
}
