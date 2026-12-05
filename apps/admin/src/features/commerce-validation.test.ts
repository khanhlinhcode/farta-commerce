import { describe, expect, it } from "vitest";

import { bannerSchema } from "./banners/banner-schema";
import { categorySchema } from "./categories/category-schema";
import { inventoryAdjustmentSchema } from "./inventory/inventory-schema";
import { allowedOrderTransitions } from "./orders/order-state";
import { productSchema } from "./products/product-schema";
import {
  productFormNotice,
  toProductFormValues,
} from "./variants/product-detail-page";
import { variantSchema } from "./variants/variant-schema";
import type { Product } from "../lib/api";

describe("Admin commerce form contracts", () => {
  it("uses the same bounded category validation for create and update forms", () => {
    expect(
      categorySchema.safeParse({
        name: "   ",
        status: "ACTIVE",
        parentCategoryId: "",
        sortOrder: 0,
      }).success,
    ).toBe(false);
    expect(
      categorySchema.safeParse({
        name: "Áo nữ",
        status: "ACTIVE",
        parentCategoryId: "",
        sortOrder: 0,
      }).success,
    ).toBe(true);
  });

  it("normalizes missing optional outfit metadata", () => {
    const result = productSchema.safeParse({
      name: "Essential Tee",
      categoryIds: ["category-1"],
      occasion: "",
      material: "",
      cutStyle: "",
      status: "DRAFT",
    });
    expect(result.success).toBe(true);
    expect(result.success && result.data.occasion).toBeUndefined();
    expect(result.success && result.data.material).toBeUndefined();
    expect(result.success && result.data.cutStyle).toBeUndefined();
  });

  it("keeps API catalog contracts bounded", () => {
    const product = productSchema.safeParse({
      name: "Essential Tee",
      categoryIds: ["category-1"],
      occasion: "unknown",
      status: "DRAFT",
    });
    const variant = variantSchema.safeParse({
      sku: "FAR-TEE-BLK-M",
      color: "Black",
      normalizedColor: "unknown",
      size: "M",
      price: 299_000,
      lowStockThreshold: 5,
    });
    expect(product.success).toBe(false);
    expect(variant.success).toBe(false);
  });

  it("accepts valid catalog values and rejects invalid values", () => {
    const valid = productSchema.safeParse({
      name: "Essential Tee",
      categoryIds: ["category-1"],
      occasion: "casual",
      material: "cotton",
      cutStyle: "regular",
      status: "DRAFT",
    });
    expect(valid.success).toBe(true);
    expect(
      productSchema.safeParse({
        name: "Essential Tee",
        categoryIds: ["category-1"],
        occasion: "unknown",
        material: "cotton",
        cutStyle: "regular",
        status: "DRAFT",
      }).success,
    ).toBe(false);
    expect(
      variantSchema.safeParse({
        sku: "FAR-TEE-BLK-M",
        color: "Black",
        normalizedColor: "black",
        size: "M",
        price: 299_000,
        lowStockThreshold: 5,
      }).success,
    ).toBe(true);
    expect(
      variantSchema.safeParse({
        sku: "FAR-TEE-BLK-M",
        color: "Black",
        normalizedColor: "not-a-color",
        size: "M",
        price: 299_000,
        lowStockThreshold: 5,
      }).success,
    ).toBe(false);
  });

  it("guards invalid catalog values before resetting product forms", () => {
    const product: Product = {
      id: "product-1",
      name: "Essential Tee",
      slug: "essential-tee",
      status: "INVALID",
      categoryIds: ["category-1"],
      coverMediaId: null,
      mediaIds: [],
      shortDescription: null,
      description: null,
      occasion: "unknown" as unknown as Product["occasion"],
      material: "cotton",
      cutStyle: "regular",
      recommendationReady: false,
      tags: [],
      seo: { title: null, description: null },
      updatedAt: "2026-12-05T00:00:00.000Z",
    };

    expect(toProductFormValues(product)).toBeNull();
    expect(
      toProductFormValues({ ...product, occasion: "casual", status: "ACTIVE" }),
    ).toMatchObject({ occasion: "casual", status: "ACTIVE" });
  });

  it("explains why an archived or malformed product cannot be edited", () => {
    const stored: Product = {
      id: "product-1",
      name: "Essential Tee",
      slug: "essential-tee",
      status: "ACTIVE",
      categoryIds: ["category-1"],
      coverMediaId: null,
      mediaIds: [],
      shortDescription: null,
      description: null,
      occasion: null,
      material: null,
      cutStyle: null,
      recommendationReady: false,
      tags: [],
      seo: { title: null, description: null },
      updatedAt: "2026-12-05T00:00:00.000Z",
    };

    expect(productFormNotice(stored)).toBeNull();
    expect(productFormNotice({ ...stored, status: "ARCHIVED" })).toContain(
      "lưu trữ",
    );
    expect(productFormNotice({ ...stored, categoryIds: [] })).toContain(
      "định dạng",
    );
  });

  it("requires a product name and category", () => {
    expect(
      productSchema.safeParse({
        name: "Essential Tee",
        categoryIds: [],
        coverMediaId: "",
        status: "DRAFT",
      }).success,
    ).toBe(false);
  });

  it("rejects invalid variant prices and compare prices", () => {
    expect(
      variantSchema.safeParse({
        sku: "FAR-TEE-BLK-M",
        color: "Black",
        size: "M",
        price: 299_000.5,
        lowStockThreshold: 5,
      }).success,
    ).toBe(false);
    expect(
      variantSchema.safeParse({
        sku: "FAR-TEE-BLK-M",
        color: "Black",
        size: "M",
        price: 299_000,
        compareAtPrice: 199_000,
        lowStockThreshold: 5,
      }).success,
    ).toBe(false);
  });

  it("requires an explicit inventory adjustment reason", () => {
    expect(
      inventoryAdjustmentSchema.safeParse({ quantityDelta: 2, reason: "Sai" })
        .success,
    ).toBe(false);
    expect(
      inventoryAdjustmentSchema.safeParse({
        quantityDelta: 2,
        reason: "Nhập bổ sung từ kho chính",
      }).success,
    ).toBe(true);
  });

  it("requires banner title and media", () => {
    expect(
      bannerSchema.safeParse({
        ...validBanner,
        title: "",
        desktopMediaId: "",
      }).success,
    ).toBe(false);
  });

  it("rejects unsafe banner CTA and invalid schedules", () => {
    expect(
      bannerSchema.safeParse({
        ...validBanner,
        ctaTarget: "https://evil.example",
      }).success,
    ).toBe(false);
    expect(
      bannerSchema.safeParse({
        ...validBanner,
        startAt: "2026-10-17T12:00",
        endAt: "2026-10-17T11:00",
      }).success,
    ).toBe(false);
  });

  it("does not offer invalid backward order transitions", () => {
    expect(allowedOrderTransitions("DELIVERED")).toEqual(["COMPLETED"]);
    expect(allowedOrderTransitions("COMPLETED")).toEqual([]);
    expect(allowedOrderTransitions("CANCELLED")).toEqual([]);
  });
});

const validBanner = {
  title: "FARTA Atelier",
  desktopMediaId: "507f1f77bcf86cd799439011",
  position: "home-hero",
  priority: 0,
  status: "DRAFT" as const,
};
