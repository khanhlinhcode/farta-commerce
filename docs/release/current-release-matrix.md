# FARTA Current Release Matrix

**Snapshot:** 2026-12-06
**Code SHA:** `cbb66114bd90bc330cef8d3ad659fcc311ba01d7` (later commits change documentation only)
**Scope:** local evidence only. No provider, deployment, DNS or production claim is inferred.

| Level             | Status                                                                    |
| ----------------- | ------------------------------------------------------------------------- |
| CODE PASS         | Yes, with the exceptions listed below                                     |
| LOCAL VERIFIED    | Yes, on throwaway MongoDB 7.0.14 and Redis 7.4.5 (not the compose images) |
| STAGING VALIDATED | No                                                                        |
| EXTERNAL          | NOT VALIDATED                                                             |
| PRODUCTION        | BLOCKED                                                                   |

## Local gates

| Gate                         | Status                 | Evidence                                                                                                                                                                                  |
| ---------------------------- | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frozen install               | PASS                   | `pnpm install --frozen-lockfile`                                                                                                                                                          |
| Format                       | PASS for tracked files | `pnpm format:check` still names untracked session folders                                                                                                                                 |
| Lint, typecheck              | PASS                   | `pnpm lint`, `pnpm typecheck`                                                                                                                                                             |
| Unit and component tests     | PASS                   | admin 22/22, API 240/240, storefront 63/63                                                                                                                                                |
| API E2E                      | PASS                   | 74/74                                                                                                                                                                                     |
| Build                        | PASS                   | `pnpm build`                                                                                                                                                                              |
| Dependency audit             | 2 moderate             | `minimatch` through lint tooling; no high or critical                                                                                                                                     |
| AI service                   | PASS                   | ruff clean; pytest 204/204                                                                                                                                                                |
| Advisor evaluation           | PASS                   | routes 62/62, tools 45/45, refusals without tool calls 12/12, products from evidence 23/23, prices from evidence 8/8                                                                      |
| Knowledge routing evaluation | PASS                   | 15/15                                                                                                                                                                                     |
| Local retrieval evaluation   | PASS                   | 12 cases, provider calls 0                                                                                                                                                                |
| Recommendation evaluation    | PASS                   | sellable 1347/1347, unique 324/324, inside constraints 1347/1347 (synthetic catalog)                                                                                                      |
| Browser                      | PARTIAL                | Chromium build 1228 instead of the pinned 1248: 21 passed, 1 skipped (live provider), 1 failed (`reducedMotion` duration reported as `1e-05s`). Firefox, WebKit, visual snapshots not run |
| CI on this SHA               | NOT RUN                | Branch is not pushed                                                                                                                                                                      |

## External gates

| Area                                                            | Status        | Missing evidence                                       |
| --------------------------------------------------------------- | ------------- | ------------------------------------------------------ |
| Staging exact SHA and flags                                     | NOT VALIDATED | Deployment control plane record                        |
| Alternate (Cloudflare) endpoints                                | NOT VALIDATED | Header, origin, `noindex` and data isolation inventory |
| Provider-on advisor                                             | NOT VALIDATED | Approved campaign, budget, grounding, latency          |
| Atlas Vector Search                                             | NOT VALIDATED | Index, latency, recall, cost, recovery                 |
| SePay Test mode                                                 | NOT VALIDATED | Delivered callback over public HTTPS                   |
| Email, OAuth                                                    | NOT VALIDATED | Provider credentials and delivery evidence             |
| Monitoring, backup/restore, Redis recovery, rollback            | NOT VALIDATED | Owner, receipt, RPO/RTO, rehearsal                     |
| Screen reader, device, capacity, privacy and retention approval | NOT VALIDATED | Owner sign-off                                         |

## Decision

A local staging candidate, not a production release. Payment, provider and semantic retrieval
flags stay fail-closed. Next owner action: push for CI, then work through the
[staging checklist](../operations/staging-readiness-checklist.md).

Review of this branch was a self-review by its author; no independent reviewer ran.
