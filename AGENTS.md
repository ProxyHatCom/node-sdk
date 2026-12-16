# AGENTS.md: using the ProxyHat Node SDK

Package `proxyhat`, API `https://api.proxyhat.com/v1`, auth is a Bearer API key (`new ProxyHat({ apiKey })`).

Rules that prevent the usual mistakes:

- **Traffic is integer bytes.** 1 GB = 10^9 bytes (`gb(5)`), never 1024^3, never strings like "5GB".
- **`traffic_limit: 0` means cut off**, not unlimited. To give a sub-user traffic, set a positive byte count.
- **A city needs a region.** `buildProxyUsername/buildConnectionUrl` throw `ConnectionConfigError` if `city` is set without `region`. Codes are used verbatim (lowercase, no spaces: `los_angeles`); get them from `locations.regions()` / `locations.cities()`.
- **The SDK never adds a `filter-*` token itself.** Omit `filter` and the gateway default applies.
- **Proxy URLs**: HTTP `gate.proxyhat.com:8080`, SOCKS5 `socks5h://gate.proxyhat.com:1080`. Sticky sessions: `sticky: "30m"` (60s..24h); `norotate: true` cannot have a TTL. One `sid` saturates at roughly 5 parallel tunnels, so use a unique `sid` per client.
- **POST is never retried** on 5xx or network errors (so payments and orders are not duplicated). `429` is retried on any method. Check the result of a failed POST (`payments.check`, `reseller.orders.list`) before repeating it. Rate limit: 120 requests/min.
- **Reseller `orders.create` and `proxies.renew` require `idempotency_key`.** Generate one per logical operation and reuse it on retry.
- **`payments.create` needs `gate`.** Business failures throw `ProxyHatError` with `.code` (`ISP_DISCONTINUED`, `TRAFFIC_PURCHASE_BLOCKED`, `CARD_CAP_EXCEEDED`, ...).
- **2FA**: a 403 with `error.requires_2fa === true` means resend with `twofa_code`. A wrong code is a 422.
- **Which token**: the account API key (Profile, API keys) for everything in this SDK. Sub-user `proxy_username`/`proxy_password` are gateway credentials, not API tokens.
- `sub_user_groups.get` and `proxy_presets.get` list and filter client-side (no show route).
- `connections` supports `list`, `get` and `revoke`. Reuse a descriptor's `connection_id` with `proxy_tests.create` or pass descriptor options directly. Tests use sub-user traffic (30 tests/min). Read results with `proxy_tests.get(operation_id)`.
- Analytics periods are presets (1..4 or "24h"/"7d"/"30d"/"90d"), no custom dates.
- Never log API keys or proxy passwords. Do not call the real API in tests; mock `fetch`.

Dev commands: `npm run lint`, `npm test`, `npm run build`. `tests/contract.test.ts` fails if an SDK method hits a route that is not in `tests/fixtures/api-routes.json`.
