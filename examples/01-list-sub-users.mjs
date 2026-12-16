// List sub-users with their usage. Run: PROXYHAT_API_KEY=... node examples/01-list-sub-users.mjs
import { ProxyHat, toGb } from "proxyhat";

const client = new ProxyHat({ apiKey: process.env.PROXYHAT_API_KEY });
for (const u of await client.sub_users.list()) {
  const limit = u.traffic_limit === 0 ? "CUT OFF" : `${toGb(u.traffic_limit)} GB`;
  console.log(`${u.uuid} ${u.name ?? "-"} used ${toGb(u.used_traffic)} GB of ${limit} (${u.lifecycle_status})`);
}
