# Rollback runbook

Record who, when, which SHA and what was observed. A rollback that has not been rehearsed is not
rollback evidence.

| Problem                                 | First action                                         | Check                                                                           |
| --------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------- |
| Advisor wrong, ungrounded or unsafe     | `AI_ENABLED=false` (hard off)                        | Chat shows unavailable; commerce unaffected                                     |
| Provider cost, latency or schema errors | `AI_GEMINI_ENABLED=false`, `AI_GROQ_ENABLED=false`   | AI `/health/ready` reports `deterministic`; answers continue from tool evidence |
| Retrieval or citation errors            | `AI_RAG_ENABLED=false`                               | Policy questions are not answered from corpus                                   |
| Payment callbacks                       | `SEPAY_ENABLED=false`, `SEPAY_DEPOSIT_MODE=DISABLED` | COD checkout works; reconcile pending payments by hand                          |
| Bad release                             | Redeploy the previous recorded SHA                   | Health endpoints, then smoke list                                               |

Switching providers off does **not** disable the advisor: it answers deterministically. Use
`AI_ENABLED=false` to stop it.

## Order

Roll back storefront/admin first, then the AI service, then the API.

## Data compatibility when going back

- Carts marked `EXPIRED` stay expired; older code ignores them.
- New optional fields (occasion, material, cut style, normalized colour, media rights, inventory
  request fingerprint) are additive, but older code with strict schemas may reject documents that
  carry them. Rehearse against a staging copy before relying on a code-only rollback.
- The `order_item_product_time` index can stay.
