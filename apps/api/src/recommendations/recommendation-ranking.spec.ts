import { describe, expect, it } from "vitest";

import { rankRecommendations } from "./recommendation-ranking";
import type { RecommendationCandidate } from "./recommendation.types";

const product = (
  overrides: Partial<RecommendationCandidate> = {},
): RecommendationCandidate => ({
  id: "p-1",
  slug: "linen-shirt",
  name: "Linen Shirt",
  shortDescription: null,
  imageUrl: null,
  priceVnd: 500_000,
  maxPriceVnd: 500_000,
  availability: "IN_STOCK",
  variants: [],
  category: "tops",
  tags: ["linen", "casual"],
  normalizedColor: "white",
  occasion: "casual",
  material: "linen",
  cutStyle: "regular",
  ...overrides,
});

describe("rankRecommendations", () => {
  it("filters unavailable products, removes duplicates, and ranks compatible content deterministically", () => {
    const result = rankRecommendations(
      {
        category: "tops",
        occasion: "casual",
        query: "linen",
        budgetVnd: 700_000,
        limit: 3,
        mode: "RELATED",
      },
      [
        product({ id: "p-2", slug: "unavailable", availability: "OUT_OF_STOCK" }),
        product({ id: "p-1" }),
        product({ id: "p-1" }),
        product({
          id: "p-3",
          slug: "plain-shirt",
          name: "Plain Shirt",
          tags: ["casual"],
          normalizedColor: "black",
          material: "cotton",
        }),
      ],
    );

    expect(result.map(({ product }) => product.id)).toEqual(["p-1", "p-3"]);
    expect(result[0]?.source).toBe("CONTENT");
    expect(result[0]?.reasons).toEqual(
      expect.arrayContaining(["CATEGORY_MATCH", "OCCASION_MATCH", "QUERY_MATCH"]),
    );
  });

  it("returns an explicit incomplete metadata result for complete-look mode", () => {
    const result = rankRecommendations(
      { mode: "COMPLETE_LOOK", limit: 4 },
      [product({ occasion: null, material: null, cutStyle: null })],
    );

    expect(result).toEqual([]);
  });
});
