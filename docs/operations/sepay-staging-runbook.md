# SePay staging runbook

## Scope and safety

This runbook enables the SePay payment boundary only in a staging environment. It does not authorize production enablement, provider credentials in source control, or a production deployment. Keep `SEPAY_ENABLED=false` until the staging gate is approved.

Local signed fixtures exercise application verification and persistence, but do not prove delivery from SePay. Provider delivery requires a public HTTPS callback and a Test-mode SePay account.

## Required secret-manager keys

Inject these keys from the staging secret manager; do not put values in `.env.example`, Git, tickets, screenshots, or chat:

- `SEPAY_ENABLED=true` (staging only; production enablement requires separate explicit approval)
- `SEPAY_BANK_NAME` — SePay's gateway short name, as sent in the webhook `gateway` field and
  accepted by VietQR (for example `MBBank`). Casing and spaces are ignored when matching.
- `SEPAY_ACCOUNT_NUMBER` — exact receiving account number, 6–34 digits
- `SEPAY_ACCOUNT_HOLDER` — exact account holder display value
- `SEPAY_WEBHOOK_SECRET` — random secret with at least 32 characters
- `SEPAY_WEBHOOK_TOLERANCE_SECONDS` — normally `300`; keep within the validated 30–900 second range
- `SEPAY_DEPOSIT_MODE` and its matching `SEPAY_DEPOSIT_FIXED_VND` or `SEPAY_DEPOSIT_BASIS_POINTS`, if deposits are part of the staging test

The staging deployment must also provide the normal API, MongoDB, Redis, JWT, CSRF, and order-lookup configuration. `API_ORIGIN` and the deployed origins must be HTTPS.

## Test-mode account and callback

1. Create or select a SePay Test-mode receiving account owned by the staging operator.
2. Copy the bank name, account number, and account holder exactly into the staging secret manager. Do not normalize values manually after recording them.
   The payment reference is the order code without dashes. Set the SePay dashboard payment-code
   pattern to match it; the former `SEPAY_PAYMENT_CODE_PREFIX` setting no longer exists.
3. Configure the provider callback to the public HTTPS endpoint `POST https://<staging-api-host>/api/v1/webhooks/sepay`.
4. Ensure the callback forwards the raw JSON body unchanged and preserves `x-sepay-signature` and `x-sepay-timestamp`.
5. Confirm the staging API has synchronized indexes before testing. The unique provider event index is required for replay and concurrent-delivery safety.

## Safe event fixture procedure

Use a freshly generated event ID and a payment reference returned by the staging API. Sign the exact UTF-8 JSON bytes as `sha256=<hex HMAC-SHA256(secret, timestamp + "." + rawBody)>`, using a current Unix timestamp. Send only to staging, never to production. Start with an unknown reference to verify reconciliation handling, then use a known test order and exact amount.

Record the raw fixture hash, event ID, reference, timestamp, configured bank/account suffix, response status/code, and resulting payment/order/event states. Never record the webhook secret or full account number.

Expected outcomes:

- valid signature and current timestamp: accepted; exactly one state transition
- invalid signature, malformed timestamp, or expired timestamp: HTTP 401; no webhook event persistence
- repeated event ID with the same payload hash: HTTP 200 and no second transition
- repeated event ID with a different payload hash: HTTP 409; replay mismatch counter and audit evidence
- unknown reference, bank/account/amount/currency mismatch, or expired reservation: explicit conflict/reconciliation outcome; never confirm the order
- COD order: no SePay webhook is required or accepted as a payment path

## Verification checklist

- [ ] Staging callback returns HTTP 200 for a valid Test-mode delivery.
- [ ] `payment_webhook_events` contains one row per provider event ID.
- [ ] `payloadHash` is retained privately; only `safeSummary` is used in operator evidence.
- [ ] Payment transition, reservation confirmation, order confirmation, and notification events commit in one transaction.
- [ ] Concurrent identical deliveries leave one event row and one provider transaction ID.
- [ ] Replay mismatch increments `replayMismatchCount` and creates the expected audit evidence.
- [ ] Unknown or mismatched events remain conflicts and do not confirm an order.
- [ ] No production credentials, provider calls, or production flags were introduced by the staging change.

## Rollback

Set `SEPAY_ENABLED=false` in the staging secret manager, restart or roll back the staging API, and verify checkout advertises COD only. Do not delete payment or webhook evidence. Preserve event IDs, safe summaries, outcome codes, request IDs, and timestamps for reconciliation. If a provider-side callback must be disabled, disable the staging callback in SePay Test mode as a separate operator action.

## Evidence fields

Capture:

- deployment/build identifier and environment (`staging`)
- callback URL hostname (not credentials)
- event ID and payload hash
- event timestamp and API request ID
- reference and amount
- bank name and account suffix only
- HTTP status and application code
- webhook event status/outcome code
- payment, order, and reservation statuses before/after
- replay mismatch count when applicable
- rollback timestamp and resulting `SEPAY_ENABLED` value
