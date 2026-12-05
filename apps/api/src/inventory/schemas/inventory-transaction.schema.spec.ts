import { model } from "mongoose";
import { describe, expect, it } from "vitest";

import { InventoryTransactionSchema } from "./inventory-transaction.schema";

const Transaction = model(
  "InventoryTransactionSpec",
  InventoryTransactionSchema,
);
const fields = {
  variantId: "000000000000000000000001",
  quantityDelta: 1,
  reason: "Order movement",
  requestId: "request-1",
  idempotencyKey: "key-1",
  onHandAfter: 1,
  reservedAfter: 0,
};

describe("inventory transaction fingerprint", () => {
  it.each(["RESERVE", "RELEASE", "SALE"])(
    "records a %s movement without a request fingerprint",
    (type) => {
      expect(
        new Transaction({ ...fields, type }).validateSync(),
      ).toBeUndefined();
    },
  );

  it("requires a full fingerprint for adjustments", () => {
    const adjustment = { ...fields, type: "ADJUSTMENT" };
    expect(
      new Transaction(adjustment).validateSync()?.errors.requestFingerprint,
    ).toBeDefined();
    expect(
      new Transaction({
        ...adjustment,
        requestFingerprint: "a".repeat(64),
      }).validateSync(),
    ).toBeUndefined();
  });
});
