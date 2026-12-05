# FARTA Current Release Matrix

**Snapshot:** 2026-12-05 17:00 local
**Repository SHA:** `a1ebaa4197a244b9741f233e7e27bb71e0807108`
**Scope:** exact-HEAD local evidence only; no provider, deployment, DNS or production claim is inferred.

## Local gates

| Gate                          | Status                | Evidence                                                                                                                          | Owner / next action                                                                             |
| ----------------------------- | --------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Frozen dependency install     | PASS                  | `pnpm install --frozen-lockfile` — exit 0                                                                                         | Engineering / repeat in CI                                                                      |
| Prettier format check         | FAIL (metadata scope) | `pnpm format:check` — exit 1; 7 untracked planning/session files are unformatted; no product source named                         | Engineering / exclude generated planning/session artifacts or format only tracked product files |
| ESLint                        | PASS                  | `pnpm lint` — exit 0                                                                                                              | Engineering                                                                                     |
| TypeScript                    | PASS                  | `pnpm typecheck` — all workspace checks passed                                                                                    | Engineering                                                                                     |
| Workspace tests               | PASS                  | `pnpm test` — 5 admin files/14 tests, 31 API files/175 tests, 15 storefront files/51 tests                                        | Engineering                                                                                     |
| Build                         | BLOCKED               | `pnpm build` compiled API/admin/storefront, then Next.js stopped with `SecurityFatalError` for a known vulnerable Next.js version | Engineering / upgrade Next.js in a separate approved change                                     |
| Production dependency audit   | FAIL                  | `pnpm audit:prod` — 20 vulnerabilities: 12 moderate, 7 high, 1 critical                                                           | Engineering / patch dependency ranges and rerun                                                 |
| API E2E with Docker           | NOT RUN               | No external infrastructure evidence captured in this snapshot                                                                     | Engineering / run `pnpm infra:up && pnpm test:e2e && pnpm infra:down`                           |
| Browser/device release checks | NOT RUN               | No current exact-HEAD browser evidence                                                                                            | QA / run supported Playwright projects                                                          |

## AI/RAG gates

| Gate                         | Status        | Evidence                                                          | Boundary                              |
| ---------------------------- | ------------- | ----------------------------------------------------------------- | ------------------------------------- |
| AI service formatting/lint   | PASS          | `uv run ruff format --check .` and `uv run ruff check .` — exit 0 | Provider-free                         |
| AI service tests             | PASS          | `uv run pytest -q` — 150 passed                                   | Provider calls 0                      |
| Product Advisor evaluator    | PASS          | 62/62; route/tool accuracy 1.0; provider calls 0                  | Offline deterministic evaluation only |
| Knowledge evaluator          | PASS          | 15/15; route/source/query accuracy 1.0; provider calls 0          | Offline deterministic evaluation only |
| Provider-on staging canary   | NOT VALIDATED | No current provider account, budget, or callback evidence         | Provider remains disabled             |
| Semantic Atlas Vector Search | NOT VALIDATED | No Atlas index/profile/latency/cost/recovery evidence             | Production RAG remains gated          |

## Staging and production evidence

| Area                    | Status        | Missing evidence                                                              |
| ----------------------- | ------------- | ----------------------------------------------------------------------------- |
| Staging exact SHA/flags | NOT VALIDATED | Current deployed SHA and effective flags from deployment control plane        |
| SePay Test mode         | NOT VALIDATED | Real Test-mode account, public HTTPS callback and authentic delivered webhook |
| Email/recovery          | NOT VALIDATED | Provider, sender/domain, mailbox delivery and retry evidence                  |
| OAuth                   | NOT VALIDATED | Provider credentials, callback domains and ID-token verification evidence     |
| Monitoring/alerts       | NOT VALIDATED | Alert sink, owner, receipt and SLO evidence                                   |
| MongoDB backup/restore  | NOT VALIDATED | Restore rehearsal with measured RPO/RTO                                       |
| Redis recovery          | NOT VALIDATED | Recovery rehearsal with measured RPO/RTO                                      |
| Production release      | BLOCKED       | Build/security audit plus high external gates remain open                     |

## Decision

This is a **local staging candidate**, not a production-ready release. Payment, AI provider and semantic RAG flags stay fail-closed. Historical Phase 5/6 reports remain historical evidence and are not current deployment proof.
