# Staging readiness checklist

Fill one copy per candidate. A box is ticked only with an evidence record
([template](external-evidence-template.md)) for the exact SHA. Unticked means `NOT VALIDATED`.

## Deploy order (mandatory)

1. API (`farta-api`), then indexes (below), then health.
2. AI service (`farta-ai`).
3. Storefront and admin.

The new admin sends fields the previous API rejects (`forbidNonWhitelisted`), and the new AI
service calls tool routes the previous API does not have. Roll back in the reverse order.

## Existing data

- [ ] No stored RAG chunk has a `canonicalPath` with `?`, `#`, `%` or non-ASCII characters
      (the new gateway rejects such a citation and the whole chat reply fails).
- [ ] Media without recorded rights **stays publicly visible**. An operator records rights
      (re-running the staging sample seed does it for its own assets) before production.

## Build and configuration

- [ ] Candidate SHA and deployed build SHA match.
- [ ] Effective flags recorded from the deployment control plane (not from this repository).
- [ ] HTTPS, exact `TRUST_PROXY_HOPS`, secure cookies, CSP, `noindex`.
- [ ] Alternate hostnames (preview, `workers.dev`) have identical headers, origin policy,
      `noindex` and data isolation.
- [ ] `pnpm --filter @farta/api indexes:staging` preview reviewed and applied **before traffic**
      (includes `order_item_product_time`).

## Health

- [ ] API `/api/v1/health/live` and `/api/v1/health/ready` (MongoDB and Redis).
- [ ] AI `/health/live`; `/health/ready` reports the expected `mode`
      (`disabled`, `deterministic` or `provider`). `disabled` is not an active advisor.
- [ ] AI API docs and OpenAPI are not served outside development.

## Commerce and advisor smoke

- [ ] Catalog has outfit metadata (occasion, material, cut style, canonical colour) and licensed
      media for at least a top, a bottom and one other slot.
- [ ] Chat: search, anchored look, budget look, availability, refusal of order/private requests.
- [ ] Cart, COD checkout, order lookup, cart expiry.

## Gated features (stay off unless separately approved)

- [ ] RAG: preview/apply fingerprints and approved sources.
- [ ] Atlas profile: see [runbook](../ai/atlas-vector-search-runbook.md).
- [ ] Provider prose: owner, budget, timeout, metering, rollback owner.
- [ ] SePay Test mode: delivered, signed webhook over public HTTPS
      ([runbook](sepay-staging-runbook.md)).
- [ ] Email delivery to a real mailbox, if recovery is enabled.

## Operations

- [ ] Alert received by a named owner against a written SLO.
- [ ] MongoDB backup restored with measured RPO/RTO.
- [ ] Redis recovery rehearsed.
- [ ] [Rollback](rollback-runbook.md) rehearsed.
- [ ] Browser, device and screen-reader results on supported engines.
- [ ] Capacity, privacy and retention approval (conversations, co-purchase signal).
