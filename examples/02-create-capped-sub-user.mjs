// Create a sub-user capped at 5 GB (10^9 bytes per GB).
import { ProxyHat, gb } from "proxyhat";

const client = new ProxyHat({ apiKey: process.env.PROXYHAT_API_KEY });
const sub = await client.sub_users.create({
  proxy_password: "Pw" + Math.random().toString(36).slice(2, 14), // 9-40 alphanumeric
  traffic_limit: gb(5),
  name: "example-capped",
});
console.log("created", sub.uuid, "limit bytes:", sub.traffic_limit);
