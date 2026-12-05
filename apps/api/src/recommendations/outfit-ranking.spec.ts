import { describe, expect, it } from "vitest";

import { composeOutfit, outfitSlot } from "./outfit-ranking";
import type { RecommendationCandidate } from "./recommendation.types";

const item = (
  slug: string,
  category: string,
  overrides: Partial<RecommendationCandidate> = {},
): RecommendationCandidate => ({
  id: slug,
  slug,
  name: slug,
  shortDescription: null,
  imageUrl: null,
  priceVnd: 500_000,
  maxPriceVnd: 500_000,
  availability: "IN_STOCK",
  variants: [],
  category,
  tags: [],
  colors: ["black"],
  occasion: "work",
  material: "cotton",
  cutStyle: "regular",
  ...overrides,
});

const tee = item("tee", "ao-thun");
const trousers = item("trousers", "quan-tay");
const blazer = item("blazer", "ao-khoac");
const shoes = item("shoes", "giay");
const dress = item("dress", "dam");

const slugs = (result: ReturnType<typeof composeOutfit>) =>
  result.map(({ product }) => product.slug);

describe("outfitSlot", () => {
  it.each([
    ["ao-thun", "TOP"],
    ["ao-khoac", "OUTERWEAR"],
    ["quan-jeans", "BOTTOM"],
    ["chan-vay", "BOTTOM"],
    ["dev-farta-dam", "DRESS"],
    ["giay", "SHOES"],
    ["phu-kien", "ACCESSORY"],
    ["thoi-trang", null],
  ])("maps category %s to %s", (category, slot) => {
    expect(outfitSlot({ category, name: "FARTA" })).toBe(slot);
  });

  it("falls back to the Vietnamese product name", () => {
    expect(
      outfitSlot({ category: "thoi-trang", name: "Chân váy xếp ly" }),
    ).toBe("BOTTOM");
  });
});

describe("composeOutfit", () => {
  it("complements the anchor with one item per other slot", () => {
    const result = composeOutfit({ anchor: tee, limit: 6 }, [
      tee,
      item("second-tee", "ao-thun"),
      dress,
      trousers,
      item("second-trousers", "quan-tay", { priceVnd: 900_000 }),
      blazer,
      shoes,
    ]);

    expect(slugs(result)).toEqual(["trousers", "blazer", "shoes"]);
    expect(result.map(({ slot }) => slot)).toEqual([
      "BOTTOM",
      "OUTERWEAR",
      "SHOES",
    ]);
    expect(result[0]?.reasonCodes).toEqual(
      expect.arrayContaining(["OCCASION_MATCH", "PALETTE_MATCH", "AVAILABLE"]),
    );
    expect(result[0]?.evidenceCodes).toContain("COMPATIBILITY_METADATA");
  });

  it("excludes unsellable and incomplete-metadata items without dropping the look", () => {
    const result = composeOutfit({ anchor: tee, limit: 6 }, [
      item("sold-out", "quan-tay", { availability: "OUT_OF_STOCK" }),
      item("no-metadata", "giay", { material: null }),
      blazer,
    ]);

    expect(slugs(result)).toEqual(["blazer"]);
  });

  it("rejects a clash between two non-neutral colors", () => {
    const red = item("red-tee", "ao-thun", { colors: ["red"] });
    const result = composeOutfit({ anchor: red, limit: 6 }, [
      item("green-trousers", "quan-tay", { colors: ["green"] }),
      item("white-trousers", "quan-tay", {
        colors: ["white"],
        priceVnd: 700_000,
      }),
    ]);

    expect(slugs(result)).toEqual(["white-trousers"]);
  });

  it("keeps the added items inside the total budget", () => {
    const result = composeOutfit(
      { anchor: tee, budgetVnd: 1_000_000, limit: 6 },
      [trousers, blazer, shoes],
    );

    expect(slugs(result)).toEqual(["trousers", "blazer"]);
    expect(result[0]?.reasonCodes).toContain("BUDGET_MATCH");
  });

  it("honours the requested occasion, palette, material and slot", () => {
    const party = item("party-shoes", "giay", {
      occasion: "party",
      colors: ["red"],
      material: "leather",
    });

    expect(
      slugs(
        composeOutfit(
          {
            occasion: "party",
            palette: ["red"],
            compatibleMaterials: ["leather"],
            requiredSlots: ["shoes"],
            limit: 6,
          },
          [shoes, party, trousers],
        ),
      ),
    ).toEqual(["party-shoes"]);
  });

  it("builds a look without an anchor, using a dress when a top or bottom is missing", () => {
    expect(
      slugs(composeOutfit({ limit: 6 }, [tee, trousers, dress, shoes])),
    ).toEqual(["tee", "trousers", "shoes"]);
    expect(slugs(composeOutfit({ limit: 6 }, [tee, dress, shoes]))).toEqual([
      "dress",
      "shoes",
    ]);
  });

  it("returns nothing when no candidate has outfit metadata", () => {
    expect(
      composeOutfit({ limit: 4 }, [
        item("bare", "quan-tay", { occasion: null, cutStyle: null }),
      ]),
    ).toEqual([]);
  });
});
