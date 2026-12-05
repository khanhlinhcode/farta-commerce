# FARTA Current Release Matrix

**Snapshot:** 2026-12-06
**Code SHA:** `39e6d1502c5ae3c90514353d0e1e113bd609c08e` (later commits change documentation and `.env.example` comments only)
**Scope:** local evidence only. No provider, deployment, DNS or production claim is inferred.

| Level             | Status                                                                      |
| ----------------- | --------------------------------------------------------------------------- |
| CODE PASS         | Yes, with the exceptions listed below                                       |
| LOCAL VERIFIED    | Static, unit and offline evaluations; E2E and browser not rerun on this SHA |
| STAGING VALIDATED | No                                                                          |
| EXTERNAL          | NOT VALIDATED                                                               |
| PRODUCTION        | BLOCKED                                                                     |

## Local gates

| Gate                         | Status                 | Evidence                                                                                                                                                                                  |
| ---------------------------- | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frozen install               | PASS                   | `pnpm install --frozen-lockfile`                                                                                                                                                          |
| Format                       | PASS for tracked files | `pnpm format:check` still names untracked session folders                                                                                                                                 |
| Lint, typecheck              | PASS                   | `pnpm lint`, `pnpm typecheck`                                                                                                                                                             |
| Unit and component tests     | PASS                   | admin 23/23, API 249/249, storefront 63/63                                                                                                                                                |
| API E2E                      | NOT RUN on this SHA    | 74/74 on `cbb6611`; owed to CI                                                                                                                                                            |
| Build                        | PASS                   | `pnpm build`                                                                                                                                                                              |
| Dependency audit             | 2 moderate             | `minimatch` through lint tooling; no high or critical                                                                                                                                     |
| AI service                   | PASS                   | ruff clean; pytest 212/212                                                                                                                                                                |
| Advisor evaluation           | PASS                   | routes 62/62, tools 45/45, refusals without tool calls 12/12, products from evidence 23/23, prices from evidence 8/8                                                                      |
| Knowledge routing evaluation | PASS                   | 15/15                                                                                                                                                                                     |
| Local retrieval evaluation   | PASS                   | 12 cases, provider calls 0                                                                                                                                                                |
| Recommendation evaluation    | PASS                   | sellable 1347/1347, unique 324/324, inside constraints 1347/1347 (synthetic catalog)                                                                                                      |
| Browser                      | PARTIAL (`cbb6611`)    | Chromium build 1228 instead of the pinned 1248: 21 passed, 1 skipped (live provider), 1 failed (`reducedMotion` duration reported as `1e-05s`). Firefox, WebKit, visual snapshots not run |
| CI on this SHA               | See the pull request   | CI runs on the pull request                                                                                                                                                               |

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

## Staging as observed

2026-12-05 20:13 UTC, serving the `a1ebaa4` baseline, before this branch was pushed:

- `api-staging.fartacommerce.me/api/v1/health/live` and `/health/ready` return **503**.
- `staging.fartacommerce.me` and `admin-staging.fartacommerce.me` return 200.
- The cause is unknown: the local Northflank token is rejected (401), so logs were not read.

## Review

Independent read-only reviewers covered `a1ebaa4..cbb6611` in slices; each stopped at its context
budget, so coverage is partial (not covered: chat focus handling, `ai-tools.service.ts` queries,
Atlas script and specs). Their findings were checked and the confirmed ones fixed. The fix commits
themselves were verified by tests, not independently reviewed.

Left as they are, for an owner to decide:

- `SEPAY_PRODUCTION_APPROVED=true` enables production SePay. It defaults to off and `main` has no
  gate at all; removing it would make production enablement a code change.
- A provider error returns an explicit `AI_PROVIDER_*` reply, not a deterministic answer (except a
  completed catalog search). The spec does not require one.
- One stale product or citation fails the whole chat reply, as the spec requires.
- Product page requests the outfit before related products (up to 5 s extra if it hangs).

## Decision

A staging candidate, not a production release. Payment, provider and semantic retrieval flags stay
fail-closed. Next: CI on the pull request, restore the staging API, then merge, deploy in the order
API, AI, web and work through the [staging checklist](../operations/staging-readiness-checklist.md).
