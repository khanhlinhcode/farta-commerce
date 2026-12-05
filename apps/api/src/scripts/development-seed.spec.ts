import { describe, expect, it } from "vitest";

import {
  assertDevelopmentSeedEnvironment,
  assertSeedOwnership,
  parseDevelopmentSeedManifest,
  seedCatalog,
} from "./development-seed";
import { normalizeSku } from "../catalog/catalog.utils";
import { composeOutfit } from "../recommendations/outfit-ranking";
import { assertOwnerBootstrapEnvironment } from "./bootstrap-owner";
import { assertStagingSampleSeedEnvironment } from "./staging-sample-seed";

const asset = (id: string, suffix: string) => ({
  id,
  publicId: `farta/catalog/${suffix}`,
  width: 1200,
  height: 1500,
  altText: "Development fashion asset",
});

const validManifest = JSON.stringify({
  schemaVersion: 1,
  provider: "CLOUDINARY",
  generatedBy: "OpenAI imagegen",
  assets: {
    heroDesktop: asset("000000000000000000000001", "hero-desktop"),
    heroMobile: asset("000000000000000000000002", "hero-mobile"),
    essentialTeeBlack: asset("000000000000000000000003", "tee-black"),
    essentialTeeCream: asset("000000000000000000000004", "tee-cream"),
    atelierDressCream: asset("000000000000000000000005", "dress-cream"),
  },
});

describe("development seed safety", () => {
  it("accepts development only", () => {
    expect(() => assertDevelopmentSeedEnvironment("development")).not.toThrow();
    for (const value of [
      undefined,
      "",
      "test",
      "staging",
      "production",
      "unknown",
    ]) {
      expect(() => assertDevelopmentSeedEnvironment(value)).toThrow(
        /APP_ENV=development/,
      );
    }
  });

  it("accepts a complete finalized-media manifest", () => {
    const manifest = parseDevelopmentSeedManifest(validManifest);
    expect(manifest.assets.heroDesktop.publicId).toBe(
      "farta/catalog/hero-desktop",
    );
  });

  it("rejects malformed or incomplete media manifests", () => {
    expect(() => parseDevelopmentSeedManifest("{}")).toThrow(
      /manifest is invalid/,
    );
    expect(() =>
      parseDevelopmentSeedManifest(
        validManifest.replace(
          "farta/catalog/tee-black",
          "https://example.com/image.png",
        ),
      ),
    ).toThrow(/manifest is invalid/);
  });

  it("refuses records outside the selected actor namespace", () => {
    const owned = {
      _id: { toString: () => "resource-id" },
      createdBy: { toString: () => "owner-id" },
      archivedAt: null,
    };
    expect(() =>
      assertSeedOwnership(owned, "owner-id", "product:test"),
    ).not.toThrow();
    expect(() =>
      assertSeedOwnership(owned, "other-owner", "product:test"),
    ).toThrow(/namespace collision/);
    expect(() =>
      assertSeedOwnership(
        { ...owned, archivedAt: new Date() },
        "owner-id",
        "product:test",
      ),
    ).toThrow(/namespace collision/);
  });

  it("requires explicit one-time gates for staging bootstrap and sample seed", () => {
    expect(() =>
      assertOwnerBootstrapEnvironment("staging", "ONE_TIME_STAGING_OWNER_V1"),
    ).not.toThrow();
    expect(() => assertOwnerBootstrapEnvironment("staging", undefined)).toThrow(
      /explicitly enabled/,
    );
    expect(() =>
      assertOwnerBootstrapEnvironment(
        "production",
        "ONE_TIME_STAGING_OWNER_V1",
      ),
    ).toThrow(/restricted/);

    expect(() =>
      assertStagingSampleSeedEnvironment(
        "staging",
        "ONE_TIME_STAGING_SAMPLE_V1",
      ),
    ).not.toThrow();
    expect(() =>
      assertStagingSampleSeedEnvironment("development", undefined),
    ).toThrow(/APP_ENV=staging/);
    expect(() =>
      assertStagingSampleSeedEnvironment(
        "production",
        "ONE_TIME_STAGING_SAMPLE_V1",
      ),
    ).toThrow(/APP_ENV=staging/);
  });

  const withOutfitAssets = () => {
    const manifest = JSON.parse(validManifest);
    [
      "outfitBottom",
      "outfitOuterwear",
      "outfitShoes",
      "outfitAccessory",
    ].forEach((key, index) => {
      manifest.assets[key] = asset(`00000000000000000000001${index}`, key);
    });
    return JSON.stringify(manifest);
  };

  it("seeds outfit products only when their own images are provided", () => {
    const base = seedCatalog(parseDevelopmentSeedManifest(validManifest));
    expect(base.products).toHaveLength(2);

    const full = seedCatalog(parseDevelopmentSeedManifest(withOutfitAssets()));
    expect(full.products).toHaveLength(6);
    expect(full.categories).toHaveLength(7);
    expect(() =>
      parseDevelopmentSeedManifest(
        withOutfitAssets().replace(
          "farta/catalog/outfitShoes",
          "https://example.com/shoes.png",
        ),
      ),
    ).toThrow(/manifest is invalid/);
  });

  it("provides metadata that composes a complete work look", () => {
    const { products } = seedCatalog(
      parseDevelopmentSeedManifest(withOutfitAssets()),
    );
    const candidates = products.map((product) => ({
      id: product.slug,
      slug: product.slug,
      name: product.name,
      shortDescription: product.shortDescription,
      imageUrl: null,
      priceVnd: product.variants[0]!.price,
      maxPriceVnd: product.variants[0]!.price,
      availability: "IN_STOCK" as const,
      variants: [],
      category: product.categorySlug,
      tags: [],
      colors: product.variants.map((variant) => variant.normalizedColor),
      occasion: product.occasion,
      material: product.material,
      cutStyle: product.cutStyle,
    }));
    const tee = candidates[0]!;

    expect(
      composeOutfit({ anchor: tee, limit: 6 }, candidates).map((r) => r.slot),
    ).toEqual(["BOTTOM", "OUTERWEAR", "SHOES", "ACCESSORY"]);
    expect(
      composeOutfit({ occasion: "work", limit: 6 }, candidates).length,
    ).toBeGreaterThanOrEqual(3);
  });

  it("uses SKUs in their stored form so a rerun finds them", () => {
    const { products } = seedCatalog(
      parseDevelopmentSeedManifest(withOutfitAssets()),
    );
    const skus = products.flatMap((p) => p.variants.map((v) => v.sku));

    expect(skus).toEqual(skus.map((sku) => normalizeSku(sku)));
  });
});
