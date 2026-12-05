import { model } from "mongoose";
import { describe, expect, it } from "vitest";

import { ProductVariantSchema } from "./product-variant.schema";

const Variant = model("ProductVariantSpec", ProductVariantSchema);
const fields = {
  productId: "000000000000000000000001",
  sku: "SKU-1",
  color: "Black",
  size: "M",
  price: 100_000,
  status: "ACTIVE",
  createdBy: "000000000000000000000002",
  updatedBy: "000000000000000000000002",
};

describe("product variant normalizedColor", () => {
  it("is required for a new variant", () => {
    const error = new Variant(fields).validateSync();
    expect(error?.errors.normalizedColor).toBeDefined();
  });

  it("is not required to save a variant created before the field existed", () => {
    const legacy = Variant.hydrate({
      _id: "000000000000000000000003",
      ...fields,
    });
    legacy.price = 120_000;
    expect(legacy.validateSync()?.errors.normalizedColor).toBeUndefined();
  });
});
