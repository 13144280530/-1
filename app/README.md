# 灵感工坊 MVP

基于 Next.js、Better Auth 与 SQLite 的创作辅助产品。

## 本地启动

```bash
npm install
npm run dev
```

`npm run dev` 会先运行数据库迁移，再启动开发服务器。打开 [http://localhost:3000](http://localhost:3000)。

## 登录与找回密码

- 唯一登录方式为手机号 + 密码。
- 注册时需填写邮箱并完成验证；邮箱仅用于找回密码，不可用于登录。
- 注册不发送短信；邮箱验证成功后手机号才会绑定到账号并允许登录。
- 将 `.env.example` 复制为 `.env.local`，配置 `BETTER_AUTH_SECRET` 和 SMTP 项，才能真实发送邮箱验证与密码重置邮件。
- 部署时配置 `BETTER_AUTH_URL`、`BETTER_AUTH_SECRET`、`AUTH_DATABASE_PATH` 和 SMTP 发件信息。使用持久化 SQLite 时，在服务启动前运行 `npm run db:migrate`。

## 创作想法梳理

首页的「开始梳理」会调用 `POST /api/ideation/clarify`，通过 DeepSeek 追问创作信息并生成可编辑的需求摘要。接口要求登录。

在 `.env.local` 中配置以下两项后重启服务：

```bash
DEEPSEEK_API_KEY=sk-你的 DeepSeek API Key
AI_MODEL=deepseek-v4-flash
```

API Key 可在 [platform.deepseek.com](https://platform.deepseek.com/api_keys) 创建。未配置时，页面会明确提示服务尚未配置，不会生成伪造内容。

## 免费体验与次数

- 每个已验证账号**首次完整方案免费**（1 次），生成成功才消耗，失败退回。
- 同一设备免费体验限 1 次：使用 HttpOnly 设备 cookie + IP/UA 哈希判断；清 cookie 或换设备仍可能绕过，属于尽力防刷。
- 免费体验用完后按次消耗，定价 **1 元/次**；次数用完后生成接口返回付费墙，不调用生成模型。
- Phase 1 暂未接入在线支付：管理员在账号页生成兑换码，用户兑换次数；管理员由 `ADMIN_PHONE` 指定，不限生成次数。
- 微信个人收款码只能人工确认，无法自动回调；正式自动支付需要商户号/个体工商户资质。
- 参考作品检索包含在方案内，不额外扣次数；空结果会缓存，避免重复调用付费检索。
- 真实在线支付暂缓；当前使用人工收款 + 兑换码。后续接入需要商户号、ICP、域名、回调和退款流程。

## 购买次数（Phase 1 人工开通）

- 定价 **1 元/次**，购买页面为 `/purchase`。
- 把支付宝**收款码**保存为 `public/alipay-qr.png`，或设置 `ALIPAY_QR_PATH` 指向其他路径/URL。经营收款码更规范；个人收款码仅建议小范围测试。
- 设置 `PAYMENT_CONTACT`（例如微信号或邮箱），购买页会显示付款后的联系方式。
- 用户付款时备注手机号后四位或账号；管理员确认到账后，在账号页生成兑换码；用户在账号页兑换次数。
- 不自动到账；正式自动支付需要支付宝商户号和开放平台支付产品（当面付/网站支付）。

## 参考作品来源

默认通过 360 搜索发现小红书公开笔记，再读取笔记页的标题、摘要和封面。抖音公开页面受登录和反爬限制，默认不展示抖音作品。

推荐用 XTikAPI 补充抖音来源（新账户有免费试用，抖音搜索约 $0.02/次）：

```bash
XTIKAPI_API_KEY=dk_你的密钥
REFERENCE_PROVIDER=xtikapi
```

参考作品的封面会下载到 `data/reference-media/<记录ID>/`，通过登录保护的接口预览；保存满一年后删除媒体文件，参考作品的标题、来源和借鉴点文字继续保留。可用 `npm run media:cleanup` 定期清理到期媒体（建议 cron 每日执行）。

配置后：抖音走 XTikAPI，小红书继续走免费公开笔记抓取。也可以用 TikHub 同时检索两个平台：

```bash
TIKHUB_API_KEY=你的密钥
TIKHUB_BASE_URL=https://api.tikhub.dev
REFERENCE_PROVIDER=tikhub
```

`REFERENCE_PROVIDER` 可选 `xtikapi`、`tikhub`、`scrape`；留空时自动选择。第三方接口可能产生费用，商用前请确认平台条款、内容版权和媒体留存许可。
