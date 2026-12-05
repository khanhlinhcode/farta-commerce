# AI evaluation results — <date>

Commit: `<git describe --always --dirty>` (do not record a `-dirty` run as release evidence)

Report each metric as numerator/denominator. Offline, provider and Atlas results are separate
sections and are never merged. Write `NOT MEASURED` where a run did not happen.

## 1. Offline (provider off, zero provider calls)

| Command                                             | Dataset                       | Profile                       |
| --------------------------------------------------- | ----------------------------- | ----------------------------- |
| `uv run python -m app.evaluation.agent_eval`        | vietnamese_product_advisor v1 | provider-off-deterministic    |
| `uv run python -m app.evaluation.knowledge_eval`    | knowledge v1                  | provider-off-routing          |
| `pnpm --filter @farta/api rag:evaluate:local`       | farta-rag-eval-v1             | local deterministic retrieval |
| `pnpm --filter @farta/api recommendations:evaluate` | synthetic-catalog-v1          | content-rules-local           |

Hard gates: refusals call no tool; tool failures fail closed; every product and price comes from
tool evidence; citation correctness 100%; no mutation tool; sellable, unique and
inside-constraint suggestions 100%; provider calls 0.

Public visibility of candidates and the category/budget query filters are enforced by the
catalog query and covered by the API tests, not by the recommendation evaluator.

## 2. Provider (approved staging only)

Schema-valid rate, grounded rate, p50/p95 latency, input/output tokens, provider error
distribution, independent request-budget count: `NOT MEASURED`.

## 3. Atlas Vector Search (approved staging only)

Index name, fingerprint, recall/precision@k, latency: `NOT MEASURED`.
