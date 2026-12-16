# ProxyHat Node.js SDK

The official Node.js/TypeScript SDK for the [ProxyHat](https://proxyhat.com?utm_source=github&utm_medium=readme&utm_campaign=sdk-node&utm_content=hero) residential proxy API (`https://api.proxyhat.com/v1`).

[![CI](https://github.com/ProxyHatCom/node-sdk/actions/workflows/ci.yml/badge.svg)](https://github.com/ProxyHatCom/node-sdk/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/proxyhat)](https://www.npmjs.com/package/proxyhat)
[![Node](https://img.shields.io/node/v/proxyhat)](https://www.npmjs.com/package/proxyhat)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

> [!TIP]
> **Recommended proxies: [ProxyHat](https://proxyhat.com?utm_source=github&utm_medium=readme&utm_campaign=sdk-node&utm_content=callout) residential IPs.** Every feature in this package is tested against the ProxyHat API. It also works with any other proxy, or none.

## Install

```bash
npm install proxyhat
```

Node 18 or newer. No runtime dependencies (native `fetch`). Written in TypeScript, ships ESM, CJS and types.

## Authentication

Create an API key in the ProxyHat dashboard (Profile, API keys) and pass it in:

```ts
import { ProxyHat } from "proxyhat";

const client = new ProxyHat({ apiKey: process.env.PROXYHAT_API_KEY! });
```

Options: `apiKey` (required), `baseUrl` (default `https://api.proxyhat.com/v1`), `timeout` (ms, default 30000), `retries` (default 2, `0` disables), `retryBaseDelayMs` (default 500).

## Quick start

```ts
import { ProxyHat, gb } from "proxyhat";

const client = new ProxyHat({ apiKey: process.env.PROXYHAT_API_KEY! });

// Create a sub-user capped at 5 GB (bytes!) and list all sub-users.
const sub = await client.sub_users.create({
  proxy_password: "Secret12345abc", // 9-40 alphanumeric characters
  traffic_limit: gb(5),
  name: "scraper",
});
for (const u of await client.sub_users.list()) {
  console.log(u.uuid, u.name, u.used_traffic, "/", u.traffic_limit);
}

// A ready-to-use proxy URL (picks a usable sub-user automatically).
const url = await client.connectionUrl({ country: "us", region: "california", city: "los_angeles" });
```

More runnable scripts are in [`examples/`](examples/).

## Units: bytes, and 1 GB = 10^9

Every traffic number is an **integer count of bytes** (`traffic_limit`, `used_traffic`, analytics bandwidth, reseller GB amounts as documented per call). ProxyHat counts gigabytes as 10^9 bytes, not 1024^3. Use the helpers:

```ts
import { gb, mb, toGb } from "proxyhat";
gb(5);          // 5_000_000_000
mb(250);        // 250_000_000
toGb(7_500_000_000); // 7.5
```

`traffic_limit: 0` means the sub-user is **cut off** (no traffic), not unlimited.

## Errors

All errors extend `ProxyHatError` and carry `statusCode`, `errors` (field errors for 422), `code`, `requires_2fa` and the parsed `body`.

| Class | HTTP |
| --- | --- |
| `AuthenticationError` | 401 |
| `PermissionError` (alias `ForbiddenError`) | 403 |
| `NotFoundError` | 404 |
| `GoneError` | 410 (revoked or expired connection) |
| `ValidationError` | 422 (and 400) |
| `RateLimitError` (`retryAfter` seconds) | 429 |
| `TimeoutError` | request exceeded `timeout` |
| `APIError` | 5xx and others |

```ts
import { ProxyHatError } from "proxyhat";

try {
  await client.payments.create({ type: "isp", plan_id: "...", gate: "crypto", cryptocurrency_code: "USDT" });
} catch (e) {
  if (e instanceof ProxyHatError && e.code === "ISP_DISCONTINUED") { /* business error from POST /payments */ }
  if (e instanceof ProxyHatError && e.requires_2fa) { /* retry the call with twofa_code */ }
}
```

## Retries and rate limits

The API allows 120 requests per minute. The client retries automatically:

- `429` on any method, honouring `Retry-After` (a wait over 60 s is not retried; `RateLimitError` is thrown).
- `502/503/504` and connection errors **only** on `GET`, `PUT` and `DELETE`. `POST` is never retried on a server or network error, so a payment or order cannot be duplicated.
- Up to 2 retries by default (`retries` option, `0` disables), exponential backoff capped at 8 seconds.

## Building proxy URLs

`connectionUrl()` (picks an active sub-user for you) and the offline `buildConnectionUrl()` build gateway URLs. Host `gate.proxyhat.com`, HTTP on port 8080, SOCKS5 on port 1080 (`socks5h://`, so DNS resolves at the gateway).

```ts
import { buildConnectionUrl } from "proxyhat";

buildConnectionUrl({
  username: sub.proxy_username,
  password: "Secret12345abc",
  country: "us",       // ISO code or "any" (default)
  region: "california", // verbatim code from locations.regions()
  city: "los_angeles", // REQUIRES region, otherwise a ConnectionConfigError is thrown
  isp: "comcast",
  type: "mobile",
  ipv4: true,
  sticky: "30m",       // sid + ttl; or { sid, ttl }, or norotate: true
  filter: "high",      // high | high-speed-fast | medium | medium-speed-fast | none
  protocol: "socks5",  // default "http"
});
```

Codes are used verbatim (country lowercase). The SDK never adds a `filter-*` token on its own: when `filter` is omitted (or `"none"`), the gateway default applies. The server-side `proxy_descriptors.create` endpoint has its own default. Sticky TTLs are 60s..24h written like `30m`, `12h`, `1h1m`, `1m30s`. `norotate` cannot be combined with a TTL.

## Saved connections and proxy tests

`proxy_descriptors.create` returns a `connection_id` and `connection_expires_at`. Reuse the ID for 30 days after last use. You can pass it to `proxy_tests.create` or test the same descriptor options directly. Each new test uses the sub-user's traffic.

```ts
const { connection_id } = await client.proxy_descriptors.create({
  sub_user_uuid: sub.uuid,
  protocol: "http",
  connection_type: "mobile",
});
const test = await client.proxy_tests.create({
  connection_id,
  mode: "summary",
  budget: { max_attempts: 1, max_payload_bytes: 2048 },
});
console.log(test.status, test.observed?.ip, test.error?.message);
```

`summary` can reuse a successful test from the last 10 minutes. To replay a request, send the same body with the same optional `idempotency_key` each time. Read results for 90 days with `client.proxy_tests.get(test.operation_id)`. Revoking a saved ID leaves existing proxy URLs working.

## Resources

Method names are snake_case. Every example assumes `client` from above.

| Resource | Methods |
| --- | --- |
| `auth` | `register`, `login`, `user`, `logout` |
| `sub_users` | `list`, `get`, `create`, `update`, `delete`, `reset_usage`, `bulk_delete`, `bulk_move_to_group` |
| `sub_user_groups` | `list`, `get`, `create`, `update`, `delete` |
| `locations` | `countries`, `regions`, `cities`, `isps`, `zipcodes` |
| `analytics` | `traffic`, `traffic_total`, `requests`, `requests_total`, `domain_breakdown` |
| `proxy_presets` | `list`, `get`, `create`, `update`, `delete` |
| `proxy_descriptors` | `create` |
| `connections` | `list`, `get`, `revoke` |
| `proxy_tests` | `create`, `get` |
| `profile` | `get_preferences`, `update_preferences`, `list_api_keys`, `create_api_key`, `delete_api_key`, `regenerate_api_key` |
| `coupons` | `validate`, `apply`, `redeem` |
| `plans` | `list_regular`, `list_subscriptions`, `get_regular`, `get_subscription`, `get_isp`, `pricing_regular`, `pricing_subscriptions` |
| `payments` | `list`, `create`, `geo`, `get`, `check`, `invoice`, `cryptocurrencies` |
| `isp_proxies` | `list`, `history`, `get`, `update_notes`, `test` |
| `isp_store` | `catalog`, `tariff_request` |
| `isp_subscriptions` | `cancel` |
| `subscription` | `cancel`, `billing_portal` |
| `tools` | `ip_info`, `proxy_check` |
| `reseller` | `apply`, `account`, `ledger`, `catalog.*`, `topups.*`, `orders.*`, `proxies.*`, `webhook.*` |

`sub_user_groups.get` and `proxy_presets.get` have no server-side show route; they list and filter client-side.

### auth

```ts
const { access_token } = await client.auth.login({ email: "me@example.com", password: "..." });
const me = await client.auth.user();
```

### sub_users

```ts
await client.sub_users.update(uuid, { traffic_limit: gb(10) });
await client.sub_users.reset_usage([uuid]);
await client.sub_users.delete(uuid, { twofa_code: "123456" }); // 2FA accounts
```

Create, update and delete need `twofa_code` when the account has 2FA enabled (a 403 with `requires_2fa` otherwise).

### sub_user_groups and proxy_presets

```ts
const group = await client.sub_user_groups.create({ name: "EU team" });
await client.sub_users.bulk_move_to_group([uuid], group.id);
// The API requires every key of form and location (see ProxyPresetForm / ProxyPresetLocation).
const preset = await client.proxy_presets.create({
  name: "US residential sticky",
  data: {
    form: {
      connectionType: "residential", sessionType: "sticky", sessionDuration: 10, sessionDurationSec: 600,
      protocol: "http", outputFormat: "host:port:user:pass", template: "default", customTemplate: "",
      count: 1, host: "gate.proxyhat.com", port: 8080, aiFilter: "filter-medium",
    },
    location: { country: "us", region: "any", city: "any", isp: "any", zipcode: "" },
  },
});
```

### locations

```ts
const countries = await client.locations.countries({ code: "us" });
const regions = await client.locations.regions({ country__code: "us" });
const cities = await client.locations.cities({ country__code: "us", region__code: "california" });
```

### analytics

Periods are presets: `1` (24h), `2` (7d), `3` (30d), `4` (90d), or the strings `"24h" | "7d" | "30d" | "90d"`. There are no custom dates.

```ts
const series = await client.analytics.traffic({ period: "7d" }); // { labels, data } in bytes
const total = await client.analytics.traffic_total({ period: 3 }); // { total, previous }
const domains = await client.analytics.domain_breakdown({ period: 2, limit: 20 });
```

### proxy_descriptors

A server-built connection descriptor (URL, host, port, credentials):

```ts
const d = await client.proxy_descriptors.create({
  sub_user_uuid: uuid,
  protocol: "socks5",
  location: { country: "us", region: "california", city: "los_angeles" },
  session: { mode: "sticky", ttl_seconds: 600 },
});
console.log(d.url);
```

### profile and coupons

```ts
const key = await client.profile.create_api_key({ name: "ci" });
await client.coupons.validate({ code: "WELCOME", plan_id: "..." });
```

### plans and payments

```ts
const plans = await client.plans.list_regular();
const geo = await client.payments.geo();
const pay = await client.payments.create({
  type: "regular", plan_id: plans[0].id, gate: "crypto", cryptocurrency_code: "USDT",
});
const status = await client.payments.check(pay.payment_id);
```

`gate` is required. `POST /payments` business errors surface as `ProxyHatError` with a `code` (`ISP_DISCONTINUED`, `TRAFFIC_PURCHASE_BLOCKED`, `CARD_CAP_EXCEEDED`, `NO_BILLING_PORTAL`, ...).

### isp_proxies, isp_store, isp_subscriptions, subscription

```ts
const proxies = await client.isp_proxies.list();
await client.isp_proxies.update_notes(proxies[0].id, "checkout bot");
const test = await client.isp_proxies.test(proxies[0].id);
await client.isp_subscriptions.cancel(subId);
const portal = await client.subscription.billing_portal(); // { portal_url }
```

### tools

```ts
const info = await client.tools.ip_info("8.8.8.8");
const checked = await client.tools.proxy_check({ proxies: "1.2.3.4:8080\n5.6.7.8:3128" });
```

`proxy_check` may require `cf_turnstile_token` when Turnstile is enabled.

### reseller

For approved resellers. `orders.create` and `proxies.renew` **require** an idempotency key (sent as `Idempotency-Key`): repeating the same key and body replays the first result, the same key with a different body is a 409.

```ts
await client.reseller.apply({ name: "Acme", website: "https://acme.example", expected_volume: "5 TB/month" });
const account = await client.reseller.account();
const quote = await client.reseller.orders.quote({ plan_id: "...", quantity: 2 });
const order = await client.reseller.orders.create({
  plan_id: "...", quantity: 2, external_ref: "acme-1042", idempotency_key: crypto.randomUUID(),
});
await client.reseller.proxies.renew(proxyId, { idempotency_key: crypto.randomUUID() });
const topup = await client.reseller.topups.create({ amount_usd: 100, cryptocurrency_code: "USDT" });
await client.reseller.webhook.update({ url: "https://acme.example/hooks/proxyhat" });
```

## For AI agents

See [AGENTS.md](AGENTS.md) for the short list of rules and traps.

## Development

```bash
npm ci
npm run lint   # tsc --noEmit
npm test       # vitest, includes the route-contract test
npm run build
```

`tests/contract.test.ts` drives every SDK method against a recording mock and checks each request against `tests/fixtures/api-routes.json`, the route list of the real API.

## License

MIT
