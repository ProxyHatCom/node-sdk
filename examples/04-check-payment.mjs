// Check a payment: node examples/04-check-payment.mjs <payment-id>
import { ProxyHat, ProxyHatError } from "proxyhat";

const client = new ProxyHat({ apiKey: process.env.PROXYHAT_API_KEY });
try {
  console.log(await client.payments.check(process.argv[2]));
} catch (e) {
  if (e instanceof ProxyHatError) console.error(e.statusCode, e.code, e.message);
  else throw e;
}
