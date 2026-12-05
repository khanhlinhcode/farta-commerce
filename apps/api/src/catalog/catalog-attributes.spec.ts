import "reflect-metadata";

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { describe, expect, it } from "vitest";

import { CreateProductDto } from "../products/dto/product.dto";
import { CreateVariantDto } from "../variants/dto/variant.dto";
import {
  CATALOG_CUT_STYLES,
  CATALOG_MATERIALS,
  CATALOG_OCCASIONS,
  CATALOG_NORMALIZED_COLORS,
  normalizeCatalogColor,
  isGovernedMediaRightsRecord,
} from "./catalog-attributes";

describe("canonical catalog attributes", () => {
  it("accepts required sellable attributes while optional outfit fields are missing", async () => {
    const productErrors = await validate(
      plainToInstance(CreateProductDto, {
        name: "Essential Tee",
        categoryIds: ["507f1f77bcf86cd799439011"],
        tags: ["essential"],
      }),
    );
    const variantErrors = await validate(
      plainToInstance(CreateVariantDto, {
        sku: "TEE-BLK-M",
        color: "Đen",
        normalizedColor: "black",
        size: "M",
        price: 399000,
      }),
    );

    expect(productErrors).toHaveLength(0);
    expect(variantErrors).toHaveLength(0);
    expect(normalizeCatalogColor("Đen")).toBe("black");
    expect(CATALOG_OCCASIONS).toContain("casual");
    expect(CATALOG_MATERIALS).toContain("cotton");
    expect(CATALOG_CUT_STYLES).toContain("regular");
  });

  it("rejects unknown optional outfit and normalized color values", async () => {
    const productErrors = await validate(
      plainToInstance(CreateProductDto, {
        name: "Unsafe Attribute",
        categoryIds: ["507f1f77bcf86cd799439011"],
        tags: ["essential"],
        occasion: "party-anywhere",
        material: "unverified-fabric",
        cutStyle: "admin-only",
      }),
    );
    const variantErrors = await validate(
      plainToInstance(CreateVariantDto, {
        sku: "TEE-BAD-M",
        color: "Unknown",
        normalizedColor: "secret-color",
        size: "M",
        price: 399000,
      }),
    );

    expect(productErrors.map((error) => error.property)).toEqual(
      expect.arrayContaining(["occasion", "material", "cutStyle"]),
    );
    expect(variantErrors.map((error) => error.property)).toContain(
      "normalizedColor",
    );
    expect(CATALOG_NORMALIZED_COLORS).not.toContain("secret-color");
  });

  it("requires a canonical normalized color for a variant", async () => {
    const errors = await validate(
      plainToInstance(CreateVariantDto, {
        sku: "TEE-NONE-M",
        color: "Unknown",
        size: "M",
        price: 399000,
      }),
    );
    expect(errors.map((error) => error.property)).toContain("normalizedColor");
  });

  it("requires rights metadata for every governed fixture record", () => {
    const fixturePath = resolve(
      __dirname,
      "../../../../packages/catalog-fixtures/media-rights.json",
    );
    const fixture = JSON.parse(readFileSync(fixturePath, "utf8")) as {
      records: Array<Record<string, unknown>>;
    };

    expect(fixture.records.length).toBeGreaterThan(0);
    for (const record of fixture.records) {
      expect(record).toMatchObject({
        sourceUrl: expect.any(String),
        provider: expect.any(String),
        creator: expect.any(String),
        license: expect.any(String),
        attributionUrl: expect.any(String),
        hotlinkAllowed: expect.any(Boolean),
        downloadAllowed: expect.any(Boolean),
        reviewer: expect.any(String),
      });
      expect(record).not.toHaveProperty("stakeholderOwnedCampaignPhoto");
      expect(isGovernedMediaRightsRecord(record as never)).toBe(true);
    }
    expect(
      isGovernedMediaRightsRecord({
        sourceUrl: "https://example.com/image.png",
        provider: "UNSPLASH",
        creator: "Unknown",
        license: "Unsplash License",
        attributionUrl: "https://unsplash.com/license",
        hotlinkAllowed: true,
        downloadAllowed: true,
        reviewer: "reviewer",
      }),
    ).toBe(false);
  });
});
