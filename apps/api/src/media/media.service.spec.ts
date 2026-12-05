import { afterEach, describe, expect, it, vi } from "vitest";

import { MediaService } from "./media.service";

const userId = "000000000000000000000001";
const rights = {
  sourceUrl: "https://unsplash.com/photos/sample",
  provider: "UNSPLASH" as const,
  creator: "Creator",
  license: "Unsplash License",
  attributionUrl: "https://unsplash.com/@creator",
  hotlinkAllowed: false,
  downloadAllowed: true,
  reviewer: "FARTA",
};
const input = {
  publicId: "farta/catalog/sample",
  secureUrl: "https://res.cloudinary.com/x/image/upload/v1/sample.jpg",
  resourceType: "image" as const,
  format: "jpg",
  width: 800,
  height: 1000,
  bytes: 1234,
  originalFilename: "sample.jpg",
  altText: "Sample",
  rights,
};

function setup(overrides: Record<string, unknown>) {
  vi.stubEnv("ALLOW_STAGING_SAMPLE_SEED", "ONE_TIME_STAGING_SAMPLE_V1");
  const existing = {
    ...input,
    rights: undefined as typeof rights | undefined,
    id: "asset-1",
    createdBy: userId,
    archivedAt: null,
    createdAt: new Date(0),
    save: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
  const audit = { record: vi.fn().mockResolvedValue(undefined) };
  const service = new MediaService(
    {} as never,
    { findOne: vi.fn().mockResolvedValue(existing) } as never,
    {} as never,
    audit as never,
    { get: () => "staging" } as never,
  );
  const run = () =>
    service.registerTrustedStagingSample(input, {
      userId,
      requestId: "request-1",
    } as never);
  return { existing, audit, run };
}

describe("trusted staging media seeded before rights existed", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("records the rights once on an otherwise identical asset", async () => {
    const { existing, audit, run } = setup({});
    await run();
    expect(existing.rights).toEqual(rights);
    expect(existing.save).toHaveBeenCalledOnce();
    expect(audit.record).toHaveBeenCalledOnce();
  });

  it("still refuses an asset that differs", async () => {
    const { existing, run } = setup({ bytes: 1 });
    await expect(run()).rejects.toThrow("collision");
    expect(existing.save).not.toHaveBeenCalled();
  });

  it("never replaces recorded rights", async () => {
    const { existing, run } = setup({
      rights: { ...rights, license: "Other" },
    });
    await expect(run()).rejects.toThrow("collision");
    expect(existing.save).not.toHaveBeenCalled();
  });
});
