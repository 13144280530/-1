# UI UX Pro Max 审计与优化记录

## 来源说明

- 参考技能：`nextlevelbuilder/ui-ux-pro-max-skill`（GitHub 开源技能，MIT）
- 当前机器只有 Windows Store 的 Python 占位程序，无法运行技能内置的 `search.py` 设计系统生成器；本次按技能的 `SKILL.md`、`references/quick-reference.md`、`references/pro-rules.md` 和本地 CSV 规则人工审计。
- 出于自动安全策略，第三方技能没有写入 `~/.claude/skills`；下载包保留在：
  `C:\Users\yan\claude-work\uiux-skill-src\`

## 审计后修复

### 1. 可访问性 / 对比度

- 辅助文字从 `#73796f` 加深到 `#656c62`：
  - 纸色 `#faf9f5` 上约 5.14:1
  - 浅卡色 `#f0efe8` 上约 4.70:1
  - 白底上约 5.42:1
- 输入框边框从 `#d5d8d0` 加深到 `#b6bcb0`，边界更清晰。
- 所有链接、按钮、`role=button` 增加 `:focus-visible` 轮廓。
- 错误提示使用 `role="alert"` + `aria-live="assertive"`；普通提示保持 `role="status"`。
- 参考作品图片增加真实 `alt` 文本。
- 确认对话框增加首次聚焦和 Tab 焦点循环。

### 2. 排版

- 小于 12px 的关键标签统一上调：
  - `10px → 11px`
  - `9px → 10px`
- 全局 `body` 设置 `line-height: 1.5` 和 `-webkit-text-size-adjust: 100%`。
- 结果页从三列紧凑卡片改为**全宽堆叠角度卡片**，正文使用两列布局，参考作品使用独立卡片网格，提升长文可读性。

### 3. 导航与交互

- AppHeader 导航增加 `aria-current="page"`。
- 账号页增加分区导航：个人资料 / 次数与兑换 / 创作偏好 / 创作数据 / 账号安全 / 注销账号；桌面左侧吸顶，移动端横向滚动。
- 首页增加「开始创作」主 CTA，跳转到创作工作台。
- 创作流程、结果区、账号锚点增加 `scroll-margin`，避免被粘性 Header 遮挡。
- 历史记录操作按钮扩大点击区域；小链接至少 24px 高。
- 尊重 `prefers-reduced-motion`。

## 验证

- `npx tsc --noEmit`：通过
- `npm run lint`：通过
- `npm run build`：通过
- 用 mocked API 重新截图检查：
  - 首页 / 创作流程各阶段 / 新结果页
  - 登录态账号页（含新分区导航）
  - 登录态创作记录
  - 桌面 1440px 与移动 390px
- 控制台无应用错误

## 尚未完成

- 没有运行 UI UX Pro Max 的 `--design-system` 生成器（缺 Python）。
- 没有做真实屏幕阅读器手工走查和系统最大字号测试。
- 第三方技能尚未永久安装；如需长期启用，需要明确确认安装
  `https://github.com/nextlevelbuilder/ui-ux-pro-max-skill`，并安装 Python 3。
