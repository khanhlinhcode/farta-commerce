import {
  ATLAS_VECTOR_PROFILE,
  atlasVectorIndexDefinition,
  atlasVectorIndexFingerprint,
} from "../rag/vector/atlas-vector-candidate.source";

// Preview only. Creating the index is an external change that an operator makes
// after approval; see docs/ai/atlas-vector-search-runbook.md.
process.stdout.write(
  `${JSON.stringify(
    {
      mode: "preview",
      collection: "rag_knowledge_chunks",
      name: ATLAS_VECTOR_PROFILE.indexName,
      type: "vectorSearch",
      definition: atlasVectorIndexDefinition(),
      profile: ATLAS_VECTOR_PROFILE,
      fingerprint: atlasVectorIndexFingerprint(),
    },
    null,
    2,
  )}\n`,
);
