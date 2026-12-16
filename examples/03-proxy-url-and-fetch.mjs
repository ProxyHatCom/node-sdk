// Build a proxy URL and fetch through it. Needs: npm i undici
import { ProxyHat } from "proxyhat";
import { ProxyAgent, fetch } from "undici";

const client = new ProxyHat({ apiKey: process.env.PROXYHAT_API_KEY });
const url = await client.connectionUrl({ country: "us" }); // http://...@gate.proxyhat.com:8080
const res = await fetch("https://api.ipify.org?format=json", { dispatcher: new ProxyAgent(url) });
console.log(await res.json());
