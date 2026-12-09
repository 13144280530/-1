# 登录页 / shadcn 组件接入说明

## 这次接入了什么

- 新增 `src/components/ui/auth-split.tsx`：认证页共用的双栏卡片外壳（左侧品牌区 + 右侧表单区）。
- 新增 `src/components/ui/sign-in-6.tsx`：登录表单，调用现有 `authClient` 完成真实登录。
- 新增 `src/components/ui/demo.tsx`：组件示例入口文件。
- 新增 shadcn 基础组件：`avatar`、`button`、`card`、`input`、`label`。
- `/login` 使用 `SignIn6`；`/register`、`/recover`、`/reset-password`、`/resend-verification` 通过 `AuthForm` 使用同一个 `AuthSplit` 外壳。
- 图片资产放在 `public/proof/`，来自 Unsplash，作为品牌区的头像示例。
- 所有认证页沿用项目现有配色（`--paper` / `--green` / `--lime` / `--ink`），变量作用域为 `.app-v2`，不会覆盖旧页面的 `--muted` 等变量。
- 购买页 `/purchase` 也已迁移到同一套 `app-v2` 主题：次数选择、合计、复制付款备注、二维码缺失状态，使用 shadcn `Card` / `Button`，与认证页共享配色和字体。

## 项目结构

组件与样式默认路径：

- 组件：`src/components/ui`（`@/components/ui`）
- 工具：`src/lib/utils.ts`（`cn`）
- 样式：`src/app/globals.css`

为什么是 `src/components/ui`：项目 `tsconfig.json` 的路径别名是 `"@/*": ["./src/*"]`，所以 shadcn 约定的 `@/components/ui` 实际落在 `src/components/ui`。保持这个目录可以让后续 `npx shadcn add ...` 直接写入正确位置，并让所有组件继续使用同一个 `cn` 工具函数。

## 依赖

```bash
npm install tailwindcss @tailwindcss/postcss postcss \
  class-variance-authority clsx tailwind-merge lucide-react \
  @radix-ui/react-avatar @radix-ui/react-slot @radix-ui/react-label
```

新增配置：

- `postcss.config.mjs`：启用 `@tailwindcss/postcss`
- `components.json`：shadcn 配置，`css` 指向 `src/app/globals.css`
- `src/lib/utils.ts`：`cn(...)` 合并 class

## Tailwind 引入方式

`src/app/globals.css` 顶部：

```css
@import "tailwindcss/theme.css" layer(theme);
@import "tailwindcss/utilities.css" layer(utilities);
```

这里**没有引入 preflight**，因为项目其他页面依赖已有的全局 CSS（`.auth-card`、`.history-*`、`.account-*`、`.purchase-*` 等）。引入 preflight 会重置旧的按钮、标题和表单样式，影响现有页面。Tailwind 工具类足够支撑新登录页。

`.app-v2` 内定义了 shadcn 需要的颜色变量（`--background`、`--primary`、`--muted` 等），值是项目现有的纸色、深绿、柠檬黄体系；通过 `@theme inline` 映射为 Tailwind 颜色 token。把它们放在 `.app-v2` 而不是 `:root`，是为了避免覆盖项目已有的 `--muted` 等变量。

## 运行

```bash
cd "C:/Users/yan/Documents/Obsidian Vault/项目/app"
npm run dev
# http://localhost:3000/login
```

> 本地开发请用 `localhost` 访问。`127.0.0.1` 可能被 Next dev 的跨域保护拦截 HMR，导致页面不 hydrate。

## 后续

- 注册/找回密码/重置密码/重发验证邮件已经复用 `AuthSplit`，后续新增认证相关页面直接使用该外壳即可。
- 购买页使用 `app-v2` 主题类；后续其他页面迁移可以复用同一套颜色变量和 shadcn 组件。
- 若要继续添加 shadcn 组件，直接运行：
  ```bash
  npx shadcn@latest add <component>
  ```
  写入位置会是 `src/components/ui`。
- 登录页与项目现有配色一致；如果要调整整个应用的视觉体系，再统一修改 `:root` 的颜色变量。
