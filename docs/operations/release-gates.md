# FARTA Release Gates

## Gate policy

A gate is `PASS` only when the command or external evidence was run against the candidate SHA and the result is recorded. Historical reports, local fixtures and source inspection do not satisfy staging or production gates.

| Gate                  | Required evidence                                                         | Current status                                                          |
| --------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Source quality        | Format, lint, typecheck, tests                                            | Pass locally (format fails only on untracked session folders)           |
| Build                 | All workspace builds complete without security fatal errors               | Pass locally                                                            |
| Dependency security   | `pnpm audit:prod` at configured threshold                                 | 2 moderate (lint tooling); no high or critical                          |
| Commerce correctness  | API E2E for ownership, expiry, collision, replay, amount and concurrency  | Pass on local throwaway MongoDB/Redis; not run on the CI service images |
| Browser/accessibility | Supported viewport and keyboard checks on exact SHA                       | Chromium only, older local build; see release matrix                    |
| AI offline            | AI tests/evaluations with zero provider calls                             | Pass; see release matrix                                                |
| Payment staging       | SePay Test-mode callback delivered over public HTTPS                      | Not validated; keep online paths fail-closed                            |
| AI staging            | Approved provider campaign, budget, grounding and rollback evidence       | Not validated; provider remains off                                     |
| Semantic RAG          | Approved Atlas profile/index/corpus/filter/latency/cost/recovery evidence | Not validated; production RAG remains off                               |
| Operations            | Alert receipt, backup/restore, Redis recovery, rollback and owner         | Not validated                                                           |

## Promotion rule

Promotion stops at the first missing or failing gate. Engineering may prepare code, fixtures, tests and runbooks. Only the relevant owner may approve provider credentials, external callbacks, DNS, monitoring, backup/restore, paid AI traffic or production activation.

## Rollback rule

If a future pilot violates schema, grounding, citation, latency, budget or dependency gates, follow the [rollback runbook](rollback-runbook.md): switching providers off leaves deterministic answers; `AI_ENABLED=false` stops the advisor. Do not claim rollback evidence until the action is actually rehearsed and recorded.
