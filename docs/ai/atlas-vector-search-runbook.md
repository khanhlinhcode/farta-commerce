# Atlas Vector Search profile `atlas-vector-v1`

Status: **NOT VALIDATED**. No Atlas index has been created and no query has run against Atlas.

## What is in the code

- `AI_RAG_RETRIEVAL_PROFILE=atlas-vector-v1` selects `AtlasVectorCandidateSource`. The default
  stays `deterministic-local`.
- Every query pre-filters tenant, audience `PUBLIC`, status `ACTIVE`, locale, source type, index
  and embedding identity; returned rows are checked again.
- A mismatched embedding or index version fails with `RAG_ATLAS_PROFILE_MISMATCH`. Search errors
  propagate; there is no silent switch to another profile.
- Staging validation currently accepts only `staging-ngram-v1` when RAG is enabled, and RAG is
  rejected in production. Allowing this profile there is a separate reviewed change.
- The profile reuses the 256-dimension character n-gram embedding. It is not semantic; a
  multilingual model would be a new profile version with a full re-embed and a new index.

## Preview the index definition

```bash
pnpm --filter @farta/api build
node apps/api/dist/scripts/atlas-rag-index.js
```

It prints the index name, collection, definition and fingerprint. It changes nothing.

## Activation (operator, after written approval)

1. Record the commit SHA, owner, target cluster and rollback owner.
2. Create the previewed index on `rag_knowledge_chunks` in an isolated staging database and
   record the fingerprint with the approval.
3. Rebuild the staging index so chunks carry the pinned embedding identity.
4. Land the reviewed environment-gate change, then set the profile in staging only.
5. Run the evaluation template's Atlas section; keep its numbers separate from local runs.

## Rollback

Set `AI_RAG_ENABLED=false` (or restore `AI_RAG_RETRIEVAL_PROFILE=staging-ngram-v1`) and
redeploy. The index can stay; nothing else reads it.
