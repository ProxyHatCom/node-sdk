import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { ProxyHat } from "../src/client.js";

/**
 * Contract test: every SDK method is driven against a recording fetch mock and
 * each recorded request must match a route in the real API's route list
 * (tests/fixtures/api-routes.json, generated from the Laravel router).
 */
interface Route {
  method: string;
  path: string;
}
const fixture = JSON.parse(
  readFileSync(fileURLToPath(new URL("./fixtures/api-routes.json", import.meta.url)), "utf8"),
) as { base_url: string; routes: Route[] };

const BASE = fixture.base_url;

function pattern(path: string): RegExp {
  const src = path
    .split("/")
    .map((seg) => (/^\{.+\}$/.test(seg) ? "[^/]+" : seg.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))
    .join("/");
  return new RegExp(`^${src}$`);
}
const ROUTES = fixture.routes.map((r) => ({ method: r.method.toUpperCase(), re: pattern(r.path), path: r.path }));

interface Call {
  method: string;
  path: string;
}
let calls: Call[] = [];

beforeEach(() => {
  calls = [];
  vi.restoreAllMocks();
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation(async (url: string, init: { method?: string }) => {
      const u = new URL(url);
      calls.push({ method: (init.method ?? "GET").toUpperCase(), path: u.pathname.replace(/^\/v1/, "") });
      const item = { id: "x", uuid: "x", name: "n" };
      return {
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({ success: true, payload: [item], data: [item], errors: [], description: "" }),
        blob: async () => new Blob([]),
      };
    }),
  );
});

function client(): ProxyHat {
  return new ProxyHat({ apiKey: "ph_test", baseUrl: BASE, retries: 0 });
}

type Case = [string, (c: ProxyHat) => Promise<unknown>];

const IDEM = { idempotency_key: "k-1" };

const CASES: Case[] = [
  ["auth.register", (c) => c.auth.register({ name: "a", email: "a@b.c", password: "p", password_confirmation: "p" })],
  ["auth.login", (c) => c.auth.login({ email: "a@b.c", password: "p" })],
  ["auth.user", (c) => c.auth.user()],
  ["auth.logout", (c) => c.auth.logout()],

  ["sub_users.list", (c) => c.sub_users.list()],
  ["sub_users.get", (c) => c.sub_users.get("x")],
  ["sub_users.create", (c) => c.sub_users.create({ name: "n", traffic_limit: 1 } as never)],
  ["sub_users.update", (c) => c.sub_users.update("x", { name: "n" } as never)],
  ["sub_users.delete", (c) => c.sub_users.delete("x")],
  ["sub_users.reset_usage", (c) => c.sub_users.reset_usage(["x"])],
  ["sub_users.bulk_delete", (c) => c.sub_users.bulk_delete(["x"])],
  ["sub_users.bulk_move_to_group", (c) => c.sub_users.bulk_move_to_group(["x"], "g")],

  ["sub_user_groups.list", (c) => c.sub_user_groups.list()],
  ["sub_user_groups.get", (c) => c.sub_user_groups.get("x")],
  ["sub_user_groups.create", (c) => c.sub_user_groups.create({ name: "n" })],
  ["sub_user_groups.update", (c) => c.sub_user_groups.update("x", { name: "n" })],
  ["sub_user_groups.delete", (c) => c.sub_user_groups.delete("x")],

  ["locations.countries", (c) => c.locations.countries()],
  ["locations.regions", (c) => c.locations.regions({ country: "US" } as never)],
  ["locations.cities", (c) => c.locations.cities({ country: "US" } as never)],
  ["locations.isps", (c) => c.locations.isps({ country: "US" } as never)],
  ["locations.zipcodes", (c) => c.locations.zipcodes({ country: "US" } as never)],

  ["analytics.traffic", (c) => c.analytics.traffic()],
  ["analytics.traffic_total", (c) => c.analytics.traffic_total()],
  ["analytics.requests", (c) => c.analytics.requests()],
  ["analytics.requests_total", (c) => c.analytics.requests_total()],
  ["analytics.domain_breakdown", (c) => c.analytics.domain_breakdown()],

  ["proxy_presets.list", (c) => c.proxy_presets.list()],
  ["proxy_presets.get", (c) => c.proxy_presets.get("x")],
  ["proxy_presets.create", (c) => c.proxy_presets.create({ name: "n", data: { form: [], location: [] } as never })],
  ["proxy_presets.update", (c) => c.proxy_presets.update("x", { name: "n" })],
  ["proxy_presets.delete", (c) => c.proxy_presets.delete("x")],

  ["proxy_descriptors.create", (c) => c.proxy_descriptors.create({ sub_user_uuid: "x", protocol: "http" })],
  ["connections.list", (c) => c.connections.list()],
  ["connections.get", (c) => c.connections.get("x")],
  ["connections.revoke", (c) => c.connections.revoke("x")],
  ["proxy_tests.create", (c) => c.proxy_tests.create({ connection_id: "x" })],
  ["proxy_tests.get", (c) => c.proxy_tests.get("x")],

  ["profile.get_preferences", (c) => c.profile.get_preferences()],
  ["profile.update_preferences", (c) => c.profile.update_preferences({ a: 1 })],
  ["profile.list_api_keys", (c) => c.profile.list_api_keys()],
  ["profile.create_api_key", (c) => c.profile.create_api_key({ name: "n" })],
  ["profile.delete_api_key", (c) => c.profile.delete_api_key("x")],
  ["profile.regenerate_api_key", (c) => c.profile.regenerate_api_key("x")],

  ["coupons.validate", (c) => c.coupons.validate({ code: "C" })],
  ["coupons.apply", (c) => c.coupons.apply({ code: "C" })],
  ["coupons.redeem", (c) => c.coupons.redeem({ code: "C" })],

  ["plans.list_regular", (c) => c.plans.list_regular()],
  ["plans.list_subscriptions", (c) => c.plans.list_subscriptions()],
  ["plans.get_regular", (c) => c.plans.get_regular("x")],
  ["plans.get_subscription", (c) => c.plans.get_subscription("x")],
  ["plans.get_isp", (c) => c.plans.get_isp("x")],
  ["plans.pricing_regular", (c) => c.plans.pricing_regular()],
  ["plans.pricing_subscriptions", (c) => c.plans.pricing_subscriptions()],

  ["payments.list", (c) => c.payments.list()],
  ["payments.create", (c) => c.payments.create({ type: "regular", plan_id: "p", gate: "crypto" } as never)],
  ["payments.geo", (c) => c.payments.geo()],
  ["payments.get", (c) => c.payments.get("x")],
  ["payments.check", (c) => c.payments.check("x")],
  ["payments.invoice", (c) => c.payments.invoice("x")],
  ["payments.cryptocurrencies", (c) => c.payments.cryptocurrencies()],

  ["isp_proxies.list", (c) => c.isp_proxies.list()],
  ["isp_proxies.history", (c) => c.isp_proxies.history()],
  ["isp_proxies.get", (c) => c.isp_proxies.get("x")],
  ["isp_proxies.update_notes", (c) => c.isp_proxies.update_notes("x", "n")],
  ["isp_proxies.test", (c) => c.isp_proxies.test("x")],
  ["isp_store.catalog", (c) => c.isp_store.catalog()],
  ["isp_store.tariff_request", (c) => c.isp_store.tariff_request({ plan_id: "p" })],
  ["isp_subscriptions.cancel", (c) => c.isp_subscriptions.cancel("x")],

  ["subscription.cancel", (c) => c.subscription.cancel()],
  ["subscription.billing_portal", (c) => c.subscription.billing_portal()],

  ["tools.ip_info", (c) => c.tools.ip_info("1.1.1.1")],
  ["tools.proxy_check", (c) => c.tools.proxy_check({ proxies: "1.1.1.1:80" })],

  ["reseller.apply", (c) => c.reseller.apply({ name: "n", website: "https://x.y", expected_volume: "1TB" })],
  ["reseller.account", (c) => c.reseller.account()],
  ["reseller.ledger", (c) => c.reseller.ledger()],
  ["reseller.catalog.list", (c) => c.reseller.catalog.list()],
  ["reseller.catalog.get", (c) => c.reseller.catalog.get("x")],
  ["reseller.topups.create", (c) => c.reseller.topups.create({ amount_usd: 10, cryptocurrency_code: "USDT" })],
  ["reseller.topups.list", (c) => c.reseller.topups.list()],
  ["reseller.topups.get", (c) => c.reseller.topups.get("x")],
  ["reseller.orders.quote", (c) => c.reseller.orders.quote({ plan_id: "p", quantity: 1 })],
  ["reseller.orders.create", (c) => c.reseller.orders.create({ plan_id: "p", quantity: 1, ...IDEM })],
  ["reseller.orders.list", (c) => c.reseller.orders.list()],
  ["reseller.orders.get", (c) => c.reseller.orders.get("x")],
  ["reseller.proxies.list", (c) => c.reseller.proxies.list()],
  ["reseller.proxies.get", (c) => c.reseller.proxies.get("x")],
  ["reseller.proxies.update", (c) => c.reseller.proxies.update("x", { notes: "n" })],
  ["reseller.proxies.renew", (c) => c.reseller.proxies.renew("x", IDEM)],
  ["reseller.proxies.test", (c) => c.reseller.proxies.test("x")],
  ["reseller.webhook.get", (c) => c.reseller.webhook.get()],
  ["reseller.webhook.update", (c) => c.reseller.webhook.update({ url: "https://x.y/h" })],
  ["reseller.webhook.deliveries", (c) => c.reseller.webhook.deliveries()],
  ["reseller.webhook.rotate_secret", (c) => c.reseller.webhook.rotate_secret()],
];

describe("API contract (every SDK call matches a real route)", () => {
  it.each(CASES)("%s", async (_name, run) => {
    await run(client());
    expect(calls.length).toBeGreaterThan(0);
    for (const call of calls) {
      const hit = ROUTES.find((r) => r.method === call.method && r.re.test(call.path));
      expect(hit, `${call.method} ${call.path} has no matching route`).toBeDefined();
    }
  });

  it("covers a healthy share of the route list", () => {
    expect(ROUTES.length).toBeGreaterThan(50);
  });
});
