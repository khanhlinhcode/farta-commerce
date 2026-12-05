import { describe, expect, it, vi } from "vitest";

import { InventoryService } from "./inventory.service";

const variantId = "000000000000000000000002";
const actor = { userId: "000000000000000000000001", requestId: "request-1" };

function setup() {
  const legacy = {
    variantId,
    quantityDelta: 5,
    reason: "restock",
    actorId: actor.userId,
    requestFingerprint: null,
  };
  const service = new InventoryService(
    {} as never,
    {} as never,
    { findOne: vi.fn().mockResolvedValue(legacy) } as never,
    {} as never,
    {} as never,
  );
  vi.spyOn(service, "get").mockResolvedValue("snapshot" as never);
  return service;
}

describe("adjustment replay of rows written without a fingerprint", () => {
  it("returns the current snapshot for the same adjustment", async () => {
    await expect(
      setup().adjust(variantId, 5, " restock ", "key-1", actor),
    ).resolves.toBe("snapshot");
  });

  it.each([
    [6, "restock"],
    [5, "damaged"],
  ])("rejects a reused key with delta %i reason %s", async (delta, reason) => {
    await expect(
      setup().adjust(variantId, delta, reason, "key-1", actor),
    ).rejects.toMatchObject({
      response: { code: "IDEMPOTENCY_KEY_REUSED" },
    });
  });
});
