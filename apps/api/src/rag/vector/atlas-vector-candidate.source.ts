import { Injectable } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { createHash } from "node:crypto";
import type { Model, PipelineStage } from "mongoose";

import {
  RAG_INDEX_VERSION,
  RAG_STAGING_NGRAM_EMBEDDING_DIMENSIONS,
  RAG_STAGING_NGRAM_EMBEDDING_MODEL,
  RAG_STAGING_NGRAM_EMBEDDING_VERSION,
} from "../rag.constants";
import type { RagCandidateSource } from "../retrieval/rag-candidate.source";
import type {
  RagRetrievalCandidate,
  RagRetrievalCandidateQuery,
} from "../retrieval/rag-retrieval.types";
import {
  KnowledgeChunk,
  type KnowledgeChunkDocument,
} from "../schemas/knowledge-chunk.schema";

/**
 * The embedding a chunk was written with and the index that searches it. Any
 * change here is a new profile and needs a re-embed and a new index.
 */
export const ATLAS_VECTOR_PROFILE = {
  name: "atlas-vector-v1",
  indexName: "rag_chunks_atlas_vector_v1",
  indexVersion: RAG_INDEX_VERSION,
  embeddingModel: RAG_STAGING_NGRAM_EMBEDDING_MODEL,
  embeddingVersion: RAG_STAGING_NGRAM_EMBEDDING_VERSION,
  dimensions: RAG_STAGING_NGRAM_EMBEDDING_DIMENSIONS,
} as const;

const FILTER_FIELDS = [
  "tenantId",
  "audience",
  "status",
  "locale",
  "sourceType",
  "indexVersion",
  "embeddingModel",
  "embeddingVersion",
  "embeddingDimensions",
  "metadata.categoryIds",
  "metadata.tags",
] as const;

export const atlasVectorIndexDefinition = () => ({
  fields: [
    {
      type: "vector",
      path: "embedding",
      numDimensions: ATLAS_VECTOR_PROFILE.dimensions,
      similarity: "cosine",
    },
    ...FILTER_FIELDS.map((path) => ({ type: "filter", path })),
  ],
});

export const atlasVectorIndexFingerprint = (): string =>
  createHash("sha256")
    .update(
      JSON.stringify({
        profile: ATLAS_VECTOR_PROFILE,
        definition: atlasVectorIndexDefinition(),
      }),
    )
    .digest("hex");

const MAX_LIMIT = 200;

/** Requires an Atlas deployment with the index above; it is never created here. */
@Injectable()
export class AtlasVectorCandidateSource implements RagCandidateSource {
  constructor(
    @InjectModel(KnowledgeChunk.name)
    private readonly chunks: Model<KnowledgeChunkDocument>,
  ) {}

  async listCandidates(
    query: RagRetrievalCandidateQuery,
    queryEmbedding: readonly number[],
  ): Promise<RagRetrievalCandidate[]> {
    if (
      query.indexVersion !== ATLAS_VECTOR_PROFILE.indexVersion ||
      query.embeddingModel !== ATLAS_VECTOR_PROFILE.embeddingModel ||
      query.embeddingVersion !== ATLAS_VECTOR_PROFILE.embeddingVersion ||
      query.embeddingDimensions !== ATLAS_VECTOR_PROFILE.dimensions ||
      queryEmbedding.length !== ATLAS_VECTOR_PROFILE.dimensions
    ) {
      throw new Error("RAG_ATLAS_PROFILE_MISMATCH");
    }
    const limit = Math.max(1, Math.min(query.maxCandidates, MAX_LIMIT));
    const filter = {
      tenantId: query.tenantId,
      audience: "PUBLIC",
      status: "ACTIVE",
      locale: query.locale,
      sourceType: { $in: [...query.sourceTypes] },
      indexVersion: query.indexVersion,
      embeddingModel: query.embeddingModel,
      embeddingVersion: query.embeddingVersion,
      embeddingDimensions: query.embeddingDimensions,
      ...(query.categoryIds?.length
        ? { "metadata.categoryIds": { $in: [...query.categoryIds] } }
        : {}),
      ...(query.tags?.length
        ? { "metadata.tags": { $in: [...query.tags] } }
        : {}),
    };
    // Search errors propagate: there is no silent fallback to another profile.
    const rows = await this.chunks.aggregate<
      RagRetrievalCandidate & {
        tenantId: string;
        audience: string;
        status: string;
      }
    >([
      {
        $vectorSearch: {
          index: ATLAS_VECTOR_PROFILE.indexName,
          path: "embedding",
          queryVector: [...queryEmbedding],
          numCandidates: limit * 10,
          limit,
          filter,
        },
      } as unknown as PipelineStage,
      { $project: { _id: 0 } },
    ]);
    // A search index lags its collection, so re-check isolation on every row.
    return rows.filter(
      (row) =>
        row.tenantId === query.tenantId &&
        row.audience === "PUBLIC" &&
        row.status === "ACTIVE" &&
        row.locale === query.locale &&
        row.indexVersion === query.indexVersion &&
        query.sourceTypes.includes(row.sourceType),
    );
  }
}
