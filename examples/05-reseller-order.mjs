// Quote and place a reseller order (approved resellers only).
import { randomUUID } from "node:crypto";
import { ProxyHat } from "proxyhat";

const client = new ProxyHat({ apiKey: process.env.PROXYHAT_API_KEY });
const [plan] = await client.reseller.catalog.list();
const quote = await client.reseller.orders.quote({ plan_id: plan.id, quantity: 1 });
console.log("quote", quote);
// Reuse the SAME key when retrying after a crash or timeout, so the order is
// not placed twice: set ORDER_IDEMPOTENCY_KEY, or re-run with the key printed below.
const idempotencyKey = process.env.ORDER_IDEMPOTENCY_KEY ?? randomUUID();
console.log("idempotency key (set ORDER_IDEMPOTENCY_KEY to retry):", idempotencyKey);
const order = await client.reseller.orders.create({
  plan_id: plan.id,
  quantity: 1,
  external_ref: "example-1",
  idempotency_key: idempotencyKey,
});
console.log("order", order);
