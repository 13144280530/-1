export type ExportRecord = {
  id: string;
  title: string;
  originalIdea: string;
  clarifications: unknown[];
  confirmedSummary: string;
  platform: string;
  format: string;
  angles: unknown[];
  references: unknown[];
  isPublished: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function asText(value: unknown) {
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) {
    return value
      .map((item) => typeof item === "string" ? item.trim() : "")
      .filter(Boolean)
      .join("；");
  }
  return "";
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour12: false });
}

function formatAngle(angle: unknown, index: number) {
  const record = asRecord(angle);
  const lines = [`#### 角度 ${index + 1}：${asText(record.title) || "未命名角度"}`, ""];
  const fields: Array<[string, unknown]> = [
    ["开场/标题", record.opening],
    ["内容结构", record.structure],
    ["文案/脚本", record.draft],
    ["素材说明", record.materials],
    ["平台适配", record.platformAdvice],
  ];
  for (const [label, value] of fields) {
    const text = asText(value);
    if (text) lines.push(`**${label}**`, "", text, "");
  }
  lines.push("<details><summary>完整数据</summary>", "", "```json", JSON.stringify(angle, null, 2), "```", "", "</details>", "");
  return lines.join("\n");
}

export function recordsToMarkdown(records: ExportRecord[]) {
  const header = [
    "---",
    "title: 灵感工坊创作记录",
    `exported_at: ${new Date().toISOString()}`,
    `count: ${records.length}`,
    "---",
    "",
    "# 灵感工坊创作记录",
    "",
  ].join("\n");

  if (!records.length) {
    return `${header}\n暂无创作记录。\n`;
  }

  const sections = records.map((record, index) => {
    const lines = [
      `## ${index + 1}. ${record.title || "未命名创作"}`,
      "",
      `- 日期：${formatDate(record.createdAt)}`,
      `- 平台：${record.platform}`,
      `- 形式：${record.format}`,
      `- 状态：${record.isPublished ? "已发布" : "未发布"}`,
      "",
      "### 原始想法",
      "",
      record.originalIdea,
      "",
    ];

    if (record.clarifications.length) {
      lines.push("### 追问与回答", "");
      record.clarifications.forEach((item, itemIndex) => {
        const clarification = asRecord(item);
        lines.push(
          `${itemIndex + 1}. 问：${asText(clarification.question)}`,
          `   答：${asText(clarification.answer)}`,
        );
      });
      lines.push("");
    }

    lines.push("### 确认摘要", "", record.confirmedSummary, "");

    if (record.angles.length) {
      lines.push("### 创作角度", "");
      record.angles.forEach((angle, angleIndex) => {
        lines.push(formatAngle(angle, angleIndex));
      });
    }

    if (record.references.length) {
      lines.push("### 参考作品", "");
      record.references.forEach((reference, referenceIndex) => {
        if (typeof reference === "string") {
          lines.push(`${referenceIndex + 1}. ${reference}`);
          return;
        }
        const item = asRecord(reference);
        const label = asText(item.title) || asText(item.url) || `参考作品 ${referenceIndex + 1}`;
        const url = asText(item.url) || asText(item.link);
        const reason = asText(item.reason) || asText(item.takeaway) || asText(item.note);
        lines.push(`${referenceIndex + 1}. ${url ? `[${label}](${url})` : label}${reason ? ` — ${reason}` : ""}`);
      });
      lines.push("");
    }

    return lines.join("\n");
  });

  return [header, ...sections].join("\n\n---\n\n");
}

export function recordsToJson(records: ExportRecord[]) {
  return JSON.stringify({
    app: "灵感工坊",
    exportedAt: new Date().toISOString(),
    count: records.length,
    records,
  }, null, 2);
}
