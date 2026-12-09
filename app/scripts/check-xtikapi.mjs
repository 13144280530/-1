import { XTikClient } from "xtikapi";

const client = new XTikClient({ apiKey: process.env.XTIKAPI_API_KEY });
const key = process.env.XTIKAPI_API_KEY?.trim();
console.log(`keyLength=${key?.length ?? 0}`);

try {
  const status = await client.status();
  console.log("status=" + JSON.stringify(status));
} catch (error) {
  console.log("statusError=" + (error instanceof Error ? error.message : String(error)));
}

const calls = [
  ["douyin.videos.search", { keyword: "第一次独自旅行" }],
  ["xiaohongshu.notes.search", { keyword: "第一次独自旅行" }],
];

for (const [endpoint, params] of calls) {
  try {
    const response = await client.call(endpoint, params, { maxPriceUsd: 0.05 });
    console.log(`\n${endpoint} dataKeys=${Object.keys(response.data ?? {}).join(",")}`);
    console.log(`${endpoint} items=${response.data?.items?.length ?? 0} billing=${JSON.stringify(response.meta?.billing)}`);
    const first = response.data?.items?.[0];
    console.log(`${endpoint} first=`);
    console.log(JSON.stringify(first, null, 2)?.slice(0, 3000));
  } catch (error) {
    console.log(`\n${endpoint} ERROR ${error instanceof Error ? error.message : String(error)}`);
    console.log(`code=${error?.code} status=${error?.status} charged=${error?.charged}`);
  }
}
