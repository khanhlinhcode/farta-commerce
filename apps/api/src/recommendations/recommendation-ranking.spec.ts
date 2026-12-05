import { describe, expect, it } from "vitest";

import {
  boostCoPurchased,
  rankRecommendations,
} from "./recommendation-ranking";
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
        product({
          id: "p-2",
          slug: "unavailable",
          availability: "OUT_OF_STOCK",
        }),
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
      expect.arrayContaining([
        "CATEGORY_MATCH",
        "OCCASION_MATCH",
        "QUERY_MATCH",
      ]),
    );
  });
});

describe("boostCoPurchased", () => {
  const result = (id: string, score: number) => ({
    product: {
      id,
      slug: id,
      name: id,
      shortDescription: null,
      imageUrl: null,
      priceVnd: 1,
      maxPriceVnd: 1,
      availability: "IN_STOCK" as const,
      variants: [],
    },
    score,
    reasons: [],
    reasonCodes: [],
    evidenceCodes: [],
    availability: "IN_STOCK" as const,
    source: "CONTENT" as const,
  });

  it("lifts products bought together and marks them hybrid", () => {
    const ranked = boostCoPurchased(
      [result("a", 4), result("b", 4)],
      new Set(["b"]),
    );

    expect(ranked.map((r) => [r.product.id, r.source])).toEqual([
      ["b", "HYBRID"],
      ["a", "CONTENT"],
    ]);
  });

  it("keeps the content order when there is not enough behavior", () => {
    const content = [result("a", 4), result("b", 4)];

    expect(boostCoPurchased(content, new Set())).toEqual(content);
  });
});
