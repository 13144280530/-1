const key = process.env.TIKHUB_API_KEY?.trim();
const base = (process.env.TIKHUB_BASE_URL?.trim() || "https://api.tikhub.io").replace(/\/+$/, "");

if (!key) {
  console.error("缺少 TIKHUB_API_KEY。");
  process.exit(1);
}

console.log(`base=${base}`);
console.log(`keyLength=${key.length}`);

async function call(path, options = {}) {
  const response = await fetch(`${base}${path}`, {
    method: options.method || "GET",
    headers: {
      "Authorization": `Bearer ${key}`,
      "Accept": "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const text = await response.text();
  console.log(`\n${options.method || "GET"} ${path} -> ${response.status} ${text.length}b`);
  if (!response.ok) {
    console.log(text.slice(0, 300));
    return null;
  }
  try {
    return JSON.parse(text);
  } catch {
    console.log(text.slice(0, 300));
    return null;
  }
}

function firstUrl(value) {
  if (typeof value === "string" && /^https?:\/\//i.test(value)) return value;
  if (Array.isArray(value)) {
    for (const item of value) {
      const url = firstUrl(item);
      if (url) return url;
    }
  }
  if (value && typeof value === "object") {
    for (const item of Object.values(value)) {
      const url = firstUrl(item);
      if (url) return url;
    }
  }
  return undefined;
}

const user = await call("/api/v1/tikhub/user/get_user_info");
if (user) {
  const info = user.data ?? user;
  console.log("userInfoKeys=" + Object.keys(info ?? {}).join(","));
  for (const field of ["balance", "free_credit", "credit", "amount", "email"]) {
    if (info && field in info) console.log(`${field}=${info[field]}`);
  }
}

const douyin = await call("/api/v1/douyin/search/fetch_general_search_v1", {
  method: "POST",
  body: {
    keyword: "第一次独自旅行",
    cursor: 0,
    sort_type: "0",
    publish_time: "0",
    filter_duration: "0",
    content_type: "0",
    search_id: "",
    backtrace: "",
  },
});
if (douyin) {
  const items = douyin.data?.data ?? [];
  console.log(`douyinItems=${Array.isArray(items) ? items.length : 0}`);
  const first = items[0]?.aweme_info ?? items[0];
  console.log("douyinFirst=" + JSON.stringify({
    title: (first?.desc ?? "").slice(0, 50),
    hasCover: Boolean(firstUrl(first?.video?.cover)),
    cover: (firstUrl(first?.video?.cover) ?? "").slice(0, 100),
  }));
}

const xhs = await call(`/api/v1/xiaohongshu/app_v2/search_notes?keyword=${encodeURIComponent("第一次独自旅行")}&page=1`);
if (xhs) {
  const text = JSON.stringify(xhs.data ?? {});
  const cover = firstUrl(xhs.data);
  console.log("xhsPayloadKeys=" + Object.keys(xhs.data ?? {}).slice(0, 8).join(","));
  console.log("xhsHasCover=" + Boolean(cover));
  console.log("xhsSample=" + text.slice(0, 300));
}
