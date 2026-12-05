# FARTA Release Gates

## Gate policy

A gate is `PASS` only when the command or external evidence was run against the candidate SHA and the result is recorded. Historical reports, local fixtures and source inspection do not satisfy staging or production gates.

| Gate                  | Required evidence                                                         | Current status                                                                       |
| --------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Source quality        | Format, lint, typecheck, tests                                            | Lint/typecheck/tests pass; format is blocked by untracked planning/session artifacts |
| Build                 | All workspace builds complete without security fatal errors               | Blocked by Next.js security fatal; upgrade required                                  |
| Dependency security   | `pnpm audit:prod` at configured threshold                                 | Failed: 20 vulnerabilities, including high/critical findings                         |
| Commerce correctness  | API E2E for ownership, expiry, collision, replay, amount and concurrency  | Not validated on this snapshot                                                       |
| Browser/accessibility | Supported viewport and keyboard checks on exact SHA                       | Not validated on this snapshot                                                       |
| AI offline            | AI tests/evaluations with zero provider calls                             | Pass: 150 tests, 62/62 Product Advisor, 15/15 knowledge                              |
| Payment staging       | SePay Test-mode callback delivered over public HTTPS                      | Not validated; keep online paths fail-closed                                         |
| AI staging            | Approved provider campaign, budget, grounding and rollback evidence       | Not validated; provider remains off                                                  |
| Semantic RAG          | Approved Atlas profile/index/corpus/filter/latency/cost/recovery evidence | Not validated; production RAG remains off                                            |
| Operations            | Alert receipt, backup/restore, Redis recovery, rollback and owner         | Not validated                                                                        |

## Promotion rule

Promotion stops at the first missing or failing gate. Engineering may prepare code, fixtures, tests and runbooks. Only the relevant owner may approve provider credentials, external callbacks, DNS, monitoring, backup/restore, paid AI traffic or production activation.

## Rollback rule

If a future pilot violates schema, grounding, citation, latency, budget or dependency gates, disable the provider/profile flag, restart the unchanged candidate and verify the provider-disabled error. Do not claim rollback evidence until the action is actually rehearsed and recorded.
