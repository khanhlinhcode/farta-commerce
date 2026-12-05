# FARTA Environment Matrix

This document classifies configuration keys without copying secrets or runtime values. Effective deployed values must be verified in the deployment secret manager; this repository contains templates only.

| Class                            | Keys / pattern                                                                                                                                                   | Local default               | Rule                                                                                                      |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- | --------------------------------------------------------------------------------------------------------- |
| Public build-time                | `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_INDEXABLE`, `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `VITE_API_BASE_URL`, `VITE_APP_ENV`                                        | localhost / false / blank   | May reach browser bundles; never place credentials here.                                                  |
| Private runtime                  | `APP_ENV`, `PORT`, origins, `TRUST_PROXY_HOPS`, `MONGODB_URI`, `REDIS_URL`, cart/checkout/payment limits and TTLs                                                | development/local endpoints | Inject through runtime configuration; production must use managed services and explicit validation.       |
| Secret                           | `JWT_*_SECRET`, `CSRF_SECRET`, `CART_CREDENTIAL_SECRET`, `ORDER_LOOKUP_SECRET`, `AI_*_SECRET`, `SEPAY_WEBHOOK_SECRET`, OAuth private keys, Cloudinary API secret | placeholders or blank       | Generate independently; keep in ignored local env or a secret manager; never commit or expose to clients. |
| Provider / external prerequisite | `SEPAY_*`, `GOOGLE_*`, `APPLE_*`, Cloudinary credentials, AI provider keys/models, alerting, backup and deployment controls                                      | disabled/blank              | Code may be staging-ready, but activation requires real provider evidence and explicit owner approval.    |

## Fail-closed defaults

- `AI_ENABLED=false`, `AI_GEMINI_ENABLED=false`, `AI_GROQ_ENABLED=false`, `AI_RAG_ENABLED=false`.
- `AI_FALLBACK_ENABLED=false` and `AI_PROVIDER_BUDGET_ENABLED=false` until an approved campaign has an independent budget meter.
- `SEPAY_ENABLED=false`, `SEPAY_DEPOSIT_MODE=DISABLED`.
- `NEXT_PUBLIC_INDEXABLE=false` for staging.
- OAuth keys remain blank and UI paths remain explicit unavailable until callback and verification evidence exists.

## AI advisor modes

| Flags                                        | Behaviour                                                                                                                                                                          |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AI_ENABLED=false`                           | Advisor hard off.                                                                                                                                                                  |
| `AI_ENABLED=true`, both provider flags false | Deterministic Vietnamese answers from tool evidence; zero provider calls.                                                                                                          |
| One provider enabled                         | Model-written prose, validated against current tool evidence; bounded by `AI_LLM_TIMEOUT_SECONDS`, `AI_REQUEST_TIMEOUT_SECONDS` and, for pilots, the `AI_PROVIDER_BUDGET_*` meter. |

Provider mode needs a named owner, budget, metering (`ai.provider.*` events carry token and
duration fields) and a rollback owner before it is enabled. `AI_RAG_RETRIEVAL_PROFILE` is
`deterministic-local` by default; `atlas-vector-v1` is not validated.

## Validation rule

A deployment is not considered configured because a key is present. Record key presence, validation result, owner, environment, effective SHA and evidence link separately. Never record secret values. Any external prerequisite without evidence remains `NOT VALIDATED` in the release matrix.
