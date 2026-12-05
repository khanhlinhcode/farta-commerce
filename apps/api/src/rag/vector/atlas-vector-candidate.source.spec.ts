import { describe, expect, it, vi } from "vitest";

import {
  ATLAS_VECTOR_PROFILE,
  AtlasVectorCandidateSource,
  atlasVectorIndexFingerprint,
} from "./atlas-vector-candidate.source";

const query = {
  tenantId: "farta",
  locale: "vi" as const,
  sourceTypes: ["PRODUCT" as const],
  indexVersion: ATLAS_VECTOR_PROFILE.indexVersion,
  embeddingModel: ATLAS_VECTOR_PROFILE.embeddingModel,
  embeddingVersion: ATLAS_VECTOR_PROFILE.embeddingVersion,
  embeddingDimensions: ATLAS_VECTOR_PROFILE.dimensions,
  maxCandidates: 500,
};
const vector = Array.from({ length: ATLAS_VECTOR_PROFILE.dimensions }, () => 0);
const chunk = (overrides = {}) => ({
  tenantId: "farta",
  audience: "PUBLIC",
  status: "ACTIVE",
  locale: "vi",
  sourceType: "PRODUCT",
  indexVersion: ATLAS_VECTOR_PROFILE.indexVersion,
  chunkId: "ragchunk_ok",
  ...overrides,
});
const source = (rows: unknown[]) => {
  const aggregate = vi.fn().mockResolvedValue(rows);
  return {
    aggregate,
    source: new AtlasVectorCandidateSource({ aggregate } as never),
  };
};

describe("AtlasVectorCandidateSource", () => {
  it("prefilters by every isolation field and bounds the search", async () => {
    const { aggregate, source: atlas } = source([chunk()]);

    await atlas.listCandidates(query, vector);

    const stage = aggregate.mock.calls[0]?.[0][0].$vectorSearch;
    expect(stage).toMatchObject({
      index: ATLAS_VECTOR_PROFILE.indexName,
      path: "embedding",
      limit: 200,
      numCandidates: 2000,
      filter: {
        tenantId: "farta",
        audience: "PUBLIC",
        status: "ACTIVE",
        locale: "vi",
        sourceType: { $in: ["PRODUCT"] },
        indexVersion: ATLAS_VECTOR_PROFILE.indexVersion,
      },
    });
  });

  it("drops stale, tombstoned or foreign rows the index might still hold", async () => {
    const { source: atlas } = source([
      chunk(),
      chunk({ status: "TOMBSTONED", chunkId: "a" }),
      chunk({ tenantId: "other", chunkId: "b" }),
      chunk({ locale: "en", chunkId: "c" }),
      chunk({ indexVersion: "old", chunkId: "d" }),
    ]);

    const result = await atlas.listCandidates(query, vector);

    expect(result.map((row) => row.chunkId)).toEqual(["ragchunk_ok"]);
  });

  it("refuses an embedding that does not match the pinned profile", async () => {
    const { aggregate, source: atlas } = source([]);

    await expect(
      atlas.listCandidates({ ...query, embeddingDimensions: 32 }, vector),
    ).rejects.toThrow("RAG_ATLAS_PROFILE_MISMATCH");
    await expect(atlas.listCandidates(query, [1, 2])).rejects.toThrow(
      "RAG_ATLAS_PROFILE_MISMATCH",
    );
    expect(aggregate).not.toHaveBeenCalled();
  });

  it("fingerprints the index definition deterministically", () => {
    expect(atlasVectorIndexFingerprint()).toMatch(/^[a-f0-9]{64}$/);
    expect(atlasVectorIndexFingerprint()).toBe(atlasVectorIndexFingerprint());
  });
});
