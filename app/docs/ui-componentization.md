# 全站组件化改造说明

## 范围

外部端所有页面已统一为 React + Tailwind + shadcn 组件体系，沿用项目原有绿色 / 纸色 / 柠檬黄配色：

- `/` 首页 + 四步创作流程 + 生成结果
- `/login`、`/register`、`/recover`、`/reset-password`、`/resend-verification`
- `/history` 创作记录
- `/account` 账号设置（资料、次数、偏好、数据、安全、注销）
- `/purchase` 购买次数

## 目录

### `src/components/ui`

shadcn 基础组件和认证页共享组件：

- `avatar.tsx`、`button.tsx`、`card.tsx`、`input.tsx`、`label.tsx`、`textarea.tsx`
- `auth-split.tsx`：认证页共用双栏外壳
- `sign-in-6.tsx`：登录表单
- `demo.tsx`：组件示例入口

### `src/components/app`

业务级共享组件：

- `app-shell.tsx`：全站 header、footer、背景和 `.app-v2` 主题根节点
- `account-link.tsx`：右上角账号入口
- `page-heading.tsx`：页面 / 区块标题
- `status-message.tsx`：成功、错误、信息提示
- `confirm-dialog.tsx`：二次确认对话框

### 页面组件

- `src/app/page.tsx`：首页
- `src/app/ideation-flow.tsx`：想法 → 追问 → 摘要 → 方向 → 生成
- `src/app/creation-result.tsx`：三个角度与参考作品
- `src/app/history/history-view.tsx`：搜索、筛选、分页、发布状态、删除
- `src/app/account/account-*.tsx`：账号各分区
- `src/app/purchase/purchase-view.tsx`、`purchase-qr.tsx`：购买页
- `src/app/auth/auth-form.tsx`：注册 / 找回 / 重置 / 重发验证

## 主题

- 颜色变量定义在 `.app-v2`，页面根节点通过 `AppShell` 或 `AuthSplit` 获得：
  - 纸色 `#faf9f5`
  - 深绿 `#344b3b`
  - 柠檬黄 `#d7ec91`
  - 墨色 `#242a24`
- Tailwind 只引入 `theme.css` + `utilities.css`，不引入 preflight，避免重置旧样式。
- `@theme inline` 将 `.app-v2` 变量映射为 `bg-background`、`text-muted-foreground`、`bg-primary` 等工具类。
- 旧全局 `a { color: inherit }` 会覆盖链接颜色工具类，因此链接使用 `auth-link-muted` / `auth-link-strong` 或 `.app-v2 a.text-*` 规则。

## 清理

已删除：

- `src/app/page.module.css`
- 旧 `src/app/account-link.tsx`
- 旧 `src/components/avatar.tsx`
- `globals.css` 中旧的 auth / history / account / purchase / page 样式

## 验证

- `npx tsc --noEmit`：通过
- `npm run lint`：通过
- `npm run build`：通过
- 使用 mocked API 截图的登录态页面：账号设置、创作记录、生成流程各阶段、结果页
- 桌面 1440px 与移动 390px 均已检查

## UI/UX 审计

组件化完成后，又按 UI UX Pro Max 的可访问性、排版、布局、表单和动效规则做了一轮优化，详见 `docs/ui-ux-audit.md`。

## 新增组件

继续使用 shadcn CLI：

```bash
npx shadcn@latest add <component>
```

组件会写入 `src/components/ui`，沿用 `components.json` 的 `@/*` 别名和 `cn` 工具。
