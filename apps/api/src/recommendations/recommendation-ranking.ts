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
      (!context.occasion || normalize(candidate.occasion) === normalize(context.occasion)) &&
      (context.requiredSlots ?? []).every((slot) =>
        (candidate.tags ?? []).some((tag) => normalize(tag) === normalize(slot)),
      ) &&
      (context.palette ?? []).every((color) =>
        normalize(candidate.normalizedColor) === normalize(color) ||
        (candidate.tags ?? []).some((tag) => normalize(tag) === normalize(color)),
      ) &&
      (context.compatibleStyles ?? []).every((style) =>
        normalize(candidate.cutStyle) === normalize(style) ||
        (candidate.tags ?? []).some((tag) => normalize(tag) === normalize(style)),
      ) &&
      (context.compatibleMaterials ?? []).every((material) =>
        normalize(candidate.material) === normalize(material) ||
        (candidate.tags ?? []).some((tag) => normalize(tag) === normalize(material)),
      )
    ) {
      unique.set(candidate.id, candidate);
    }
  }

  if (
    context.mode === "COMPLETE_LOOK" &&
    candidates.some(
      (candidate) =>
        !candidate.occasion || !candidate.material || !candidate.cutStyle,
    )
  ) {
    return [];
  }

  return [...unique.values()]
    .filter((candidate) =>
      context.mode !== "COMPLETE_LOOK" ||
      Boolean(candidate.occasion && candidate.material && candidate.cutStyle),
    )
    .map((candidate) => {
      const reasons: string[] = [];
      let score = 0;
      if (context.category && normalize(candidate.category) === normalize(context.category)) {
        score += 4;
        reasons.push("CATEGORY_MATCH");
      }
      if (context.occasion && normalize(candidate.occasion) === normalize(context.occasion)) {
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
      if (context.budgetVnd !== undefined && candidate.priceVnd <= context.budgetVnd) {
        score += 1;
        reasons.push("BUDGET_MATCH");
      }
      const reasonCodes = reasons.filter((reason): reason is RecommendationResult["reasonCodes"][number] =>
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
        right.score - left.score || left.product.slug.localeCompare(right.product.slug),
    )
    .slice(0, Math.max(0, Math.min(context.limit, 20)))
    .map(({ product, score, reasons, reasonCodes, evidenceCodes, availability, source }) => ({
      product,
      score,
      reasons,
      reasonCodes,
      evidenceCodes,
      availability,
      source,
    }));
}
