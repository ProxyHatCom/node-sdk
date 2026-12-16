// Quote and place a reseller order (approved resellers only).
import { randomUUID } from "node:crypto";
import { ProxyHat } from "proxyhat";

const client = new ProxyHat({ apiKey: process.env.PROXYHAT_API_KEY });
const [plan] = await client.reseller.catalog.list();
const quote = await client.reseller.orders.quote({ plan_id: plan.id, quantity: 1 });
console.log("quote", quote);
// Same idempotency_key + same body replays the first result instead of ordering twice.
const order = await client.reseller.orders.create({
  plan_id: plan.id,
  quantity: 1,
  external_ref: "example-1",
  idempotency_key: randomUUID(),
});
console.log("order", order);
