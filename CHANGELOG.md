# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.4.0] - 2026-12-16

### Added
- `proxy_descriptors.create` returns `connection_id` and `connection_expires_at` and accepts a saved ID with an optional protocol override.
- `connections` (`list`, `get`, `revoke`) and `proxy_tests` (`create`, `get`) with `ProxyConnection`, `ProxyTestInput` and `ProxyTestOperation` types.
- `GoneError` for HTTP 410 when using a revoked or expired connection.

## [0.3.1] - 2026-12-16

### Fixed
- `ProxyPresetData.form` and `location` were typed as arrays, so the only payload TypeScript accepted (`[]`) was rejected by the API with 422. They are now objects: the new `ProxyPresetForm` and `ProxyPresetLocation` types list the keys the API requires.

## [0.3.0] - 2026-12-16

Aligns the SDK with the real public API (`https://api.proxyhat.com/v1`). Every SDK call is now checked against the API route list by a contract test. **This release has breaking changes.**

### Added
- `TimeoutError`, `PaymentCheck`, `PaymentCheckTraffic` exports. `payhot` is a valid `PaymentGate`.
- `profile.create_api_key({ abilities })`; `APIKey` carries `abilities`, `expires_at`, `last_used_at`. `locations.isps` and `zipcodes` accept `region__code` / `city__code`.
- Path parameters are URL-encoded; `""`, `.` and `..` are rejected, so an id like `../api-keys/1` cannot reach another route.
- A `Retry-After` over 60 s is not waited out: `RateLimitError` (with `retryAfter`) is thrown at once.
- The release workflow runs only for `vX.Y.Z` tags that match `package.json`; `workflow_dispatch` is gone.

- `isp_proxies` (`list`, `history`, `get`, `update_notes`, `test`), `isp_store` (`catalog`, `tariff_request`), `isp_subscriptions.cancel`, `subscription` (`cancel`, `billing_portal`), `plans.get_isp`, `payments.geo`, `tools` (`ip_info`, `proxy_check`).
- Full `reseller` resource: `apply`, `account`, `ledger`, `catalog`, `topups`, `orders` (with `Idempotency-Key`), `proxies`, `webhook`.
- `payments.create` supports all real fields (`gate`, `quantity`, `auto_renew`, `use_credit`, `renew_proxy_id`, `attribution`, `device_id`, ...).
- `proxy_descriptors.create` supports `location.isp`, `connection_type`, `ipv4_only`, `norotate`, `ttl_seconds`, `filter`.
- Connection helper: `isp`, `type: "mobile"`, `ipv4`, `sid`, `ttl`, `norotate`; `ConnectionConfigError` (city without region and other invalid input).
- `gb()`, `mb()`, `toGb()` unit helpers (1 GB = 10^9 bytes).
- Error fields `code` (payment business errors) and `requires_2fa`; `ForbiddenError` alias of `PermissionError`.
- Retries: 429 on any method (honours `Retry-After`), 502/503/504 and network errors on GET/PUT/DELETE only, `retries` option (default 2, `0` disables).
- `AGENTS.md`, `examples/`, route contract test, Node 18/20/22 CI matrix.

### Changed

- **Breaking:** `Payment` is the real list row: `type`, `amount`, `currency` are gone; money fields are "$x.xx" strings and `amount_traffic` is a number (GB). In `PaymentDetails` the crypto fields (`pay_address`, `crypto_amount`, `crypto`) are optional. `payments.check()` returns the new `PaymentCheck` (its `traffic` is the account balance, not what this payment credited).
- **Breaking:** `connectionUrl({ subUser })` validates the chosen sub-user and throws a `ProxyHatError` naming the reason (suspended, provisioning, not active, cut off, exhausted); it used to return a URL for any sub-user it found.
- **Breaking:** a request timeout throws `TimeoutError` (a `ProxyHatError`) instead of a raw `AbortError`.
- **Breaking:** traffic fields are integer bytes (`traffic_limit` was a string like "5GB"); `0` means cut off.
- **Breaking:** `payments.create` requires `gate` (no implicit default) and no longer forces a cryptocurrency.
- **Breaking:** analytics take `period` presets (1..4 or "24h"/"7d"/"30d"/"90d"); custom start/end dates never existed in the API.
- **Breaking:** region/city/isp codes are used verbatim and validated (no more slugifying); `city` without `region` throws.
- **Breaking:** SOCKS URLs use `socks5h://`; `sub_users.reset_usage` returns `SubUser[]`; `bulk_move_to_group` sends `sub_user_group_id`.
- `connectionUrl()` skips cut-off (`traffic_limit` 0), suspended, non-active and provisioning sub-users.
- Sub-user get/update/delete/reset use the real routes (`/sub-users/{uuid}`, uuid also in the body).
- `User-Agent` is `proxyhat-node/<package version>` injected at build time.
- `release.yml` uses npm trusted publishing (OIDC, no `NPM_TOKEN`); the duplicate `publish` job in `ci.yml` is removed.

### Removed

- **Breaking:** `two_factor`, `email`, `auth.supported_providers`, `auth.social_accounts`, `auth.disconnect_social`, and `auth.oauth_redirect`: they are dashboard-only and never worked against `api.proxyhat.com`. `is_traffic_limited` is no longer accepted by `sub_users.create`/`update` (it is still read from `SubUser`).

### Fixed

- Wrong paths and bodies for sub-users, analytics, payments and groups found in the API audit.

## [0.2.2] - 2026-07-14

### Changed

- README: added a "recommended proxies" callout (tested end-to-end with ProxyHat).

## [0.2.1] - 2026-07-14

### Fixed

- `User-Agent` header now reports the correct package version (`proxyhat-node/0.2.1`) instead of a stale `0.1.0` string.

## [0.2.0] - 2026-07-13

### Added

- **Proxy connection helpers** — turn an API key or sub-user credentials into a ready proxy URL:
  - `client.connectionUrl(opts)` — picks an active sub-user and builds the gateway URL
  - `buildConnectionUrl()` / `buildProxyUsername()` — offline gateway URL/username builder (Web Crypto, environment-agnostic)
  - `client.proxy_descriptors.create()` — server-built connection descriptor (`POST /v1/proxy-descriptors`)
- `SubUser.proxy_password` and `SubUser.suspended_at` fields
- npm publish workflow (release-triggered, with provenance)

## [0.1.0] - 2026-02-14

### Added

- Initial release of the ProxyHat Node.js/TypeScript SDK
- Full coverage of ProxyHat API v1 endpoints
- TypeScript interfaces for all API responses
- Comprehensive error handling with typed exceptions
- Pagination support for location endpoints
- Dual output: ESM and CJS builds
